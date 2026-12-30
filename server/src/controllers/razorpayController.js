import { z } from "zod";
import { prisma } from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import { HttpError, notFound } from "../utils/httpError.js";
import { rupeesToPaise, toAmount } from "../utils/money.js";
import { getDonorContext } from "../services/walletService.js";
import { topUp } from "../services/walletService.js";
import { audit } from "../services/auditService.js";
import * as razorpay from "../services/razorpayService.js";

const createOrderSchema = z.object({
  amountInr: z.union([z.string(), z.number()]),
  idempotencyKey: z.string().min(8).max(100),
  donationId: z.string().uuid().optional().nullable(),
});

const verifySchema = z.object({
  orderId: z.string().min(3).max(100),
  paymentId: z.string().min(3).max(100),
  signature: z.string().min(10).max(256),
});

export const getConfig = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: razorpay.getPublicRazorpayConfig(),
  });
});

/**
 * Create a Razorpay Checkout order in INR.
 * When `donationId` is provided, automatically builds Razorpay Route `transfers`
 * for NGO allocations that have a configured `razorpayAccountId` (net NGO amount only).
 */
export const createOrder = asyncHandler(async (req, res) => {
  const body = createOrderSchema.parse({
    ...req.body,
    idempotencyKey: req.body?.idempotencyKey || req.get("Idempotency-Key"),
  });

  const amountPaise = rupeesToPaise(body.amountInr);
  if (amountPaise < 100n) {
    throw new HttpError(400, "Minimum Razorpay amount is ₹1.00");
  }
  const amountMajor = (Number(amountPaise) / 100).toFixed(2);
  const key = `rzp:${req.user.id}:${body.idempotencyKey}`;

  const existing = await prisma.paymentTransaction.findUnique({
    where: { idempotencyKey: key },
  });
  if (existing) {
    return res.json({
      success: true,
      duplicate: true,
      data: {
        transactionId: existing.id,
        orderId: existing.providerOrderId,
        amount: toAmount(rupeesToPaise(existing.amount.toString())),
        currency: existing.currency,
        status: existing.status,
        keyId: process.env.RAZORPAY_KEY_ID || null,
      },
    });
  }

  let transfers = [];
  if (body.donationId) {
    const donor = await getDonorContext(req.user.id);
    const donation = await prisma.donation.findFirst({
      where: { id: body.donationId, donorId: donor.id },
      include: {
        allocations: {
          include: {
            ngo: { select: { id: true, organizationName: true, razorpayAccountId: true } },
          },
        },
      },
    });
    if (!donation) throw notFound("Donation not found");

    transfers = donation.allocations
      .filter((a) => a.ngo.razorpayAccountId && a.netNgoAmountPaise > 0n)
      .map((a) => ({
        account: a.ngo.razorpayAccountId,
        amountPaise: a.netNgoAmountPaise,
        currency: "INR",
        notes: { donationId: donation.id, allocationId: a.id, ngoId: a.ngoId },
      }));
  }

  const order = await razorpay.createOrder({
    amountPaise,
    currency: "INR",
    receipt: `sev_${Date.now().toString(36)}`,
    notes: {
      userId: req.user.id,
      ...(body.donationId ? { donationId: body.donationId } : { purpose: "WALLET_TOPUP" }),
    },
    transfers,
  });

  const txn = await prisma.paymentTransaction.create({
    data: {
      userId: req.user.id,
      donationId: body.donationId ?? null,
      provider: "RAZORPAY",
      providerOrderId: order.id,
      amount: amountMajor,
      currency: "INR",
      status: "PENDING",
      idempotencyKey: key,
      metadata: {
        receipt: order.receipt,
        routeTransfersCount: transfers.length,
        mode: razorpay.getPublicRazorpayConfig().mode,
      },
    },
  });

  await audit({
    actorId: req.user.id,
    action: "RAZORPAY_ORDER_CREATED",
    entity: "PaymentTransaction",
    entityId: txn.id,
    metadata: { orderId: order.id, amountPaise: amountPaise.toString(), routeTransfersCount: transfers.length },
    req,
  });

  res.status(201).json({
    success: true,
    data: {
      transactionId: txn.id,
      orderId: order.id,
      amount: toAmount(amountPaise),
      currency: "INR",
      status: txn.status,
      keyId: process.env.RAZORPAY_KEY_ID || null,
      routeTransfersCount: transfers.length,
    },
  });
});

