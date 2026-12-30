import { prisma } from "../config/prisma.js";
import { HttpError, badRequest } from "../utils/httpError.js";
import { toAmount, formatMoney } from "../utils/money.js";
import { currencyExponent, convertMinor, assertCurrency } from "../utils/currency.js";
import { getRate } from "./fxService.js";

/**
 * Simulated wallet in the donor's currency (default INR). All values are BigInt minor units of wallet.currency.
 * balancePaise  = total funds in wallet
 * reservedPaise = funds held for in-flight donations
 * available     = balance - reserved
 * Ledger rows are append-only (never updated or deleted).
 */

export const MAX_TOPUP_PAISE = 10_000_000n; // ₹1,00,000 per simulated top-up (INR)
export const MIN_TOPUP_PAISE = 100n; // ₹1 (INR)

/**
 * Demo top-up limits for any currency: at least one whole unit; at most the equivalent of ₹1,00,000
 * (rounded down to a whole number of major units). Falls back to a fixed 1,000 units if rates are unavailable.
 */
export const topUpLimits = async (currency) => {
  const cur = assertCurrency(currency);
  const unit = 10n ** BigInt(currencyExponent(cur));
  if (cur === "INR") return { min: MIN_TOPUP_PAISE, max: MAX_TOPUP_PAISE };
  let max;
  try {
    const rate = await getRate("INR", cur);
    max = convertMinor(MAX_TOPUP_PAISE, "INR", cur, rate.scaled, "floor");
    max = (max / unit) * unit;
  } catch {
    max = 1000n * unit;
  }
  return { min: unit, max: max < unit ? unit : max };
};

export const lockWallet = async (tx, walletId) => {
  const rows = await tx.$queryRaw`SELECT "id" FROM "WalletAccount" WHERE "id" = ${walletId}::uuid FOR UPDATE`;
  if (!rows.length) throw new HttpError(404, "Wallet not found");
  return tx.walletAccount.findUnique({ where: { id: walletId } });
};

const appendLedger = (tx, wallet, { type, amountPaise, description, referenceId, idempotencyKey }) =>
  tx.walletLedger.create({
    data: {
      walletId: wallet.id,
      type,
      amountPaise,
      balanceAfterPaise: wallet.balancePaise,
      reservedAfterPaise: wallet.reservedBalancePaise,
      description,
      referenceId: referenceId ?? null,
      idempotencyKey: idempotencyKey ?? null,
    },
  });

const writeBalances = (tx, wallet, balancePaise, reservedPaise) => {
  if (balancePaise < 0n || reservedPaise < 0n || reservedPaise > balancePaise) {
    throw new HttpError(409, "Wallet integrity check failed");
  }
  return tx.walletAccount.update({
    where: { id: wallet.id },
    data: { balancePaise, reservedBalancePaise: reservedPaise },
  });
};

export const available = (wallet) => wallet.balancePaise - wallet.reservedBalancePaise;

const scopedKey = (walletId, key) => (key ? `${walletId}:${key}` : null);

export const serializeWallet = (wallet) => ({
  currency: wallet.currency,
  total: toAmount(wallet.balancePaise, wallet.currency),
  reserved: toAmount(wallet.reservedBalancePaise, wallet.currency),
  available: toAmount(available(wallet), wallet.currency),
  simulated: true,
});

/** NOTE: pass the wallet currency explicitly; do not use as a bare `.map(serializeLedger)` callback. */
export const serializeLedger = (e, currency = "INR") => ({
  id: e.id,
  type: e.type,
  amount: toAmount(e.amountPaise, currency),
  balanceAfter: toAmount(e.balanceAfterPaise, currency),
  reservedAfter: toAmount(e.reservedAfterPaise, currency),
  description: e.description,
  referenceId: e.referenceId,
  createdAt: e.createdAt,
});

/** Add simulated funds. Safe to retry with the same idempotencyKey. */
export const topUp = async ({ walletId, amountPaise, idempotencyKey, description = "Simulated wallet top-up (demo)", skipLimits = false }) => {
  const walletInfo = await prisma.walletAccount.findUnique({ where: { id: walletId }, select: { currency: true } });
  if (!walletInfo) throw new HttpError(404, "Wallet not found");
  const limits = skipLimits ? null : await topUpLimits(walletInfo.currency);
  if (limits && (amountPaise < limits.min || amountPaise > limits.max)) {
    throw badRequest(`Top-up must be between ${formatMoney(limits.min, walletInfo.currency)} and ${formatMoney(limits.max, walletInfo.currency)}`);
  }
  if (!idempotencyKey) throw badRequest("An idempotency key is required");
  const key = scopedKey(walletId, `topup:${idempotencyKey}`);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.walletLedger.findUnique({ where: { idempotencyKey: key } });
      if (existing) return { entry: existing, duplicate: true };
      const wallet = await lockWallet(tx, walletId);
      const updated = await writeBalances(tx, wallet, wallet.balancePaise + amountPaise, wallet.reservedBalancePaise);
      const entry = await appendLedger(tx, updated, { type: "TOPUP", amountPaise, description, idempotencyKey: key });
      return { entry, duplicate: false, wallet: updated };
    });
  } catch (err) {
    if (err.code === "P2002") {
      const entry = await prisma.walletLedger.findUnique({ where: { idempotencyKey: key } });
      if (entry) return { entry, duplicate: true };
    }
    throw err;
  }
};

