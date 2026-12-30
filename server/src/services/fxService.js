import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";
import { assertCurrency, crossRate, parseRate, rateToString } from "../utils/currency.js";

/**
 * Exchange rates. Source: open.er-api.com (free, no key, ~160 currencies), refreshed at most every
 * FX_MAX_AGE_HOURS (default 12) and cached in the ExchangeRate table so every server instance agrees.
 * Override the feed with FX_API_URL (must return { result:"success", rates:{...}, time_last_update_unix }).
 * If the feed is down we keep using the last stored rates (shown with their timestamp); with none at all,
 * cross-currency operations fail with 503 instead of guessing.
 */
const BASE = "USD";
const DEFAULT_URL = "https://open.er-api.com/v6/latest/USD";

let fetcher = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`FX feed responded ${res.status}`);
  return res.json();
};
/** Tests can swap the network call. */
export const setFxFetcher = (fn) => { fetcher = fn; memo = null; };

let memo = null; // { rates, asOf, source, loadedAt }
const maxAgeMs = () => Number(process.env.FX_MAX_AGE_HOURS || 12) * 3_600_000;

const normalize = (raw) => {
  const rates = {};
  for (const [code, value] of Object.entries(raw ?? {})) {
    if (/^[A-Z]{3}$/.test(code) && Number(value) > 0) {
      try { rates[code] = rateToString(parseRate(String(Number(value).toFixed(12)))); } catch { /* skip unusable quote */ }
    }
  }
  return rates;
};

const loadRates = async () => {
  const now = Date.now();
  if (memo && now - memo.loadedAt < 10 * 60_000 && now - memo.asOf.getTime() < maxAgeMs()) return memo;

  let row = await prisma.exchangeRate.findUnique({ where: { base: BASE } }).catch(() => null);
  const stale = !row || now - new Date(row.fetchedAt).getTime() > maxAgeMs();
  if (stale) {
    try {
      const body = await fetcher(process.env.FX_API_URL || DEFAULT_URL);
      if (body?.result && body.result !== "success") throw new Error("FX feed reported an error");
      const rates = normalize(body.rates ?? body.conversion_rates);
      if (!rates.USD || Object.keys(rates).length < 10) throw new Error("FX feed returned too few rates");
      const asOf = body.time_last_update_unix ? new Date(body.time_last_update_unix * 1000) : new Date();
      row = await prisma.exchangeRate.upsert({
        where: { base: BASE },
        update: { rates, source: "open.er-api.com", asOf, fetchedAt: new Date() },
        create: { base: BASE, rates, source: "open.er-api.com", asOf, fetchedAt: new Date() },
      });
    } catch (error) {
      if (!row) throw new HttpError(503, "Exchange rates are temporarily unavailable. Please try again shortly.");
      console.warn(`[fx] refresh failed, using stored rates from ${row.asOf.toISOString()}: ${error.message}`);
    }
  }
  memo = { rates: row.rates, asOf: new Date(row.asOf), source: row.source, loadedAt: now };
  return memo;
};

/**
 * Rate for 1 `from` in `to` as a 12-decimal string, plus when the quote is from.
 * Same-currency conversions never touch the feed.
 */
export const getRate = async (from, to) => {
  const f = assertCurrency(from);
  const t = assertCurrency(to);
  if (f === t) return { from: f, to: t, rate: "1.000000000000", scaled: parseRate("1"), asOf: null, source: "identity" };
  const { rates, asOf, source } = await loadRates();
  if (!rates[f] || !rates[t]) throw new HttpError(503, `No exchange rate available for ${!rates[f] ? f : t}`);
  const scaled = crossRate(rates[f], rates[t]);
  return { from: f, to: t, rate: rateToString(scaled), scaled, asOf, source };
};

/** Rates for several target currencies against one base, loaded once. */
export const getRates = async (from, targets) => {
  const out = new Map();
  for (const t of new Set(targets)) out.set(t, await getRate(from, t));
  return out;
};

/** Public: how fresh are the quotes (for UI footnotes such as "rates as of ..."). */
export const fxStatus = async () => {
  const { asOf, source } = await loadRates();
  return { base: BASE, asOf, source };
};