/** Verify the Razorpay Checkout signature returned by the browser modal. */
export const verifyPayment = asyncHandler(async (req, res) => {
  const { orderId, paymentId, signature } = verifySchema.parse(req.body);

  const txn = await prisma.paymentTransaction.findFirst({
    where: { providerOrderId: orderId, userId: req.user.id, provider: "RAZORPAY" },
  });
  if (!txn) throw notFound("Payment order not found");

  if (txn.status === "SUCCESS") {
    return res.json({
      success: true,
      duplicate: true,
      message: "Payment already verified",
      data: { transactionId: txn.id, orderId, paymentId: txn.providerPaymentId, status: txn.status },
    });
  }

  const valid = razorpay.verifyCheckoutSignature({ orderId, paymentId, signature });
  if (!valid) {
    await prisma.paymentTransaction.update({
      where: { id: txn.id },
      data: { status: "FAILED", metadata: { ...(txn.metadata || {}), failureReason: "INVALID_SIGNATURE" } },
    });
    throw new HttpError(400, "Invalid Razorpay payment signature");
  }

  const updated = await prisma.paymentTransaction.update({
    where: { id: txn.id },
    data: {
      status: "SUCCESS",
      providerPaymentId: paymentId,
      metadata: { ...(txn.metadata || {}), verifiedVia: "CHECKOUT_SIGNATURE" },
    },
  });

  if (!txn.donationId) {
    const donor = await getDonorContext(req.user.id);
    if (donor?.walletAccount) {
      await topUp({
        walletId: donor.walletAccount.id,
        amountPaise: rupeesToPaise(txn.amount.toString()),
        idempotencyKey: `rzp-topup:${orderId}`,
        description: `Razorpay top-up (${paymentId})`,
      });
    }
  }

  await audit({
    actorId: req.user.id,
    action: "RAZORPAY_PAYMENT_VERIFIED",
    entity: "PaymentTransaction",
    entityId: updated.id,
    metadata: { orderId, paymentId, donationId: txn.donationId },
    req,
  });

  res.json({
    success: true,
    message: "Payment verified successfully",
    data: { transactionId: updated.id, orderId, paymentId, status: updated.status },
  });
});

/**
 * Unauthenticated Razorpay webhook handler.
 * Verifies `x-razorpay-signature` against the exact raw request body buffer.
 */
export const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.get("x-razorpay-signature");
  const rawBody = req.rawBody;

  if (!razorpay.verifyWebhookSignature({ rawBody, signature })) {
    return res.status(401).json({
      success: false,
      message: "Invalid webhook signature",
    });
  }

  const event = req.body?.event;
  const paymentEntity = req.body?.payload?.payment?.entity;
  const transferEntity = req.body?.payload?.transfer?.entity;

  if ((event === "payment.captured" || event === "order.paid") && paymentEntity?.order_id) {
    const txn = await prisma.paymentTransaction.findFirst({
      where: { providerOrderId: paymentEntity.order_id, provider: "RAZORPAY" },
    });
    if (txn && txn.status !== "SUCCESS") {
      await prisma.paymentTransaction.update({
        where: { id: txn.id },
        data: {
          status: "SUCCESS",
          providerPaymentId: paymentEntity.id || txn.providerPaymentId,
          metadata: { ...(txn.metadata || {}), verifiedVia: `WEBHOOK:${event}` },
        },
      });
      await audit({
        actorId: null,
        action: "RAZORPAY_WEBHOOK_PAYMENT_CAPTURED",
        entity: "PaymentTransaction",
        entityId: txn.id,
        metadata: { event, orderId: paymentEntity.order_id, paymentId: paymentEntity.id },
        req,
      });
    }
  } else if (event === "payment.failed" && paymentEntity?.order_id) {
    const txn = await prisma.paymentTransaction.findFirst({
      where: { providerOrderId: paymentEntity.order_id, provider: "RAZORPAY" },
    });
    if (txn && txn.status === "PENDING") {
      await prisma.paymentTransaction.update({
        where: { id: txn.id },
        data: {
          status: "FAILED",
          providerPaymentId: paymentEntity.id || txn.providerPaymentId,
          metadata: { ...(txn.metadata || {}), errorCode: paymentEntity.error_code ?? null, verifiedVia: "WEBHOOK:payment.failed" },
        },
      });
    }
  } else if (event === "transfer.processed" && transferEntity?.notes?.allocationId) {
    await prisma.nGOPayout.updateMany({
      where: { allocationId: transferEntity.notes.allocationId },
      data: { status: "COMPLETED", reference: transferEntity.id, processedAt: new Date() },
    });
  } else if (event === "transfer.failed" && transferEntity?.notes?.allocationId) {
    await prisma.nGOPayout.updateMany({
      where: { allocationId: transferEntity.notes.allocationId },
      data: { status: "FAILED", reference: transferEntity.id },
    });
  }

  res.json({ success: true, received: true, event: event ?? null });
});
