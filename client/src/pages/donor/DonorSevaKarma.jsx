import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Sparkles, ShieldCheck, Activity, SlidersHorizontal, CheckCircle2, XCircle, Play, Pause, Ban, Check, ArrowRight, ArrowLeft, Building2, MapPin, ChevronDown, Receipt, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import { get, send } from "../../lib/q";
import { inrFromAmount, dateTime, newKey, title, money, currencySymbol } from "../../lib/format";
import { PageHeader, Section, Notice, Btn, Field, inputClass, QueryState, Empty, Modal, PageLoader } from "../../components/portal/ui";
import { StatusBadge } from "../../components/grid/cells";
import PreferencesForm from "../../components/portal/PreferencesForm";

const STEPS = [
  { id: 1, label: "Preferences & Limits", hint: "Causes and budget", icon: SlidersHorizontal },
  { id: 2, label: "Safety Pledge", hint: "Authorize the agent", icon: ShieldCheck },
  { id: 3, label: "Match & Give", hint: "Preview and donate", icon: Sparkles },
];

const INTENT_STARTERS = [
  "Support education",
  "Hunger relief",
  "Healthcare for families",
  "Support women's livelihoods",
  "Split across my causes",
];
const INTENT_TEXT = {
  "Support education": "Help children go to school and support education",
  "Hunger relief": "Fight hunger and provide meals to families in need",
  "Healthcare for families": "Support healthcare access for families",
  "Support women's livelihoods": "Support women's livelihoods and skills training",
  "Split across my causes": "Split my donation across all of my preferred causes",
};

export default function DonorSevaKarma() {
  const [step, setStep] = useState(1);
  const policy = useQuery({ queryKey: ["donor-policy"], queryFn: () => get("/donor/policy") });
  const status = policy.data?.current?.status ?? "NOT_AUTHORIZED";
  const pledgeDone = status === "ACTIVE" || status === "PAUSED";
  const go = (n) => { setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <>
      <PageHeader title="SevaKarma Agent" subtitle="Three steps: set your limits, sign the safety pledge, then let the agent match and give. AI explains; deterministic code decides amounts; you stay in control." />
      <Stepper step={step} onSelect={go} done={{ 1: step > 1, 2: pledgeDone, 3: false }} />
      <div id={`step-${step}`} className="scroll-mt-24">
        {step === 1 && (
          <>
            <PreferencesForm onReviewAuthorization={() => go(2)} />
            <div className="mt-6 flex justify-end"><Btn onClick={() => go(2)}>Continue to Safety Pledge <ArrowRight size={16} /></Btn></div>
          </>
        )}
        {step === 2 && <AuthorizationTab onBack={() => go(1)} onNext={() => go(3)} />}
        {step === 3 && (
          <div className="space-y-8">
            <MatchingTab goto={go} />
            <ActivityDisclosure />
          </div>
        )}
      </div>
    </>
  );
}

