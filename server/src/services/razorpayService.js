import crypto from "crypto";
import { HttpError } from "../utils/httpError.js";

/**
 * Razorpay Checkout + Route (linked account split) integration for INR donations.
 * Kept intentionally separate from PayPal Sandbox (USD, paypalService.js).
 * Uses Node's built-in fetch + crypto so no extra runtime SDK is required.
 */
export const RAZORPAY_CURRENCY = "INR";

const baseUrl = () =>
  process.env.RAZORPAY_API_BASE || "https://api.razorpay.com/v1";

export const razorpayConfigured = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

export const razorpayWebhookConfigured = () =>
  Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);

export const getPublicRazorpayConfig = () => ({
  configured: razorpayConfigured(),
  webhookConfigured: razorpayWebhookConfigured(),
  keyId: razorpayConfigured() ? process.env.RAZORPAY_KEY_ID : null,
  currency: RAZORPAY_CURRENCY,
  mode: process.env.RAZORPAY_MODE || (process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") ? "live" : "test"),
  routeSupported: true,
});

const ensureConfigured = () => {
  if (!razorpayConfigured()) {
    throw new HttpError(
      503,
      "Razorpay is not configured on the server (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET)."
    );
  }
};

const authHeader = () =>
  `Basic ${Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
  ).toString("base64")}`;

const call = async (path, { method = "GET", body } = {}) => {
  ensureConfigured();
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const desc =
      json?.error?.description ||
      json?.error?.code ||
      `HTTP ${res.status}`;
    throw new HttpError(res.status >= 400 && res.status < 500 ? 400 : 502, `Razorpay error: ${desc}`);
  }
  return json;
};

/**
 * Create a Razorpay order in integer paise.
 * If `transfers` are supplied (Razorpay Route), Razorpay automatically splits
 * the net NGO share(s) to each NGO's linked account (`acc_*`) while retaining
 * the platform fee + GST in SevaSphere's primary account.
 */
export const createOrder = async ({
  amountPaise,
  currency = RAZORPAY_CURRENCY,
  receipt,
  notes = {},
  transfers = [],
}) => {
  const amt = BigInt(amountPaise);
  if (amt < 100n) {
    throw new HttpError(400, "Minimum Razorpay order amount is ₹1 (100 paise).");
  }
  if (amt > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new HttpError(400, "Order amount exceeds supported range.");
  }

  const payload = {
    amount: Number(amt),
    currency,
    receipt: String(receipt || `sev_${Date.now()}`).slice(0, 40),
    notes,
  };

  if (Array.isArray(transfers) && transfers.length > 0) {
    payload.transfers = transfers.map((t) => ({
      account: t.account,
      amount: Number(BigInt(t.amountPaise)),
      currency: t.currency || currency,
      notes: t.notes || {},
      linked_account_notes: t.linkedAccountNotes || [],
      on_hold: t.onHold ? 1 : 0,
      ...(t.onHoldUntil ? { on_hold_until: t.onHoldUntil } : {}),
    }));
  }

  return call("/orders", { method: "POST", body: payload });
};

/** Create Razorpay Route transfers on an already-captured payment. */
export const createRouteTransfersForPayment = async ({ paymentId, transfers }) => {
  if (!paymentId) throw new HttpError(400, "paymentId is required for transfers.");
  if (!Array.isArray(transfers) || transfers.length === 0) {
    throw new HttpError(400, "At least one transfer is required.");
  }

  return call(`/payments/${encodeURIComponent(paymentId)}/transfers`, {
    method: "POST",
    body: {
      transfers: transfers.map((t) => ({
        account: t.account,
        amount: Number(BigInt(t.amountPaise)),
        currency: t.currency || RAZORPAY_CURRENCY,
        notes: t.notes || {},
        on_hold: t.onHold ? 1 : 0,
      })),
    },
  });
};

const timingSafeHexEqual = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/** Verify the checkout callback signature: HMAC_SHA256(orderId|paymentId, RAZORPAY_KEY_SECRET). */
export const verifyCheckoutSignature = ({ orderId, paymentId, signature }) => {
  ensureConfigured();
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return timingSafeHexEqual(expected, String(signature));
};

/** Verify a webhook signature: HMAC_SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET). */
export const verifyWebhookSignature = ({ rawBody, signature }) => {
  if (!razorpayWebhookConfigured()) {
    throw new HttpError(503, "RAZORPAY_WEBHOOK_SECRET is not configured on the server.");
  }
  if (!rawBody || !signature) return false;
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
  return timingSafeHexEqual(expected, String(signature));
};
