import { test } from "node:test";
import assert from "node:assert/strict";
import { majorToMinor, minorToMajorString, currencyExponent, convertMinor, crossRate, parseRate, rateToString, formatMoney, defaultCurrencyForCountry, assertCurrency } from "../src/utils/currency.js";
import { rupeesToPaise, toAmount } from "../src/utils/money.js";

test("currency exponents: JPY 0, USD/INR 2, KWD 3", () => {
  assert.equal(currencyExponent("JPY"), 0);
  assert.equal(currencyExponent("usd"), 2);
  assert.equal(currencyExponent("INR"), 2);
  assert.equal(currencyExponent("KWD"), 3);
  assert.throws(() => currencyExponent("XXX"));
});

test("majorToMinor respects each currency's decimals", () => {
  assert.equal(majorToMinor("1250.50", "USD"), 125050n);
  assert.equal(majorToMinor("500", "JPY"), 500n);
  assert.equal(majorToMinor("1.234", "KWD"), 1234n);
  assert.throws(() => majorToMinor("1.5", "JPY"));
  assert.throws(() => majorToMinor("1.2345", "KWD"));
  assert.throws(() => majorToMinor("1.234", "USD"));
  assert.throws(() => majorToMinor("-1", "USD"));
  assert.equal(rupeesToPaise("1250.50"), 125050n); // legacy INR behaviour unchanged
});

test("minorToMajorString is exact and round-trips", () => {
  for (const cur of ["USD", "JPY", "KWD", "INR"]) {
    for (const v of [0n, 1n, 7n, 999n, 123456789n]) assert.equal(majorToMinor(minorToMajorString(v, cur), cur), v);
  }
  assert.equal(minorToMajorString(5n, "USD"), "0.05");
  assert.equal(minorToMajorString(1234n, "KWD"), "1.234");
});

test("convertMinor: integer maths across different exponents", () => {
  // 100.00 USD at 83.25 INR/USD = 8325.00 INR
  assert.equal(convertMinor(10000n, "USD", "INR", "83.25"), 832500n);
  // 1000 JPY at 0.0065 USD/JPY = 6.50 USD
  assert.equal(convertMinor(1000n, "JPY", "USD", "0.0065"), 650n);
  // 10.00 USD at 0.307 KWD/USD = 3.070 KWD
  assert.equal(convertMinor(1000n, "USD", "KWD", "0.307"), 3070n);
  // same currency is identity
  assert.equal(convertMinor(12345n, "USD", "USD", "1"), 12345n);
  // rounding modes
  assert.equal(convertMinor(1n, "USD", "INR", "0.5", "ceil"), 1n);
  assert.equal(convertMinor(1n, "USD", "INR", "0.5", "floor"), 0n);
});

test("cross rates from USD-based quotes", () => {
  const r = crossRate("83.25", "0.92"); // INR->EUR via USD
  assert.equal(rateToString(r).slice(0, 8), "0.011051");
  assert.equal(rateToString(parseRate("1")), "1.000000000000");
});

test("formatMoney / toAmount / defaults", () => {
  assert.match(formatMoney(125050n, "INR"), /1,250\.50/);
  assert.match(formatMoney(500n, "JPY", "en-US"), /500$/);
  assert.deepEqual(toAmount(125050n, "USD"), { paise: "125050", rupees: 1250.5, currency: "USD", value: "1250.50" });
  assert.equal(toAmount(5n).currency, "INR");
  assert.equal(defaultCurrencyForCountry("de"), "EUR");
  assert.equal(defaultCurrencyForCountry("ZZ"), "USD");
  assert.equal(assertCurrency("eur"), "EUR");
});