function Stepper({ step, onSelect, done }) {
  return (
    <nav aria-label="SevaKarma setup steps" className="mb-8">
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((s) => {
          const active = step === s.id; const complete = done[s.id] && !active;
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onSelect(s.id)} aria-current={active ? "step" : undefined}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${active ? "border-forest bg-forest text-white shadow-sm" : "border-border bg-white text-forest hover:bg-ivory"}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${active ? "bg-gold text-forest" : complete ? "bg-emerald-100 text-emerald-700" : "bg-sage text-forest"}`}>
                  {complete ? <Check size={18} /> : s.id}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{s.id}. {s.label}</span>
                  <span className={`block truncate text-xs ${active ? "text-white/70" : "text-[#7C827F]"}`}>{complete ? "Done" : s.hint}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ---------------- Step 2: Safety pledge ---------------- */
function RuleRow({ label, children }) {
  return <div className="flex flex-col gap-0.5 border-b border-border/70 py-2.5 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"><dt className="text-sm text-[#5E6460]">{label}</dt><dd className="text-sm font-semibold text-charcoal sm:text-right">{children}</dd></div>;
}

/** Structured, human-readable view of the saved preferences the pledge is generated from. */
function GivingRulesCard({ status }) {
  const prefs = useQuery({ queryKey: ["donor-prefs"], queryFn: () => get("/donor/preferences") });
  const causes = useQuery({ queryKey: ["donor-causes"], queryFn: () => get("/donor/causes") });
  const ngos = useQuery({ queryKey: ["donor-ngos-all"], queryFn: () => get("/donor/ngos", { limit: 30 }) });
  if (prefs.isLoading || causes.isLoading) return <PageLoader label="Loading your rules…" />;
  if (prefs.isError) return <Notice tone="error">{prefs.error.message}</Notice>;
  const p = prefs.data;
  const names = (ids, list) => (ids ?? []).map((id) => list?.find((x) => x.id === id)?.name).filter(Boolean);
  const pref = names(p.preferredCauseIds, causes.data); const excl = names(p.excludedCauseIds, causes.data); const pn = names(p.preferredNgoIds, ngos.data);
  const chips = (arr, cls) => arr.length ? <span className="flex flex-wrap gap-1.5 sm:justify-end">{arr.map((x) => <span key={x} className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{x}</span>)}</span> : <span className="font-normal text-[#979C99]">None</span>;
  const money = (a) => (a ? inrFromAmount(a) : null);
  return (
    <div className="rounded-2xl border border-border bg-ivory p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-forest"><ShieldCheck size={18} /> Your Giving Rules</h3>
        <StatusBadge value={status} />
      </div>
      <p className="text-xs text-[#5E6460]">The agent may only act inside these limits. Change them in step 1.</p>
      <dl className="mt-3">
        <RuleRow label="Monthly budget">{money(p.monthlyBudget) ?? "No limit set"}</RuleRow>
        <RuleRow label="Max per NGO">{money(p.maxDonationPerNgo) ?? "No separate limit"}</RuleRow>
        <RuleRow label="Min per NGO">{money(p.minDonation) ?? "None"}</RuleRow>
        <RuleRow label="Max NGOs per donation">{p.maxNgosPerAllocation}</RuleRow>
        <RuleRow label="Causes to support">{pref.length ? chips(pref, "bg-sage text-forest") : <span className="font-normal text-[#979C99]">{p.donateAnyCause ? "Any cause" : "None chosen"}</span>}</RuleRow>
        <RuleRow label="Causes never to touch">{chips(excl, "bg-red-50 text-red-700")}</RuleRow>
        <RuleRow label="Anything beyond my causes">{p.donateAnyCause ? "Allowed (except excluded causes)" : "Not allowed"}</RuleRow>
        <RuleRow label="Preferred NGOs">{chips(pn, "bg-gold-soft text-gold-dark")}</RuleRow>
        <RuleRow label="Donor name shown to NGOs">{p.anonymous ? "Anonymous" : "Your name"}</RuleRow>
        <RuleRow label="Always">Verified, active NGOs only · simulated wallet</RuleRow>
      </dl>
    </div>
  );
}

function AuthorizationTab({ onBack, onNext }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["donor-policy"], queryFn: () => get("/donor/policy") });
  const [confirmed, setConfirmed] = useState(false);
  const [showText, setShowText] = useState(false);
  const done = () => { qc.invalidateQueries({ queryKey: ["donor-policy"] }); qc.invalidateQueries({ queryKey: ["donor-dashboard"] }); };
  const act = useMutation({
    mutationFn: ({ path, body }) => send("post", `/donor/policy/${path}`, body ?? {}),
    onSuccess: (r) => { toast.success(r.message); setConfirmed(false); done(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <QueryState query={q}>
      {(d) => {
        const cur = d.current; const pv = d.authorizationPreview; const status = cur?.status ?? "NOT_AUTHORIZED";
        const active = status === "ACTIVE" || status === "PAUSED";
        return (
          <div className="space-y-6">
            <Section title="Current status" actions={<StatusBadge value={status} />}>
              {status === "ACTIVE" && <p className="text-sm text-[#444A47]">The agent may donate within the limits you authorized on {dateTime(cur.authorizedAt)}. This month you have spent {inrFromAmount(d.spentThisMonth)}.</p>}
              {status === "PAUSED" && <p className="text-sm text-[#444A47]">Paused on {dateTime(cur.pausedAt)}. No automatic or scheduled donations will run.</p>}
              {status === "REVOKED" && <p className="text-sm text-[#444A47]">Revoked on {dateTime(cur.revokedAt)}. Authorize again to resume agent donations.</p>}
              {status === "NOT_AUTHORIZED" && <p className="text-sm text-[#444A47]">You have not authorized automatic allocation yet.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {status === "ACTIVE" && <Btn variant="outline" onClick={() => act.mutate({ path: "pause" })} loading={act.isPending}><Pause size={16} /> Pause</Btn>}
                {status === "PAUSED" && <Btn variant="outline" onClick={() => act.mutate({ path: "resume" })} loading={act.isPending}><Play size={16} /> Resume</Btn>}
                {active && <Btn variant="danger" onClick={() => window.confirm("Revoke authorization? All automatic and scheduled donations will stop.") && act.mutate({ path: "revoke" })}><Ban size={16} /> Revoke</Btn>}
              </div>
              {d.outOfSync && status !== "REVOKED" && <Notice tone="warn" className="mt-4">Your preferences, or the authorization terms (for example the new platform-fee and currency disclosure), have changed since you authorized. Please review and sign again. The agent still uses the <b>old</b> authorization until you confirm the updated rules below.</Notice>}
            </Section>

            <Section title={active ? "Update your pledge" : "Sign your safety pledge"} description="Review your rules, then confirm. The full wording below is what gets recorded.">
              {pv.problems.length > 0 && <Notice tone="warn" className="mb-4"><ul className="list-disc pl-4">{pv.problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}
              <GivingRulesCard status={status} />
              <div className="mt-4">
                <button type="button" onClick={() => setShowText((v) => !v)} aria-expanded={showText} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest">
                  <ChevronDown size={16} className={`transition ${showText ? "rotate-180" : ""}`} /> {showText ? "Hide" : "View"} full policy text
                </button>
                {showText && <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-border bg-white p-4 text-sm leading-relaxed text-charcoal" aria-label="Authorization text">{pv.text}</pre>}
              </div>
              <label className="mt-5 flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={!pv.canAuthorize} />I have read my giving rules and the full policy text, and I agree.</label>
              <Btn className="mt-4" disabled={!confirmed || !pv.canAuthorize} loading={act.isPending} onClick={() => act.mutate({ path: "authorize", body: { version: pv.version, text: pv.text } })}>
                <ShieldCheck size={16} /> {active ? "Confirm updated pledge" : "Sign pledge & authorize"}
              </Btn>
            </Section>

            <div className="flex flex-wrap justify-between gap-3">
              <Btn variant="outline" onClick={onBack}><ArrowLeft size={16} /> Back to Preferences</Btn>
              <Btn onClick={onNext} variant={status === "ACTIVE" ? "primary" : "outline"}>Continue to Match &amp; Give <ArrowRight size={16} /></Btn>
            </div>
          </div>
        );
      }}
    </QueryState>
  );
}

/* ---------------- Step 3: Match & give ---------------- */
const MATCH_PAGE = 6; // match cards rendered at a time; the rest load on demand
const SPLIT_COLORS = ["#094C3B", "#F4B942", "#2F7F66", "#D96B43", "#8A5A00", "#5E6460"];
const paise = (a) => Number(a?.paise ?? 0);
const pctOf = (part, total) => (total > 0 ? Math.round((paise(part) / total) * 100) : 0);

export function SplitBar({ pct, color = "#094C3B", label }) {
  return (
    <div role="img" aria-label={label} className="h-2.5 w-full overflow-hidden rounded-full bg-sage"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%`, background: color }} /></div>
  );
}

