export const inr = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(Number(n) || 0);
// Money is shown in the currency the API sends with each amount ({ rupees, currency }); "rupees" now means major units.
const localeFor = (c) => (c === "INR" ? "en-IN" : undefined);
export const money = (n, currency = "INR") => {
  try { return new Intl.NumberFormat(localeFor(currency), { style: "currency", currency }).format(Number(n) || 0); }
  catch { return `${currency} ${Number(n) || 0}`; }
};
export const moneyFromAmount = (a) => money(a?.rupees ?? 0, a?.currency || "INR");
export const inrFromAmount = moneyFromAmount; // legacy name, now currency-aware
export const currencySymbol = (currency = "INR") => {
  try { return new Intl.NumberFormat(localeFor(currency), { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency; }
  catch { return currency; }
};
export const compactMoney = (n, currency = "INR") => {
  try { return new Intl.NumberFormat(localeFor(currency), { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(Number(n) || 0); }
  catch { return String(n); }
};
export const usd = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n) || 0);
export const dateTime = (d) => (d ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(d)) : "—");
export const dateOnly = (d) => (d ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(d)) : "—");
export const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`);
export const title = (s) => String(s ?? "").replaceAll("_", " ").toLowerCase().replace(/^\w|\s\w/g, (m) => m.toUpperCase());

// Minor units (string/number/bigint) -> major number, using the currency's real decimal places.
export const minorToMajor = (minor, currency = "INR") => {
  let digits = 2;
  try { digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits; } catch { /* keep 2 */ }
  return Number(minor ?? 0) / 10 ** digits;
};
export const moneyFromMinor = (minor, currency = "INR") => money(minorToMajor(minor, currency), currency);

// Public stat: "₹1,20,000 + $3,400 + 2 more" from the per-currency totals (currencies are never added together).
export const donatedLabel = (stats) => {
  const rows = [...(stats?.totalDonatedByCurrency ?? [])].sort((a, b) => Number(b.value) - Number(a.value)).filter((r) => Number(r.minor) > 0);
  if (rows.length === 0) return moneyFromMinor(stats?.totalDonatedPaise ?? 0, "INR");
  const shown = rows.slice(0, 2).map((r) => moneyFromMinor(r.minor, r.currency)).join(" + ");
  return rows.length > 2 ? `${shown} + ${rows.length - 2} more` : shown;
};
