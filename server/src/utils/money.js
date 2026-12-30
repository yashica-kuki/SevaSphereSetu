// Money is always an integer count of minor units (BigInt) plus a currency code. Never use floating point for money.
// "Paise" in names is historical: it means minor units of the row's currency (cents, yen, ...). Default currency is INR.
import { MoneyError } from "./moneyError.js";
import { majorToMinor, minorToMajorNumber, minorToMajorString, formatMoney } from "./currency.js";

export { MoneyError };

/** Parse a major-unit string/number such as "1250.50" into BigInt minor units without floats. */
export const rupeesToPaise = (value, currency = "INR") => majorToMinor(value, currency);

export const optionalRupeesToPaise = (value, currency = "INR") =>
  value === null || value === undefined || value === "" ? null : rupeesToPaise(value, currency);

export const toBigInt = (value) => (typeof value === "bigint" ? value : BigInt(value));

export const minBig = (...values) => values.reduce((a, b) => (b < a ? b : a));
export const maxBig = (...values) => values.reduce((a, b) => (b > a ? b : a));

/**
 * Presentation helper: { paise: "12050", rupees: 120.5, currency: "INR", value: "120.50" }.
 * `paise`/`rupees` keep their old names so existing clients keep working; they mean minor/major units of `currency`.
 * `rupees` is display-only; `value` is the exact decimal string.
 */
export const toAmount = (minor, currency = "INR") => {
  const value = minor == null ? 0n : toBigInt(minor);
  return { paise: value.toString(), rupees: minorToMajorNumber(value, currency), currency, value: minorToMajorString(value, currency) };
};

export const formatInr = (paise) => formatMoney(paise ?? 0n, "INR", "en-IN");
export { formatMoney };

/**
 * Split `total` paise across weights using the largest-remainder method.
 * Result always sums to exactly `total` (integer arithmetic only).
 */
export const splitByWeights = (total, weights) => {
  const t = toBigInt(total);
  const scaled = weights.map((w) => BigInt(Math.max(0, Math.round(w * 1_000_000))));
  const sum = scaled.reduce((a, b) => a + b, 0n);
  if (sum === 0n || weights.length === 0) return weights.map(() => 0n);

  const base = scaled.map((w) => (t * w) / sum);
  let remainder = t - base.reduce((a, b) => a + b, 0n);
  const order = scaled
    .map((w, i) => ({ i, rem: (t * w) % sum }))
    .sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1));
  for (let k = 0; remainder > 0n; k = (k + 1) % order.length) {
    base[order[k].i] += 1n;
    remainder -= 1n;
  }
  return base;
};

export const startOfMonth = (date = new Date()) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
