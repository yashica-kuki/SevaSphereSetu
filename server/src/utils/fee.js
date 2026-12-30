// Platform fee maths. Integer minor units only; every rounding step is half-up and documented.
import { MoneyError } from "./money.js";

export const DEFAULT_FEE_RATE_BPS = 1000; // 10%
const BPS = 10_000n;
const BPS2 = BPS * BPS;

const roundDiv = (num, den) => (num * 2n + den) / (den * 2n);

export const platformFeeRateBps = () => {
  const raw = process.env.PLATFORM_FEE_BPS;
  if (raw === undefined || raw === "") return DEFAULT_FEE_RATE_BPS;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 3000) throw new MoneyError("PLATFORM_FEE_BPS must be an integer between 0 and 3000");
  return n;
};

/**
 * Tax charged ON the platform fee, by the NGO's country. India: 18% GST on the fee.
 * Other jurisdictions default to 0 until you register for and configure local indirect tax (VAT/GST).
 * Override or extend with FEE_TAX_RATES_BPS, e.g. "IN:1800,GB:2000". Have an accountant confirm the rules for each country.
 */
export const feeTaxFor = (countryCode) => {
  const cc = String(countryCode ?? "").toUpperCase();
  const table = { IN: 1800 };
  for (const part of String(process.env.FEE_TAX_RATES_BPS ?? "").split(",")) {
    const [k, v] = part.split(":").map((s) => s?.trim());
    if (k && /^\d+$/.test(v ?? "")) table[k.toUpperCase()] = Number(v);
  }
  const bps = table[cc] ?? 0;
  return { bps, label: bps === 0 ? null : cc === "IN" ? "GST" : "Tax" };
};

/** Fee = round(gross * rate); tax = round(fee * taxRate); net to NGO = gross - fee - tax. */
export const computeFee = ({ grossMinor, feeRateBps = platformFeeRateBps(), taxRateBps = 0 }) => {
  const gross = BigInt(grossMinor);
  if (gross < 0n) throw new MoneyError("Gross amount cannot be negative");
  const fee = roundDiv(gross * BigInt(feeRateBps), BPS);
  const tax = roundDiv(fee * BigInt(taxRateBps), BPS);
  const net = gross - fee - tax;
  if (net < 0n) throw new MoneyError("Fee exceeds the donation amount");
  return { grossMinor: gross, feeMinor: fee, taxMinor: tax, netMinor: net, feeRateBps, taxRateBps };
};

/**
 * "Cover the fee": smallest gross such that the NGO still nets at least `netMinor`.
 * gross ~= net / (1 - rate * (1 + taxRate)); solved in integers, then nudged up until the real fee maths satisfies it.
 */
export const grossUpForNet = ({ netMinor, feeRateBps = platformFeeRateBps(), taxRateBps = 0 }) => {
  const net = BigInt(netMinor);
  if (net <= 0n) throw new MoneyError("Amount must be positive");
  const denom = BPS2 - BigInt(feeRateBps) * (BPS + BigInt(taxRateBps));
  if (denom <= 0n) throw new MoneyError("Fee rate is too high to gross up");
  let gross = (net * BPS2 + denom - 1n) / denom;
  while (computeFee({ grossMinor: gross, feeRateBps, taxRateBps }).netMinor < net) gross += 1n;
  while (gross > net && computeFee({ grossMinor: gross - 1n, feeRateBps, taxRateBps }).netMinor >= net) gross -= 1n;
  return gross;
};

/**
 * Price one allocation line.
 * coverFee=false: the donor's amount is gross; the fee comes out of the NGO's share.
 * coverFee=true : the donor's amount is what the NGO should receive; the donor pays the fee on top.
 */
export const priceAllocation = ({ amountMinor, coverFee = false, feeRateBps = platformFeeRateBps(), taxRateBps = 0 }) => {
  const amount = BigInt(amountMinor);
  const gross = coverFee ? grossUpForNet({ netMinor: amount, feeRateBps, taxRateBps }) : amount;
  return computeFee({ grossMinor: gross, feeRateBps, taxRateBps });
};
