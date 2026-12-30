// Multi-currency helpers. Every money value in the database is a BigInt count of MINOR units
// (paise, cents, yen...) together with an ISO 4217 currency code. No floating point anywhere.
// Column names ending in "Paise" predate multi-currency: they now mean "minor units of the row's currency".
import { MoneyError } from "./moneyError.js";

const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
const THREE_DECIMAL = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);

// Currencies donors/NGOs may use. Must also be present in the exchange-rate feed to convert across currencies.
export const SUPPORTED_CURRENCIES = [
  "AED", "AFN", "ALL", "AMD", "ANG", "AOA", "ARS", "AUD", "AWG", "AZN", "BAM", "BBD", "BDT", "BGN", "BHD", "BIF", "BMD", "BND", "BOB", "BRL",
  "BSD", "BTN", "BWP", "BYN", "BZD", "CAD", "CDF", "CHF", "CLP", "CNY", "COP", "CRC", "CZK", "DJF", "DKK", "DOP", "DZD", "EGP", "ETB", "EUR",
  "FJD", "GBP", "GEL", "GHS", "GMD", "GNF", "GTQ", "GYD", "HKD", "HNL", "HTG", "HUF", "IDR", "ILS", "INR", "IQD", "ISK", "JMD", "JOD", "JPY",
  "KES", "KGS", "KHR", "KMF", "KRW", "KWD", "KZT", "LAK", "LBP", "LKR", "LRD", "LSL", "LYD", "MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP",
  "MRU", "MUR", "MVR", "MWK", "MXN", "MYR", "MZN", "NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", "PHP", "PKR", "PLN",
  "PYG", "QAR", "RON", "RSD", "RWF", "SAR", "SBD", "SCR", "SEK", "SGD", "SLE", "SOS", "SRD", "SZL", "THB", "TJS", "TMT", "TND", "TOP", "TRY",
  "TTD", "TWD", "TZS", "UAH", "UGX", "USD", "UYU", "UZS", "VND", "VUV", "WST", "XAF", "XCD", "XOF", "XPF", "YER", "ZAR", "ZMW",
];
const SUPPORTED = new Set(SUPPORTED_CURRENCIES);

export const isSupportedCurrency = (code) => typeof code === "string" && SUPPORTED.has(code.toUpperCase());

export const assertCurrency = (code) => {
  const c = String(code ?? "").toUpperCase();
  if (!SUPPORTED.has(c)) throw new MoneyError(`Unsupported currency "${code}"`);
  return c;
};

/** Number of decimal places in the currency's minor unit (JPY 0, USD/INR 2, KWD 3). */
export const currencyExponent = (code) => {
  const c = assertCurrency(code);
  return ZERO_DECIMAL.has(c) ? 0 : THREE_DECIMAL.has(c) ? 3 : 2;
};

const pow10 = (n) => 10n ** BigInt(n);

/** "1250.50" + "USD" -> 125050n. Rejects more decimals than the currency allows. */
export const majorToMinor = (value, currency = "INR") => {
  if (value === null || value === undefined || value === "") throw new MoneyError("Amount is required");
  const exp = currencyExponent(currency);
  const text = String(value).trim();
  const re = exp === 0 ? /^\d{1,12}$/ : new RegExp(`^\\d{1,12}(\\.\\d{1,${exp}})?$`);
  if (!re.test(text)) {
    throw new MoneyError(exp === 0 ? `Amount must be a whole number in ${currency}` : `Amount must be a positive number with at most ${exp} decimals`);
  }
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * pow10(exp) + (exp ? BigInt(fraction.padEnd(exp, "0")) : 0n);
};

/** 125050n + "USD" -> "1250.50" (exact string, never a float). */
export const minorToMajorString = (minor, currency = "INR") => {
  const exp = currencyExponent(currency);
  const v = BigInt(minor ?? 0n);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / pow10(exp);
  const frac = exp ? (abs % pow10(exp)).toString().padStart(exp, "0") : "";
  return `${neg ? "-" : ""}${whole}${exp ? `.${frac}` : ""}`;
};

/** Display-only number (may lose precision above 2^53 minor units; never use for arithmetic). */
export const minorToMajorNumber = (minor, currency = "INR") => Number(minor ?? 0n) / 10 ** currencyExponent(currency);

/** Human text such as "₹1,250.50" or "$1,250.50" using Intl. Display only. */
export const formatMoney = (minor, currency = "INR", locale = "en-IN") => {
  const exp = currencyExponent(currency);
  const v = BigInt(minor ?? 0n);
  const whole = v / pow10(exp);
  const frac = exp ? (v % pow10(exp)).toString().padStart(exp, "0") : "";
  let symbol = currency;
  try {
    symbol = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
  } catch { /* unknown to this ICU build: fall back to the code */ }
  const sep = symbol.length > 1 && /[A-Z]$/.test(symbol) ? " " : "";
  return `${symbol}${sep}${whole.toLocaleString(locale)}${exp ? `.${frac}` : ""}`;
};