/** Reserve funds for a donation. Must run inside the donation transaction. */
export const holdFunds = async (tx, { walletId, amountPaise, referenceId, idempotencyKey, description }) => {
  const wallet = await lockWallet(tx, walletId);
  if (!wallet.isActive) throw new HttpError(409, "Wallet is inactive");
  if (available(wallet) < amountPaise) throw new HttpError(402, "Insufficient available wallet balance");
  const updated = await writeBalances(tx, wallet, wallet.balancePaise, wallet.reservedBalancePaise + amountPaise);
  const entry = await appendLedger(tx, updated, {
    type: "DONATION_HOLD",
    amountPaise,
    description,
    referenceId,
    idempotencyKey: scopedKey(walletId, `${idempotencyKey}:hold`),
  });
  return { wallet: updated, entry };
};

/** Convert a hold into a debit. Must run inside the donation transaction. */
export const debitHeldFunds = async (tx, { walletId, amountPaise, referenceId, idempotencyKey, description }) => {
  const wallet = await tx.walletAccount.findUnique({ where: { id: walletId } });
  if (wallet.reservedBalancePaise < amountPaise) throw new HttpError(409, "No matching hold to debit");
  const updated = await writeBalances(tx, wallet, wallet.balancePaise - amountPaise, wallet.reservedBalancePaise - amountPaise);
  const entry = await appendLedger(tx, updated, {
    type: "DONATION_DEBIT",
    amountPaise,
    description,
    referenceId,
    idempotencyKey: scopedKey(walletId, `${idempotencyKey}:debit`),
  });
  return { wallet: updated, entry };
};

/** Credit funds back after a donation is refunded. Runs inside caller's transaction. */
export const refundToWallet = async (tx, { walletId, amountPaise, referenceId, idempotencyKey, description }) => {
  const wallet = await lockWallet(tx, walletId);
  const updated = await writeBalances(tx, wallet, wallet.balancePaise + amountPaise, wallet.reservedBalancePaise);
  const entry = await appendLedger(tx, updated, {
    type: "REFUND",
    amountPaise,
    description,
    referenceId,
    idempotencyKey: scopedKey(walletId, idempotencyKey),
  });
  return { wallet: updated, entry };
};

/** Reverse an earlier TOPUP (e.g. a mistaken demo top-up). */
export const reverseTopUp = async ({ ledgerEntryId, reason }) => {
  return prisma.$transaction(async (tx) => {
    const original = await tx.walletLedger.findUnique({ where: { id: ledgerEntryId } });
    if (!original) throw new HttpError(404, "Ledger entry not found");
    if (original.type !== "TOPUP") throw badRequest("Only TOPUP entries can be reversed");
    const key = scopedKey(original.walletId, `reversal:${original.id}`);
    const already = await tx.walletLedger.findUnique({ where: { idempotencyKey: key } });
    if (already) throw new HttpError(409, "This entry was already reversed");

    const wallet = await lockWallet(tx, original.walletId);
    if (available(wallet) < original.amountPaise) {
      throw new HttpError(409, "Cannot reverse: funds were already used or reserved");
    }
    const updated = await writeBalances(tx, wallet, wallet.balancePaise - original.amountPaise, wallet.reservedBalancePaise);
    const entry = await appendLedger(tx, updated, {
      type: "REVERSAL",
      amountPaise: original.amountPaise,
      description: `Reversal of top-up: ${reason}`,
      referenceId: original.id,
      idempotencyKey: key,
    });
    return { entry, wallet: updated };
  });
};

/** Manual correction by an admin (signed amount). */
export const adjustWallet = async ({ walletId, amountPaise, reason, idempotencyKey }) => {
  if (amountPaise === 0n) throw badRequest("Adjustment cannot be zero");
  return prisma.$transaction(async (tx) => {
    const key = scopedKey(walletId, `adjust:${idempotencyKey}`);
    const existing = await tx.walletLedger.findUnique({ where: { idempotencyKey: key } });
    if (existing) return { entry: existing, duplicate: true };
    const wallet = await lockWallet(tx, walletId);
    const updated = await writeBalances(tx, wallet, wallet.balancePaise + amountPaise, wallet.reservedBalancePaise);
    const entry = await appendLedger(tx, updated, {
      type: "ADJUSTMENT",
      amountPaise,
      description: `Admin adjustment: ${reason}`,
      idempotencyKey: key,
    });
    return { entry, wallet: updated, duplicate: false };
  });
};

export const getDonorContext = async (userId) => {
  const donor = await prisma.donorProfile.findUnique({
    where: { userId },
    include: { walletAccount: true },
  });
  if (!donor) throw new HttpError(404, "Donor profile not found");
  if (!donor.walletAccount) {
    donor.walletAccount = await prisma.walletAccount.create({ data: { donorId: donor.id, currency: donor.preferredCurrency || "INR" } });
  }
  return donor;
};

/**
 * Change the donor's currency. Only allowed while the wallet has never been used, because limits, budgets and
 * history are all stored in the wallet currency and must not be mixed.
 */
export const setDonorCurrency = async (donorId, currency) => {
  const cur = assertCurrency(currency);
  return prisma.$transaction(async (tx) => {
    const wallet = await tx.walletAccount.findUnique({ where: { donorId } });
    if (wallet) {
      if (wallet.currency === cur) return wallet;
      const used = await tx.walletLedger.count({ where: { walletId: wallet.id } });
      const donations = await tx.donation.count({ where: { donorId } });
      if (used > 0 || donations > 0) throw new HttpError(409, "Your wallet currency can't be changed after it has been used. Contact support to open a new wallet.");
      await tx.walletAccount.update({ where: { id: wallet.id }, data: { currency: cur } });
    }
    await tx.donorProfile.update({ where: { id: donorId }, data: { preferredCurrency: cur } });
    return tx.walletAccount.findUnique({ where: { donorId } });
  });
};
