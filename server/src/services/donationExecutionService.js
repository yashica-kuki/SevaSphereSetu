import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";
import { audit } from "./auditService.js";
import { holdFunds, debitHeldFunds, lockWallet, available } from "./walletService.js";
import { spentThisMonth } from "./policyService.js";
import { getRate } from "./fxService.js";
import { convertMinor } from "../utils/currency.js";
import { platformFeeRateBps, feeTaxFor, priceAllocation } from "../utils/fee.js";

export class ExecutionError extends HttpError {
  constructor(code, message, status = 409) {
    super(status, message);
    this.code = code;
  }
}

const donationInclude = {
  allocations: { include: { ngo: { select: { id: true, organizationName: true } }, payout: true } },
};

/**
 * Price every allocation line: platform fee, tax on the fee, and the NGO's net, in the wallet currency;
 * plus the NGO's net converted to its own payout currency at the current rate. Pure given its inputs, so the
 * agent preview and the real execution show exactly the same numbers.
 *
 * allocations[i].amountPaise is the donor's intended amount for that NGO (minor units of the wallet currency):
 *   coverFee=false -> it is the gross; the fee is deducted from what the NGO receives.
 *   coverFee=true  -> it is what the NGO should net; the donor pays the fee (and tax on it) on top.
 */
export const priceAllocations = ({ allocations, coverFee, walletCurrency, ngoById, rateByCurrency }) => {
  const feeRateBps = platformFeeRateBps();
  const lines = allocations.map((a) => {
    const ngo = ngoById.get(a.ngoId);
    const tax = feeTaxFor(ngo?.countryCode);
    const p = priceAllocation({ amountMinor: a.amountPaise, coverFee, feeRateBps, taxRateBps: tax.bps });
    const ngoCurrency = ngo?.payoutCurrency ?? walletCurrency;
    const fx = rateByCurrency.get(ngoCurrency);
    return {
      ...a,
      intendedPaise: a.amountPaise,
      grossPaise: p.grossMinor,
      feePaise: p.feeMinor,
      taxPaise: p.taxMinor,
      netPaise: p.netMinor,
      feeRateBps,
      taxRateBps: tax.bps,
      taxLabel: tax.label,
      ngoCurrency,
      fxRate: fx.rate,
      fxRateAsOf: fx.asOf,
      // Round down: the platform never promises the NGO more than the converted amount.
      netNgoMinor: convertMinor(p.netMinor, walletCurrency, ngoCurrency, fx.scaled, "floor"),
    };
  });
  return { lines, totalGrossPaise: lines.reduce((s, l) => s + l.grossPaise, 0n), totalFeePaise: lines.reduce((s, l) => s + l.feePaise + l.taxPaise, 0n) };
};

/** Look up everything a pricing run needs (NGO country/currency, exchange rates). No money moves here. */
export const loadPricingContext = async (db, { allocations, walletCurrency }) => {
  const ngos = await db.nGOProfile.findMany({
    where: { id: { in: allocations.map((a) => a.ngoId) } },
    select: { id: true, minimumDonationPaise: true, countryCode: true, payoutCurrency: true },
  });
  const ngoById = new Map(ngos.map((n) => [n.id, n]));
  const currencies = [...new Set(ngos.map((n) => n.payoutCurrency))];
  const rateByCurrency = new Map();
  const minRateByCurrency = new Map(); // NGO currency -> wallet currency, for converting NGO minimums
  for (const c of currencies) {
    rateByCurrency.set(c, await getRate(walletCurrency, c));
    minRateByCurrency.set(c, await getRate(c, walletCurrency));
  }
  return { ngoById, rateByCurrency, minRateByCurrency };
};

/** An NGO's minimum donation expressed in the donor's wallet currency (rounded up so it is never understated). */
export const ngoMinimumInWalletCurrency = (ngo, walletCurrency, minRateByCurrency) =>
  !ngo?.minimumDonationPaise ? 0n : convertMinor(ngo.minimumDonationPaise, ngo.payoutCurrency, walletCurrency, minRateByCurrency.get(ngo.payoutCurrency).scaled, "ceil");

/**
 * Commit a donation. This is the ONLY place money leaves a donor wallet for NGOs.
 * Everything happens in one DB transaction after re-validating authorization,
 * budget, wallet funds and NGO eligibility. Safe to call twice with the same key.
 *
 * Amounts: `allocations[i].amountPaise` is the donor's intended amount in the wallet currency. The platform fee
 * (default 10%, plus tax on the fee where it applies) is computed with integer maths; `coverFee` makes the donor
 * pay it on top. The NGO's net is converted to the NGO's payout currency at a rate captured now and stored.
 */
