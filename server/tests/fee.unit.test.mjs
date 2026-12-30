import { test } from "node:test";
import assert from "node:assert/strict";
import { computeFee, grossUpForNet, priceAllocation, feeTaxFor } from "../src/utils/fee.js";

test("10% fee + 18% GST on the fee (India)", () => {
  const r = computeFee({ grossMinor: 100000n, feeRateBps: 1000, taxRateBps: 1800 });
  assert.equal(r.feeMinor, 10000n);
  assert.equal(r.taxMinor, 1800n);
  assert.equal(r.netMinor, 88200n);
  assert.equal(r.feeMinor + r.taxMinor + r.netMinor, r.grossMinor);
});

test("no tax outside configured countries", () => {
  assert.equal(feeTaxFor("IN").bps, 1800);
  assert.equal(feeTaxFor("in").label, "GST");
  assert.equal(feeTaxFor("US").bps, 0);
  const r = computeFee({ grossMinor: 5000n, feeRateBps: 1000, taxRateBps: 0 });
  assert.deepEqual([r.feeMinor, r.taxMinor, r.netMinor], [500n, 0n, 4500n]);
});

test("rounding is half-up and the parts always add up (property test)", () => {
  for (let i = 0; i < 5000; i++) {
    const gross = BigInt(1 + Math.floor(Math.random() * 1e9));
    const tax = [0, 1800, 2000][i % 3];
    const r = computeFee({ grossMinor: gross, feeRateBps: 1000, taxRateBps: tax });
    assert.equal(r.feeMinor + r.taxMinor + r.netMinor, gross);
    assert.ok(r.netMinor >= 0n);
  }
  assert.equal(computeFee({ grossMinor: 5n, feeRateBps: 1000 }).feeMinor, 1n); // 0.5 rounds up
  assert.equal(computeFee({ grossMinor: 4n, feeRateBps: 1000 }).feeMinor, 0n); // 0.4 rounds down
});

test("cover-the-fee: NGO nets at least the intended amount, using the smallest such gross", () => {
  for (let i = 0; i < 3000; i++) {
    const net = BigInt(1 + Math.floor(Math.random() * 1e8));
    const tax = [0, 1800][i % 2];
    const gross = grossUpForNet({ netMinor: net, feeRateBps: 1000, taxRateBps: tax });
    assert.ok(computeFee({ grossMinor: gross, feeRateBps: 1000, taxRateBps: tax }).netMinor >= net);
    if (gross > net) assert.ok(computeFee({ grossMinor: gross - 1n, feeRateBps: 1000, taxRateBps: tax }).netMinor < net);
  }
  const p = priceAllocation({ amountMinor: 100000n, coverFee: true, feeRateBps: 1000, taxRateBps: 1800 });
  assert.equal(p.grossMinor, 113379n);
  assert.ok(p.netMinor >= 100000n && p.netMinor - 100000n <= 2n);
});

test("priceAllocation without cover keeps the amount as gross", () => {
  const p = priceAllocation({ amountMinor: 50000n, coverFee: false, feeRateBps: 1000, taxRateBps: 1800 });
  assert.equal(p.grossMinor, 50000n);
  assert.equal(p.netMinor, 44100n);
});