/** Per-NGO price lines: what the donor pays, the platform fee, and what the NGO receives (in its own currency). */
function PricingBreakdown({ items, total, fee, coverFee }) {
  const rows = items.filter((a) => a.pricing);
  if (rows.length === 0) return null;
  const rate = rows[0].pricing.feeRatePercent;
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[560px] text-sm">
        <caption className="sr-only">Cost breakdown per NGO</caption>
        <thead className="bg-ivory text-left text-xs uppercase tracking-wide text-[#7C827F]">
          <tr><th className="px-3 py-2">NGO</th><th className="px-3 py-2 text-right">Gift</th><th className="px-3 py-2 text-right">Platform fee ({rate}%)</th><th className="px-3 py-2 text-right">You pay</th><th className="px-3 py-2 text-right">NGO receives</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((a) => {
            const p = a.pricing;
            return (
              <tr key={a.ngoId}>
                <td className="px-3 py-2 font-medium text-charcoal">{a.ngoName}</td>
                <td className="px-3 py-2 text-right">{inrFromAmount(p.intended)}</td>
                <td className="px-3 py-2 text-right">{inrFromAmount(p.platformFee)}{BigInt(p.feeTax.paise) > 0n && <span className="block text-xs text-[#7C827F]">+ {inrFromAmount(p.feeTax)} {p.feeTaxLabel || "tax"}</span>}</td>
                <td className="px-3 py-2 text-right font-semibold">{inrFromAmount(p.gross)}</td>
                <td className="px-3 py-2 text-right font-semibold text-forest">{inrFromAmount(p.ngoReceives)}{p.ngoCurrency !== p.gross.currency && <span className="block text-xs font-normal text-[#7C827F]">≈ converted{p.fxRateAsOf ? ` · rate as of ${dateTime(p.fxRateAsOf)}` : ""}</span>}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="bg-ivory text-sm font-semibold"><tr><td className="px-3 py-2" colSpan={3}>Total from your wallet{fee && BigInt(fee.paise) > 0n ? ` (includes ${inrFromAmount(fee)} fee${coverFee ? ", covered by you" : ""})` : ""}</td><td className="px-3 py-2 text-right" colSpan={2}>{inrFromAmount(total)}</td></tr></tfoot>
      </table>
    </div>
  );
}

export function NgoMatchCard({ m, alloc, total, color, dir }) {
  const eligible = m.eligibilityStatus === "ELIGIBLE";
  const info = dir?.get(m.ngoId);
  const pct = alloc ? pctOf(alloc.amount, total) : 0;
  return (
    <article className={`surface-card flex flex-col overflow-hidden p-0 ${eligible ? "" : "opacity-70"}`}>
      {info?.logoUrl
        ? <img src={info.logoUrl} alt={`${m.ngoName} — illustrative photo`} loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} className="h-32 w-full object-cover" />
        : <div className="flex h-32 items-center justify-center bg-sage text-forest/40"><Building2 size={36} /></div>}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-bold text-forest">{m.ngoName}</h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#5E6460]"><MapPin size={12} /> {[info?.city, info?.state, info?.country].filter(Boolean).join(", ") || "—"}</p>
          </div>
          <span className="shrink-0 rounded-full bg-sage px-2.5 py-1 text-xs font-bold text-forest" title="Match score">{m.matchScore}% match</span>
        </div>
        {info?.credentials && (info.credentials.has12A || info.credentials.has80G || info.credentials.darpanId) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {info.credentials.has12A && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-gold-dark">12A</span>}
            {info.credentials.has80G && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-gold-dark">80G</span>}
            {info.credentials.darpanId && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-gold-dark">NGO DARPAN</span>}
          </div>
        )}
        {m.matchedCauses.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{m.matchedCauses.map((c) => <span key={c} className="rounded-full bg-sage px-2 py-0.5 text-xs font-medium text-forest">{c}</span>)}</div>}
        <p className="mt-3 text-sm text-[#444A47]"><span className="font-semibold text-charcoal">Why this match: </span>{m.reason}</p>
        <div className="mt-auto pt-4">
          {!eligible ? (
            <p className="inline-flex items-center gap-1 text-sm font-semibold text-red-700"><XCircle size={15} /> Not eligible: {title(m.eligibilityStatus.replace("INELIGIBLE_", ""))}</p>
          ) : alloc ? (
            <>
              <div className="mb-1.5 flex items-baseline justify-between"><span className="text-lg font-extrabold text-forest">{inrFromAmount(alloc.amount)}</span><span className="text-sm font-semibold text-[#5E6460]">{pct}% of your gift</span></div>
              {alloc.pricing && <p className="mb-1.5 text-xs text-[#5E6460]">NGO receives <b>{inrFromAmount(alloc.pricing.ngoReceives)}</b> after the {alloc.pricing.feeRatePercent}% platform fee</p>}
              <SplitBar pct={pct} color={color} label={`${pct}% of the donation goes to ${m.ngoName}`} />
            </>
          ) : (
            <p className="inline-flex items-center gap-1 text-sm text-emerald-700"><CheckCircle2 size={15} /> Eligible · no share in this allocation</p>
          )}
        </div>
      </div>
    </article>
  );
}

function ImpactReceipt({ receipt, message }) {
  const total = paise(receipt.allocation.total);
  return (
    <section className="surface-card overflow-hidden p-0" aria-label="Impact receipt">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-forest px-5 py-4 text-white">
        <div className="flex items-center gap-2"><Receipt size={20} className="text-gold" /><h2 className="text-lg font-bold">Impact Receipt</h2></div>
        <span className="text-xs text-white/70">{dateTime(receipt.at)}{receipt.ref ? ` · Ref ${receipt.ref}` : ""}</span>
      </div>
      <div className="p-5 sm:p-6">
        <p className="text-sm text-[#5E6460]">{message}</p>
        <p className="mt-1 text-3xl font-extrabold text-forest">{inrFromAmount(receipt.allocation.total)}</p>
        <p className="text-xs text-[#7C827F]">from your simulated wallet to {receipt.allocation.items.length} verified NGO(s)</p>
        <PricingBreakdown items={receipt.allocation.items} total={receipt.allocation.total} fee={receipt.allocation.totalFeeAndTax} coverFee={receipt.coverFee} />
        <ul className="mt-5 space-y-4">
          {receipt.allocation.items.map((a, i) => {
            const pct = pctOf(a.amount, total);
            return (
              <li key={a.ngoId}>
                <div className="mb-1 flex items-baseline justify-between gap-3"><Link to={`/donor/ngos/${a.ngoId}`} className="font-semibold text-charcoal hover:underline">{a.ngoName}</Link><span className="text-sm"><b>{inrFromAmount(a.amount)}</b> <span className="text-[#7C827F]">· {pct}%</span></span></div>
                <SplitBar pct={pct} color={SPLIT_COLORS[i % SPLIT_COLORS.length]} label={`${a.ngoName}: ${pct}%`} />
              </li>
            );
          })}
        </ul>
        {receipt.explanation && <p className="mt-5 rounded-xl bg-ivory p-4 text-sm text-charcoal">{receipt.explanation}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/donor/donations" className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#07372B]">View donation history</Link>
          <Link to="/donor" className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-forest hover:bg-ivory">Watch for NGO updates</Link>
        </div>
        <p className="mt-3 text-xs text-[#7C827F]">NGOs report back through impact reports, labelled by who has verified them. They will appear on your home page and the NGO's profile.</p>
      </div>
    </section>
  );
}

function MatchingTab({ goto }) {
  const qc = useQueryClient();
  const policy = useQuery({ queryKey: ["donor-policy"], queryFn: () => get("/donor/policy") });
  const wallet = useQuery({ queryKey: ["donor-wallet"], queryFn: () => get("/donor/wallet") });
  const ngoDir = useQuery({ queryKey: ["donor-ngos-all"], queryFn: () => get("/donor/ngos", { limit: 30 }) });
  const dir = new Map((ngoDir.data ?? []).map((n) => [n.id, n]));
  const [amount, setAmount] = useState("1000");
  const [intent, setIntent] = useState("");
  const [coverFee, setCoverFee] = useState(false);
  const [result, setResult] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [shown, setShown] = useState(MATCH_PAGE);
  const [showIneligible, setShowIneligible] = useState(false);
  const keyRef = useRef(newKey());

  const preview = useMutation({
    mutationFn: () => send("post", "/donor/agent/preview", { amount, intent, coverFee }),
    onSuccess: (r) => { setResult(r.data); setOutcome(null); setShown(MATCH_PAGE); setShowIneligible(false); keyRef.current = newKey(); },
    onError: (e) => toast.error(e.message),
  });
  const execute = useMutation({
    mutationFn: () => send("post", "/donor/agent/execute", { amount, intent, coverFee, idempotencyKey: keyRef.current }),
    onSuccess: (r) => {
      setOutcome({ ok: true, ...r, receipt: { allocation: result.allocation, explanation: r.data?.explanation ?? result.explanation, coverFee, at: new Date(), ref: String(r.data?.executionId ?? r.data?.id ?? keyRef.current).slice(0, 8).toUpperCase() } });
      setConfirm(false); ["donor-wallet", "donor-dashboard", "donor-policy"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(r.message);
    },
    onError: (e) => { setOutcome({ ok: false, message: e.message }); setConfirm(false); },
  });

  const cur = wallet.data?.currency || "INR";
  const status = policy.data?.current?.status ?? "NOT_AUTHORIZED";
  const canRun = status === "ACTIVE";
  const total = result?.allocation?.total;
  const totalPaise = paise(total);
  const walletOk = wallet.data && result ? BigInt(wallet.data.available.paise) >= BigInt(total?.paise ?? 0) : true;
  const allocBy = new Map((result?.allocation?.items ?? []).map((a) => [a.ngoId, a]));
  const colorOf = (id) => SPLIT_COLORS[[...allocBy.keys()].indexOf(id) % SPLIT_COLORS.length];
  const ranked = result ? [...result.matches].sort((a, b) => (allocBy.has(b.ngoId) - allocBy.has(a.ngoId)) || b.matchScore - a.matchScore) : [];
  // Cards (with photos) only for eligible NGOs, a page at a time. Ineligible ones are a compact, collapsed list with no images.
  const eligibleMatches = ranked.filter((m) => m.eligibilityStatus === "ELIGIBLE");
  const ineligibleMatches = ranked.filter((m) => m.eligibilityStatus !== "ELIGIBLE");

  return (
    <div className="space-y-6">
      {!canRun && !policy.isLoading && (
        <Notice tone="warn">Your pledge is <b>{title(status)}</b>. You can preview what the agent would do, but it can only donate after you sign it. <button className="font-semibold underline" onClick={() => goto(2)}>Go to Safety Pledge</button></Notice>
      )}

      {outcome?.ok && <ImpactReceipt receipt={outcome.receipt} message={outcome.message} />}
      {outcome && !outcome.ok && <Notice tone="error"><b>No money was moved.</b> {outcome.message}</Notice>}

      <Section title="Describe what you want" description="Pick an amount and, if you like, what matters to you. Gemini helps interpret your words; it never chooses amounts or NGOs outside your limits.">
        <form onSubmit={(e) => { e.preventDefault(); preview.mutate(); }} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-[200px_1fr] md:items-start">
            <Field label={`Amount (${currencySymbol(cur)} ${cur})`} htmlFor="amt"><input id="amt" inputMode="decimal" required className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <div>
              <p className="mb-1.5 text-sm font-semibold text-charcoal" id="intent-starters">Quick starts</p>
              <div className="mb-3 flex flex-wrap gap-2" role="group" aria-labelledby="intent-starters">
                {INTENT_STARTERS.map((c) => {
                  const on = intent === INTENT_TEXT[c];
                  return <button key={c} type="button" aria-pressed={on} onClick={() => setIntent(on ? "" : INTENT_TEXT[c])} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${on ? "border-forest bg-forest text-white" : "border-border bg-white text-forest hover:bg-sage"}`}>{c}</button>;
                })}
              </div>
              <Field label="Intent (optional)" htmlFor="intent" hint="Choose a quick start above or write your own, e.g. “help children go to school”"><input id="intent" maxLength={500} className={inputClass} value={intent} onChange={(e) => setIntent(e.target.value)} /></Field>
            </div>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-ivory p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#094C3B]" checked={coverFee} onChange={(e) => { setCoverFee(e.target.checked); setResult(null); }} />
            <span><b className="text-charcoal">Cover the platform fee for the NGO</b><span className="block text-[#5E6460]">SevaSphere keeps a small platform fee (plus any tax on it). By default it comes out of each gift. Tick this to add it on top, so every NGO receives the full amount you chose.</span></span>
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <Btn type="submit" loading={preview.isPending}><Sparkles size={16} /> Find matches</Btn>
            {wallet.data && <p className="flex items-center gap-1.5 text-sm text-[#5E6460]"><Wallet size={15} /> Available: <b>{inrFromAmount(wallet.data.available)}</b> (simulated). <Link to="/donor/wallet" className="underline">Add funds</Link></p>}
          </div>
        </form>
      </Section>

      {preview.isPending && <PageLoader label="Running the SevaKarma workflow…" />}

      {result && (
        <>
          <Section title="Your matches" description={`Candidates come only from verified, active NGOs in the database. Reasons written by ${result.intent?.source === "GEMINI" ? "Gemini" : "the built-in explainer (Gemini unavailable or not configured)"}.`}>
            {result.intent?.notes && <p className="mb-4 rounded-xl bg-ivory px-4 py-3 text-sm text-[#444A47]">Understood intent: “{result.intent.notes}”</p>}
            {totalPaise > 0 && (
              <div className="mb-5">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#7C827F]">How {inrFromAmount(total)} would be split</p>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-sage" role="img" aria-label="Split of the donation across NGOs">
                  {result.allocation.items.map((a) => <div key={a.ngoId} title={`${a.ngoName} ${pctOf(a.amount, totalPaise)}%`} style={{ width: `${(paise(a.amount) / totalPaise) * 100}%`, background: colorOf(a.ngoId) }} />)}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5E6460]">{result.allocation.items.map((a) => <span key={a.ngoId} className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorOf(a.ngoId) }} />{a.ngoName} · {pctOf(a.amount, totalPaise)}%</span>)}</div>
              </div>
            )}
            {ranked.length === 0
              ? <Empty title="No NGOs available" message="No verified NGO fits your current rules. Widen your causes or limits and try again." actions={[{ label: "Edit preferences", onClick: () => goto(1) }, { label: "Browse NGOs", to: "/donor/ngos" }]} />
              : eligibleMatches.length === 0
                ? <Notice tone="warn">None of the {ineligibleMatches.length} candidate NGO(s) is eligible right now. See the reasons below, or <button className="font-semibold underline" onClick={() => goto(1)}>adjust your preferences</button>.</Notice>
                : (
                  <>
                    <p className="mb-3 text-sm text-[#5E6460]">Showing {Math.min(shown, eligibleMatches.length)} of {eligibleMatches.length} eligible NGO(s), best matches first.</p>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{eligibleMatches.slice(0, shown).map((m) => <NgoMatchCard key={m.ngoId} m={m} alloc={allocBy.get(m.ngoId)} total={totalPaise} color={colorOf(m.ngoId)} dir={dir} />)}</div>
                    {eligibleMatches.length > shown && <div className="mt-4 text-center"><Btn variant="outline" onClick={() => setShown((n) => n + MATCH_PAGE)}>Show {Math.min(MATCH_PAGE, eligibleMatches.length - shown)} more <ChevronDown size={16} /></Btn></div>}
                  </>
                )}
            {ineligibleMatches.length > 0 && (
              <div className="mt-5 border-t border-border pt-4">
                <button type="button" onClick={() => setShowIneligible((v) => !v)} aria-expanded={showIneligible} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5E6460] hover:text-forest">
                  <ChevronDown size={16} className={`transition ${showIneligible ? "rotate-180" : ""}`} /> {ineligibleMatches.length} NGO(s) not eligible
                </button>
                {showIneligible && (
                  <ul className="mt-3 max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                    {ineligibleMatches.map((m) => (
                      <li key={m.ngoId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"><span className="font-medium text-charcoal">{m.ngoName}</span><span className="inline-flex items-center gap-1 text-xs text-red-700"><XCircle size={13} /> {title(m.eligibilityStatus.replace("INELIGIBLE_", ""))}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Section>

          <Section title="Safety checks & confirmation" description="Amounts, the fee and currency conversion are calculated by deterministic backend code in whole minor units. Nothing has been spent yet.">
            {result.allocation.items.length === 0 ? (
              <Notice tone="warn">{result.allocation.message}</Notice>
            ) : (
              <>
                <div className="flex justify-between border-b border-border pb-3 text-sm"><span>Total from your wallet</span><b>{inrFromAmount(result.allocation.total)}</b></div>
                <PricingBreakdown items={result.allocation.items} total={result.allocation.total} fee={result.allocation.totalFeeAndTax} coverFee={result.coverFee} />
                {result.allocation.items.some((a) => a.pricing?.fxRate) && <p className="mt-2 text-xs text-[#7C827F]">Some NGOs are paid in another currency. Exchange rates come from a daily feed and the rate used is recorded on the donation.</p>}
              </>
            )}
            {BigInt(result.allocation.unallocated.paise) > 0n && result.allocation.items.length > 0 && <p className="mt-2 text-xs text-[#5E6460]">{inrFromAmount(result.allocation.unallocated)} not allocated: {result.allocation.message}</p>}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {result.checks.map((c) => <div key={c.name} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${c.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{c.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}<span><b>{title(c.name)}:</b> {c.detail}</span></div>)}
            </div>
            {result.explanation && <p className="mt-4 rounded-xl bg-ivory p-4 text-sm text-charcoal">{result.explanation}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-3"><Btn variant="gold" disabled={!canRun || result.allocation.items.length === 0 || !walletOk} onClick={() => { keyRef.current = newKey(); setConfirm(true); }}><Play size={16} /> Let the agent donate</Btn>
              {!walletOk && <span className="text-sm text-red-700">Not enough in your wallet. <Link to="/donor/wallet" className="font-semibold underline">Add funds</Link></span>}
              {!canRun && <span className="text-sm text-[#5E6460]">Sign your pledge first.</span>}</div>
          </Section>
        </>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirm donation">
        <p className="text-sm text-[#444A47]">The agent will donate <b>{total && inrFromAmount(total)}</b>{coverFee ? " (including the platform fee you chose to cover)" : ` (a ${result?.allocation.items[0]?.pricing?.feeRatePercent ?? 10}% platform fee is deducted from each gift before the NGO receives it)`} from your simulated {cur} wallet to {result?.allocation.items.length} verified NGO(s), within your authorized limits. Pressing the button twice will not donate twice.</p>
        <div className="mt-5 flex justify-end gap-2"><Btn variant="outline" onClick={() => setConfirm(false)}>Cancel</Btn><Btn variant="gold" loading={execute.isPending} onClick={() => execute.mutate()}>Confirm &amp; donate</Btn></div>
      </Modal>
    </div>
  );
}

/** Agent run history, tucked under step 3 so it doesn't compete with the guided flow. */
function ActivityDisclosure() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between rounded-2xl border border-border bg-white px-5 py-4 text-left hover:bg-ivory">
        <span className="flex items-center gap-2 text-sm font-bold text-forest"><Activity size={18} /> Agent activity history</span>
        <ChevronDown size={18} className={`text-forest transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="mt-4"><ActivityTab /></div>}
    </section>
  );
}

/* ---------------- Agent activity ---------------- */
export function ExecutionTimeline({ steps }) {
  return (
    <ol className="relative space-y-3 border-l-2 border-sage pl-5">
      {steps.map((s) => (
        <li key={s.id} className="relative">
          <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ${s.status === "COMPLETED" ? "bg-emerald-500" : s.status === "FAILED" ? "bg-red-500" : "bg-amber-400"}`} />
          <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-charcoal">{title(s.node)}</p><StatusBadge value={s.status} />{s.attempt > 1 && <span className="text-xs text-amber-700">attempt {s.attempt}</span>}<span className="text-xs text-[#979C99]">{s.durationMs != null ? `${s.durationMs} ms` : ""} · {dateTime(s.startedAt)}</span></div>
          {s.error && <p className="mt-1 text-sm text-red-700">{s.error}</p>}
          {s.output && Object.keys(s.output).length > 0 && s.node !== "COMPLETED" && (
            <details className="mt-1"><summary className="cursor-pointer text-xs text-[#5E6460]">Details</summary><pre className="mt-1 max-h-48 overflow-auto rounded-lg bg-ivory p-2 text-xs">{JSON.stringify(s.output, null, 2)}</pre></details>
          )}
        </li>
      ))}
    </ol>
  );
}

function ActivityTab() {
  const list = useQuery({ queryKey: ["donor-executions"], queryFn: () => get("/donor/agent/executions"), refetchInterval: 15000 });
  const [sel, setSel] = useState(null);
  const detail = useQuery({ queryKey: ["donor-execution", sel], queryFn: () => get(`/donor/agent/executions/${sel}`), enabled: Boolean(sel) });
  useEffect(() => { if (!sel && list.data?.length) setSel(list.data[0].id); }, [list.data, sel]);
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Section title="Recent runs">
        <QueryState query={list}>{(rows) => rows.length === 0 ? <Empty title="No agent runs yet" message="Run an allocation and it will appear here." actions={[{ label: "Go to Match & Give", onClick: () => document.getElementById("step-3")?.scrollIntoView({ behavior: "smooth" }) }]} /> : (
          <ul className="space-y-2">{rows.map((e) => (
            <li key={e.id}><button onClick={() => setSel(e.id)} className={`w-full rounded-full border p-3 text-left ${sel === e.id ? "border-forest bg-sage/50" : "border-border hover:bg-ivory"}`}>
              <div className="flex items-center justify-between"><StatusBadge value={e.status} /><span className="text-xs text-[#979C99]">{title(e.trigger)}</span></div>
              <p className="mt-1 text-xs text-[#5E6460]">{dateTime(e.startedAt)}</p>{e.error && <p className="mt-1 line-clamp-2 text-xs text-red-700">{e.error}</p>}</button></li>))}</ul>)}</QueryState>
      </Section>
      <Section title="Workflow detail" description="LangGraph nodes executed for this run.">
        {!sel ? <Empty title="Select a run" /> : <QueryState query={detail}>{(d) => (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3"><StatusBadge value={d.status} /><span className="text-sm text-[#5E6460]">Outcome: {title(d.outcome || "—")} · finished {dateTime(d.completedAt)}</span></div>
            {d.error && <Notice tone="error">{d.error}</Notice>}
            {d.allocations.length > 0 && <div><p className="mb-2 text-sm font-semibold">Selected NGOs & amounts</p><ul className="divide-y divide-border rounded-xl border border-border">{d.allocations.map((a) => <li key={a.ngoId} className="flex justify-between gap-4 p-3 text-sm"><div><p className="font-semibold">{a.ngoName}</p><p className="text-xs text-[#5E6460]">{a.reason}</p></div><b>{inrFromAmount(a.amount)}</b></li>)}</ul></div>}
            {d.explanation && <p className="rounded-xl bg-ivory p-4 text-sm">{d.explanation}</p>}
            <ExecutionTimeline steps={d.steps} />
          </div>)}</QueryState>}
      </Section>
    </div>
  );
}
