import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { get, send } from "../../lib/q";
import { newKey } from "../../lib/format";
import { useAuth } from "../../context/AuthContext";
import { Section, Notice, Field, Btn, inputClass, PageLoader } from "./ui";

const loadRazorpaySdk = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () =>
      window.Razorpay
        ? resolve(window.Razorpay)
        : reject(new Error("Razorpay SDK failed to initialize."));
    script.onerror = () =>
      reject(new Error("Could not load Razorpay Checkout (check your connection)."));
    document.body.appendChild(script);
  });

const QUICK_AMOUNTS = [100, 500, 1000, 2500];

/** Razorpay Checkout (INR). Orders are created and signatures verified by the server. */
export default function RazorpayCheckout({ onPaid }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const cfg = useQuery({
    queryKey: ["razorpay-config"],
    queryFn: () => get("/donor/razorpay/config"),
  });

  const [amount, setAmount] = useState("500");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { tone, text }

  const valid =
    /^\d{1,7}(\.\d{1,2})?$/.test(amount.trim()) &&
    Number(amount) >= 1 &&
    Number(amount) <= 100000;

  const handlePay = async (e) => {
    e.preventDefault();
    if (!valid) {
      setStatus({ tone: "error", text: "Enter an amount between ₹1 and ₹1,00,000." });
      return;
    }

    setBusy(true);
    setStatus(null);

    try {
      const Razorpay = await loadRazorpaySdk();
      const orderRes = await send("post", "/donor/razorpay/create-order", {
        amountInr: Number(amount).toFixed(2),
        idempotencyKey: newKey(),
      });
      const order = orderRes.data;

      const options = {
        key: order.keyId || cfg.data?.keyId,
        amount: Number(order.amount.paise),
        currency: order.currency || "INR",
        name: "SevaSphere",
        description: "INR Wallet Top-up",
        order_id: order.orderId,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
        },
        theme: { color: "#094C3B" },
        handler: async (response) => {
          try {
            const verifyRes = await send("post", "/donor/razorpay/verify-payment", {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            setStatus({
              tone: "success",
              text: `${verifyRes.message} (Payment ${verifyRes.data.paymentId})`,
            });
            ["donor-wallet", "donor-dashboard"].forEach((k) =>
              qc.invalidateQueries({ queryKey: [k] })
            );
            onPaid?.();
          } catch (err) {
            setStatus({
              tone: "error",
              text: `Payment verification failed: ${err.message}`,
            });
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setStatus({
              tone: "warn",
              text: "Checkout closed. If you did not complete payment, you were not charged.",
            });
          },
        },
      };

      const rzp = new Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setBusy(false);
        setStatus({
          tone: "error",
          text: resp?.error?.description || "Payment failed. Please try again.",
        });
      });
      rzp.open();
    } catch (err) {
      setBusy(false);
      setStatus({ tone: "error", text: err.message || "Unable to start Razorpay checkout." });
    }
  };

  return (
    <Section
      title="Pay with Razorpay (INR)"
      description="Supports UPI, cards, and net banking in Indian rupees. Kept separate from PayPal Sandbox (USD)."
    >
      {cfg.isLoading && <PageLoader label="Checking Razorpay configuration…" />}

      {cfg.isError && (
        <Notice tone="error">Unable to load Razorpay config: {cfg.error.message}</Notice>
      )}

      {cfg.data && !cfg.data.configured && (
        <Notice tone="warn">
          <b>Razorpay is not configured on the server yet.</b> Set{" "}
          <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in{" "}
          <code>server/.env</code> (and restart the backend) to enable live/test INR
          checkout.
        </Notice>
      )}

      {cfg.data?.configured && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6460]">
            <span className="inline-flex items-center gap-1 rounded-full bg-sage px-3 py-1 font-semibold text-forest">
              <ShieldCheck size={14} />
              Mode: {cfg.data.mode?.toUpperCase()}
            </span>
            {cfg.data.routeSupported && (
              <span className="rounded-full bg-ivory px-3 py-1 font-medium text-[#5E6460]">
                Razorpay Route split ready
              </span>
            )}
          </div>

          <form onSubmit={handlePay} className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <Field label="Amount (₹)" htmlFor="rzp-amount">
                <input
                  id="rzp-amount"
                  inputMode="decimal"
                  required
                  className={inputClass}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
            </div>

            {QUICK_AMOUNTS.map((v) => (
              <Btn key={v} variant="outline" onClick={() => setAmount(String(v))}>
                ₹{v.toLocaleString("en-IN")}
              </Btn>
            ))}

            <Btn type="submit" variant="gold" loading={busy} disabled={!valid || busy}>
              Pay ₹{valid ? Number(amount).toLocaleString("en-IN") : "—"}
            </Btn>
          </form>

          {status && <Notice tone={status.tone}>{status.text}</Notice>}
        </div>
      )}
    </Section>
  );
}
