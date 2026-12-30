import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "lucide-react";
import { get, send } from "../../lib/q";
import api from "../../services/api";
import { newKey, dateTime } from "../../lib/format";
import { Section, Notice, Field, inputClass, PageLoader } from "./ui";
import { StatusBadge } from "../grid/cells";

const loadSdk = (clientId) =>
  new Promise((resolve, reject) => {
    if (window.paypal) return resolve(window.paypal);
    const s = document.createElement("script");
    s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
    s.async = true;
    s.onload = () => (window.paypal ? resolve(window.paypal) : reject(new Error("PayPal SDK failed to initialise")));
    s.onerror = () => reject(new Error("Could not load the PayPal SDK (check your connection)"));
    document.body.appendChild(s);
  });

/** PayPal Sandbox checkout (USD). Orders are created and captured by OUR server; the browser never decides the outcome. */
export default function PayPalSandbox({ onPaid }) {
  const qc = useQueryClient();
  const cfg = useQuery({ queryKey: ["paypal-config"], queryFn: () => get("/donor/paypal/config") });
  // Payment history stays hidden until the donor asks for it, then loads one filtered page at a time.
  const [showHistory, setShowHistory] = useState(false);
  const [period, setPeriod] = useState("30d");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ["paypal-payments", period, statusFilter, page],
    queryFn: () => api.get("/donor/paypal/payments", { params: { period, status: statusFilter, page, limit: 5 } }).then((r) => r.data),
    enabled: showHistory,
    placeholderData: keepPreviousData,
  });
  const [amount, setAmount] = useState("10.00");
  const [status, setStatus] = useState(null); // { tone, text }
  const [sdkError, setSdkError] = useState("");
  const box = useRef(null);
  const amountRef = useRef(amount);
  amountRef.current = amount;
  const valid = /^\d{1,3}(\.\d{1,2})?$/.test(amount) && Number(amount) >= 1 && Number(amount) <= 500;

  useEffect(() => {
    if (!cfg.data?.configured || !box.current) return undefined;
    let cancelled = false;
    let buttons;
    loadSdk(cfg.data.clientId)
      .then((paypal) => {
        if (cancelled || !box.current) return;
        box.current.innerHTML = "";
        buttons = paypal.Buttons({
          style: { layout: "vertical", shape: "rect", label: "donate" },
          onClick: (_d, actions) => (/^\d{1,3}(\.\d{1,2})?$/.test(amountRef.current) && Number(amountRef.current) >= 1 ? actions.resolve() : (setStatus({ tone: "error", text: "Enter an amount between $1.00 and $500.00." }), actions.reject())),
          createOrder: async () => {
            setStatus(null);
            const r = await send("post", "/donor/paypal/create-order", { amountUsd: Number(amountRef.current).toFixed(2), idempotencyKey: newKey() });
            return r.data.orderId;
          },
          onApprove: async (data) => {
            try {
              const r = await send("post", "/donor/paypal/capture-order", { orderId: data.orderID });
              setStatus(r.pending
                ? { tone: "warn", text: r.message }
                : { tone: r.wallet?.reason === "RETRY" ? "warn" : "success", text: `${r.message} (Paid ${r.data.currency} ${r.data.amount}, transaction ${r.data.captureId}.)` });
              ["donor-wallet", "donor-dashboard"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
              onPaid?.();
            } catch (e) {
              setStatus({ tone: "error", text: `Payment failed: ${e.message}` });
            }
            qc.invalidateQueries({ queryKey: ["paypal-payments"] });
          },
          onCancel: async (data) => {
            if (data?.orderID) await send("post", "/donor/paypal/cancel-order", { orderId: data.orderID }).catch(() => {});
            setStatus({ tone: "warn", text: "Checkout cancelled. You were not charged." });
            qc.invalidateQueries({ queryKey: ["paypal-payments"] });
          },
          onError: async (err) => {
            setStatus({ tone: "error", text: `PayPal error: ${err?.message || "checkout failed"}` });
            qc.invalidateQueries({ queryKey: ["paypal-payments"] });
          },
        });
        if (buttons.isEligible()) buttons.render(box.current);
      })
      .catch((e) => !cancelled && setSdkError(e.message));
    return () => { cancelled = true; try { buttons?.close(); } catch { /* ignore */ } };
  }, [cfg.data, qc]);

  return (
    <Section title="Add funds with PayPal Sandbox (USD)" description="Pay in US dollars; the amount is added to your wallet in your wallet currency.">
      <Notice tone="sandbox" className="mb-4"><b>Sandbox mode.</b> {cfg.data?.notice ?? "PayPal runs in Sandbox with USD. Successful payments are added to your wallet, converted to its currency."} Use a PayPal sandbox buyer account; no real money moves.</Notice>
      {cfg.isLoading && <PageLoader />}
      {cfg.isError && <Notice tone="error">{cfg.error.message}</Notice>}
      {cfg.data && !cfg.data.configured && (
        <Notice tone="warn">PayPal Sandbox is not configured on the server. Set <code>PAYPAL_CLIENT_ID</code> and <code>PAYPAL_CLIENT_SECRET</code> in <code>server/.env</code> (see README) and restart.</Notice>
      )}
      {cfg.data?.configured && (
        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          <div>
            <Field label="Amount (USD)" htmlFor="usd" hint="$1.00 – $500.00"><input id="usd" inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!valid} /></Field>
            <div className="mt-4" ref={box} aria-label="PayPal checkout buttons" />
            {sdkError && <Notice tone="error" className="mt-3">{sdkError}</Notice>}
          </div>
          <div>{status && <Notice tone={status.tone}>{status.text}</Notice>}</div>
        </div>
      )}
      <div className="mt-6 border-t border-border pt-4">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          aria-expanded={showHistory}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-forest hover:bg-ivory"
        >
          {showHistory ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {showHistory ? "Hide sandbox payments" : "Show sandbox payments"}
        </button>

        {showHistory && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap gap-1" role="group" aria-label="Time period">
                {[["7d", "Last 7 days"], ["30d", "Last 30 days"], ["90d", "Last 3 months"], ["all", "All time"]].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => { setPeriod(id); setPage(1); }}
                    aria-pressed={period === id}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${period === id ? "bg-forest text-white" : "border border-border bg-white text-forest hover:bg-ivory"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className={`${inputClass} !w-auto`}
              >
                <option value="ALL">All statuses</option>
                <option value="SUCCESS">Success</option>
                <option value="PENDING">Pending</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="FAILED">Failed</option>
              </select>
            </div>

            {history.isLoading && <PageLoader label="Loading payments…" />}
            {history.isError && <Notice tone="error" className="mt-3">{history.error.message}</Notice>}
            {history.data && (
              history.data.data.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-[#5E6460]">
                  No sandbox payments for this period and status.
                </p>
              ) : (
                <>
                  <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
                    {history.data.data.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                        <span>{p.currency} {p.amount} · <span className="text-[#7C827F]">{p.orderId}</span></span>
                        <span className="flex items-center gap-3"><span className="text-xs text-[#979C99]">{dateTime(p.createdAt)}</span><StatusBadge value={p.status} /></span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex items-center justify-between text-sm text-[#5E6460]">
                    <span>{history.data.pagination.total} payment(s)</span>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} className="rounded-lg border border-border bg-white px-3 py-1.5 font-semibold text-forest disabled:opacity-40">Previous</button>
                      <span>Page {history.data.pagination.page} / {Math.max(1, history.data.pagination.totalPages)}</span>
                      <button type="button" disabled={page >= history.data.pagination.totalPages} onClick={() => setPage((n) => n + 1)} className="rounded-full border border-border bg-white px-3 py-1.5 font-semibold text-forest disabled:opacity-40">Next</button>
                    </div>
                  </div>
                </>
              )
            )}
          </div>
        )}
      </div>
    </Section>
  );
}