export const executeAllocation = async ({
  donorId,
  walletId,
  policyId,
  allocations,
  idempotencyKey,
  source = "AGENT",
  executionId = null,
  scheduleId = null,
  message = null,
  explanation = null,
  extraBudgetCapPaise = null,
  coverFee = false,
}) => {
  if (!idempotencyKey) throw new ExecutionError("NO_IDEMPOTENCY_KEY", "An idempotency key is required", 400);
  if (!allocations.length) throw new ExecutionError("NOTHING_TO_ALLOCATE", "There is nothing to allocate", 400);
  const total = allocations.reduce((s, a) => s + a.amountPaise, 0n);
  if (total <= 0n || allocations.some((a) => a.amountPaise <= 0n)) {
    throw new ExecutionError("INVALID_AMOUNT", "Allocation amounts must be positive", 400);
  }
  const donationKey = `${donorId}:${idempotencyKey}`;

  // A repeated request returns the original result without touching the exchange-rate feed.
  const prior = await prisma.donation.findUnique({ where: { idempotencyKey: donationKey }, include: donationInclude });
  if (prior) return { ...prior, duplicate: true };

  // Network lookups (exchange rates) happen BEFORE the transaction so no wallet lock is held while waiting.
  const walletRow = await prisma.walletAccount.findUnique({ where: { id: walletId }, select: { currency: true } });
  if (!walletRow) throw new ExecutionError("WALLET_NOT_FOUND", "Wallet not found", 404);
  const pricingCtx = await loadPricingContext(prisma, { allocations, walletCurrency: walletRow.currency });

  try {
    const donation = await prisma.$transaction(
      async (tx) => {
        // 1. Serialize this donor's money movements.
        const wallet = await lockWallet(tx, walletId);
        if (wallet.currency !== walletRow.currency) throw new ExecutionError("CURRENCY_CHANGED", "Wallet currency changed; please retry");

        // 2. Idempotency: a repeated request returns the original result.
        const existing = await tx.donation.findUnique({ where: { idempotencyKey: donationKey }, include: donationInclude });
        if (existing) return { ...existing, duplicate: true };

        // 3. Authorization must still be active right now.
        const policy = await tx.allocationPolicy.findUnique({ where: { id: policyId } });
        if (!policy || policy.donorId !== donorId || policy.authorizationStatus !== "ACTIVE") {
          throw new ExecutionError("NOT_AUTHORIZED", "Automatic donations are not currently authorized", 403);
        }
        if (policy.maxNGOsPerAllocation < allocations.length) {
          throw new ExecutionError("POLICY_LIMIT", "Too many NGOs for the authorized policy");
        }
        for (const a of allocations) {
          if (policy.maxDonationPerNGOPaise && a.amountPaise > policy.maxDonationPerNGOPaise) {
            throw new ExecutionError("POLICY_LIMIT", "Allocation exceeds the authorized per-NGO maximum");
          }
          if (a.amountPaise < policy.minDonationPaise) {
            throw new ExecutionError("POLICY_LIMIT", "Allocation is below the authorized minimum");
          }
        }

        // 4. NGO eligibility, re-checked against the database inside the transaction.
        const ngos = await tx.nGOProfile.findMany({
          where: { id: { in: allocations.map((a) => a.ngoId) }, status: "VERIFIED", user: { isActive: true } },
          select: { id: true, minimumDonationPaise: true, countryCode: true, payoutCurrency: true },
        });
        const ngoMap = new Map(ngos.map((n) => [n.id, n]));
        for (const a of allocations) {
          const ngo = ngoMap.get(a.ngoId);
          if (!ngo) throw new ExecutionError("NGO_INELIGIBLE", "A selected NGO is no longer verified and active");
          const pre = pricingCtx.ngoById.get(a.ngoId);
          if (!pre || pre.payoutCurrency !== ngo.payoutCurrency || pre.countryCode !== ngo.countryCode) {
            throw new ExecutionError("NGO_CHANGED", "An NGO's payout details changed; please retry");
          }
          if (a.amountPaise < ngoMinimumInWalletCurrency(ngo, wallet.currency, pricingCtx.minRateByCurrency)) {
            throw new ExecutionError("NGO_INELIGIBLE", "Allocation is below an NGO's minimum donation");
          }
        }

        // 5. Price the donation: fee, tax on the fee, NGO net and currency conversion (all integer maths).
        const pricing = priceAllocations({ allocations, coverFee, walletCurrency: wallet.currency, ngoById: pricingCtx.ngoById, rateByCurrency: pricingCtx.rateByCurrency });
        const outflow = pricing.totalGrossPaise; // what actually leaves the donor's wallet

        // 6. Budget (monthly policy limit + optional schedule cap) and wallet funds apply to the outflow.
        if (policy.monthlyLimitPaise) {
          const spent = await spentThisMonth(tx, donorId);
          if (spent + outflow > policy.monthlyLimitPaise) {
            throw new ExecutionError("BUDGET_EXCEEDED", "This donation would exceed your monthly budget");
          }
        }
        if (extraBudgetCapPaise !== null && outflow > extraBudgetCapPaise) {
          throw new ExecutionError("BUDGET_EXCEEDED", "This donation would exceed the schedule budget");
        }
        if (available(wallet) < outflow) {
          throw new ExecutionError("INSUFFICIENT_FUNDS", "Insufficient available wallet balance", 402);
        }

        // 7. Create records + move money atomically.
        const created = await tx.donation.create({
          data: {
            donorId,
            scheduleId,
            policyId,
            executionId,
            amountPaise: outflow,
            currency: wallet.currency,
            coverFee,
            status: "PENDING",
            isAnonymous: policy.anonymous,
            idempotencyKey: donationKey,
            source,
            message,
            explanation,
          },
        });
        await holdFunds(tx, {
          walletId,
          amountPaise: outflow,
          referenceId: created.id,
          idempotencyKey: donationKey,
          description: `Hold for donation ${created.id.slice(0, 8)}`,
        });
        await debitHeldFunds(tx, {
          walletId,
          amountPaise: outflow,
          referenceId: created.id,
          idempotencyKey: donationKey,
          description: `Donation to ${allocations.length} NGO(s)`,
        });
        for (const l of pricing.lines) {
          const alloc = await tx.donationAllocation.create({
            data: {
              donationId: created.id,
              ngoId: l.ngoId,
              amountPaise: l.grossPaise,
              grossAmountPaise: l.grossPaise,
              platformFeePaise: l.feePaise,
              feeGstPaise: l.taxPaise,
              netNgoAmountPaise: l.netPaise,
              feeRateBps: l.feeRateBps,
              feeTaxRateBps: l.taxRateBps,
              feeTaxLabel: l.taxLabel,
              currency: wallet.currency,
              ngoCurrency: l.ngoCurrency,
              fxRate: l.fxRate,
              fxRateAsOf: l.fxRateAsOf,
              netNgoAmountNgoMinor: l.netNgoMinor,
              status: "COMPLETED",
              matchScore: l.matchScore ?? null,
              reason: l.reason ?? null,
              breakdown: l.breakdown ?? undefined,
            },
          });
          // The payout is what the NGO actually receives, in the NGO's own currency.
          await tx.nGOPayout.create({
            data: { ngoId: l.ngoId, allocationId: alloc.id, amountPaise: l.netNgoMinor, currency: l.ngoCurrency, status: "REQUESTED" },
          });
        }
        const done = await tx.donation.update({
          where: { id: created.id },
          data: { status: "COMPLETED" },
          include: donationInclude,
        });
        await audit(
          {
            actorId: null,
            action: "DONATION_EXECUTED",
            entity: "Donation",
            entityId: done.id,
            metadata: {
              donorId, source, executionId, currency: wallet.currency, coverFee,
              totalPaise: outflow.toString(), platformFeeAndTaxPaise: pricing.totalFeePaise.toString(), ngoCount: allocations.length,
            },
          },
          tx
        );
        return { ...done, duplicate: false };
      },
      { timeout: 20000, maxWait: 10000 }
    );
    return donation;
  } catch (error) {
    if (error.code === "P2002") {
      const existing = await prisma.donation.findUnique({ where: { idempotencyKey: donationKey }, include: donationInclude });
      if (existing) return { ...existing, duplicate: true };
    }
    throw error;
  }
};

/** Admin: refund a completed donation back to the donor wallet (blocked once a payout completed). */
export { donationInclude };