/* ---------- exchange rates (scaled integers) ---------- */
export const RATE_SCALE_DIGITS = 12;
const RATE_SCALE = pow10(RATE_SCALE_DIGITS);

/** "0.012345" -> 12345000000n (scaled by 1e12). */
export const parseRate = (value) => {
  const text = String(value).trim();
  if (!/^\d{1,12}(\.\d{1,12})?$/.test(text)) throw new MoneyError("Invalid exchange rate");
  const [w, f = ""] = text.split(".");
  const scaled = BigInt(w) * RATE_SCALE + BigInt(f.padEnd(RATE_SCALE_DIGITS, "0"));
  if (scaled <= 0n) throw new MoneyError("Exchange rate must be positive");
  return scaled;
};

export const rateToString = (scaled) => {
  const w = scaled / RATE_SCALE;
  return `${w}.${(scaled % RATE_SCALE).toString().padStart(RATE_SCALE_DIGITS, "0")}`;
};

/** Cross rate (units of `to` per 1 `from`) from two USD-based rates, as a scaled bigint. */
export const crossRate = (usdToFrom, usdToTo) => {
  const f = typeof usdToFrom === "bigint" ? usdToFrom : parseRate(usdToFrom);
  const t = typeof usdToTo === "bigint" ? usdToTo : parseRate(usdToTo);
  return (t * RATE_SCALE * 2n + f) / (f * 2n); // round half up
};

const divRound = (num, den, mode) => {
  if (mode === "ceil") return (num + den - 1n) / den;
  if (mode === "floor") return num / den;
  return (num * 2n + den) / (den * 2n);
};

/**
 * Convert minor units between currencies with a scaled-integer rate (units of `to` per 1 `from`, major to major).
 * mode: "round" (default, half-up) | "ceil" | "floor".
 */
export const convertMinor = (amountMinor, from, to, rate, mode = "round") => {
  const a = BigInt(amountMinor);
  if (from === to) return a;
  const r = typeof rate === "bigint" ? rate : parseRate(rate);
  const num = a * r * pow10(currencyExponent(to));
  const den = pow10(currencyExponent(from)) * RATE_SCALE;
  return divRound(num, den, mode);
};

/** Sensible default payout currency for an NGO by ISO 3166 alpha-2 country code. */
const COUNTRY_CURRENCY = {
  IN: "INR", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR",
  JP: "JPY", CN: "CNY", HK: "HKD", KR: "KRW", TW: "TWD", TH: "THB", MY: "MYR", ID: "IDR", PH: "PHP", VN: "VND", BD: "BDT", LK: "LKR", NP: "NPR", PK: "PKR",
  KE: "KES", NG: "NGN", GH: "GHS", ZA: "ZAR", UG: "UGX", TZ: "TZS", RW: "RWF", ET: "ETB", EG: "EGP", MA: "MAD", ZM: "ZMW", MW: "MWK",
  BR: "BRL", MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON",
  TR: "TRY", IL: "ILS", UA: "UAH", RU: "USD",
  // Euro area
  DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR", BE: "EUR", IE: "EUR", PT: "EUR", AT: "EUR", FI: "EUR", GR: "EUR", LU: "EUR", HR: "EUR", SK: "EUR", SI: "EUR", EE: "EUR", LV: "EUR", LT: "EUR", MT: "EUR", CY: "EUR",
};
export const defaultCurrencyForCountry = (countryCode) => COUNTRY_CURRENCY[String(countryCode ?? "").toUpperCase()] ?? "USD";

/** All selectable countries as [{code, name, currency}], sorted by name. */
export const listCountries = () => {
  let dn; try { dn = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" }); } catch { return []; }
  const skip = new Set(["ZZ", "EU", "UN", "EZ", "QO", "XA", "XB", "AC", "CP", "DG", "EA", "IC", "TA"]);
  const out = [];
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const a of A) for (const b of A) {
    const code = a + b;
    if (skip.has(code)) continue;
    const name = dn.of(code);
    if (name && name !== code) out.push({ code, name, currency: defaultCurrencyForCountry(code) });
  }
  return out.sort((x, y) => x.name.localeCompare(y.name));
};

/** "IN" -> "India" (English). Falls back to the code. */
export const countryName = (countryCode) => {
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(String(countryCode).toUpperCase()) ?? countryCode; } catch { return countryCode; }
};
