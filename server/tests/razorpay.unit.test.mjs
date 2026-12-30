import crypto from "crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getPublicRazorpayConfig,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../src/services/razorpayService.js";

test("Razorpay checkout signature verification uses HMAC-SHA256 timing-safe check", () => {
  process.env.RAZORPAY_KEY_ID = "rzp_test_unit123";
  process.env.RAZORPAY_KEY_SECRET = "unit_secret_xyz";

  const orderId = "order_ABC123";
  const paymentId = "pay_XYZ789";
  const validSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: validSig }), true);
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: validSig.slice(0, -1) + (validSig.endsWith("a") ? "b" : "a") }), false);
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: "short" }), false);

  const cfg = getPublicRazorpayConfig();
  assert.equal(cfg.configured, true);
  assert.equal(cfg.keyId, "rzp_test_unit123");
  assert.equal(cfg.currency, "INR");
  assert.equal(cfg.mode, "test");
  assert.equal("secret" in cfg, false);
});

test("Razorpay webhook signature verification hashes raw payload buffer", () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_unit_123";

  const rawBody = Buffer.from(JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_1" } } } }));
  const validSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  assert.equal(verifyWebhookSignature({ rawBody, signature: validSig }), true);
  assert.equal(verifyWebhookSignature({ rawBody: Buffer.from(rawBody.toString() + " "), signature: validSig }), false);
  assert.equal(verifyWebhookSignature({ rawBody, signature: "" }), false);
});
