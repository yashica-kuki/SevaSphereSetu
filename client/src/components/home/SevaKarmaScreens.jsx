import { Check, ShieldCheck, Sparkles, Wallet, Receipt, ArrowRight } from "lucide-react";
import { NgoMatchCard, SplitBar } from "../../pages/donor/DonorSevaKarma.jsx";

/**
 * Static, scaled-down replicas of the real donor SevaKarma Agent pages (same classes, same components where
 * they are presentational) filled with sample data, for the landing-page phone. Logical size is 360px wide;
 * the phone scales it to fit.
 */

export const APP_W = 360;
const amt = (rupees) => ({ paise: String(rupees * 100), rupees, currency: "INR" });

const MATCHES = [
  { ngoId: "d1", ngoName: "Udaan Education Trust", eligibilityStatus: "ELIGIBLE", matchScore: 94, matchedCauses: ["Education"], reason: "Strong fit with your education preference and a verified impact report.", split: 50, img: "/images/education.jpg", city: "Nagpur", state: "Maharashtra", credentials: { has12A: true, has80G: true } },
  { ngoId: "d2", ngoName: "Annapurna Food Bank", eligibilityStatus: "ELIGIBLE", matchScore: 88, matchedCauses: ["Hunger Relief"], reason: "Matches hunger relief and has capacity for new donations.", split: 30, img: "/images/food.jpg", city: "Bhopal", state: "Madhya Pradesh", credentials: { has12A: true, darpanId: "MP/2020/0567890" } },
  { ngoId: "d3", ngoName: "Swasthya Community Foundation", eligibilityStatus: "ELIGIBLE", matchScore: 76, matchedCauses: ["Healthcare"], reason: "Healthcare focus within your per-NGO cap.", split: 20, img: "/images/health.jpg", city: "Pune", state: "Maharashtra", credentials: { has80G: true } },
];
const TOTAL = 500;
const COLORS = ["#094C3B", "#F4B942", "#2F7F66"];
const dir = new Map(MATCHES.map((m) => [m.ngoId, { logoUrl: m.img, city: m.city, state: m.state, country: "India", credentials: m.credentials }]));
const allocOf = (m) => {
  const a = Math.round((TOTAL * m.split) / 100);
  return { amount: amt(a), pricing: { ngoReceives: amt(Math.round(a * 0.9)), feeRatePercent: 10 } };
};

const Chip = ({ children, tone = "off" }) => (
  <span className={`rounded-full border px-3 py-1 text-[13px] font-medium ${tone === "on" ? "border-forest bg-forest text-white" : tone === "sage" ? "border-transparent bg-sage text-forest" : "border-border bg-white text-[#444A47]"}`}>{children}</span>
);
const Input = ({ label, value }) => (
  <div>
    <p className="mb-1 text-sm font-semibold text-charcoal">{label}</p>
    <div className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-charcoal">{value}</div>
  </div>
);
const Card = ({ title, children }) => (
  <section className="surface-card p-4">
    {title && <h3 className="mb-3 text-base font-bold text-forest">{title}</h3>}
    {children}
  </section>
);
const Btn = ({ children, gold }) => (
  <div className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ${gold ? "bg-gold text-forest" : "bg-forest text-white"}`}>{children}</div>
);

function MiniStepper({ step }) {
  const items = [["Preferences", "& Limits"], ["Safety", "Pledge"], ["Match", "& Give"]];
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map(([a, b], i) => {
        const active = step === i + 1; const done = step > i + 1;
        return (
          <div key={a} className={`flex items-center gap-2 rounded-2xl border p-2 ${active ? "border-forest bg-forest text-white" : "border-border bg-white text-forest"}`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? "bg-gold text-forest" : done ? "bg-emerald-100 text-emerald-700" : "bg-sage text-forest"}`}>{done ? <Check size={14} /> : i + 1}</span>
            <span className="min-w-0 text-[11px] font-bold leading-tight">{a}<br />{b}</span>
          </div>
        );
      })}
    </div>
  );
}

const Page = ({ step, children }) => (
  <div className="w-[360px] space-y-4 bg-ivory px-4 pb-24 pt-14 text-left font-sans">
    <div className="flex items-center justify-between">
      <img src="/images/Sevasphere-logo.png" alt="" className="h-7 w-auto" />
      <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-xs font-bold text-white">A</span>
    </div>
    <div><h1 className="font-display text-2xl font-bold tracking-tight text-forest">SevaKarma Agent</h1><p className="mt-1 text-xs text-[#5E6460]">Set your limits, sign the safety pledge, then let the agent match and give.</p></div>
    <MiniStepper step={step} />
    {children}
  </div>
);

/* 1 · Preferences & Limits */
export function PrefsScreen({ on }) {
  return (
    <Page step={1}>
      <Card title="Causes you care about">
        <div className="flex flex-wrap gap-2">
          <Chip tone={on ? "on" : "off"}>Education</Chip><Chip tone={on ? "on" : "off"}>Hunger Relief</Chip><Chip>Healthcare</Chip><Chip>Environment</Chip><Chip>Animal Welfare</Chip>
        </div>
      </Card>
      <Card title="Your limits">
        <div className="space-y-3"><Input label="Monthly budget (₹ INR)" value="5,000" /><Input label="Max per NGO (₹ INR)" value="2,000" /><Input label="Max NGOs per donation" value="3" /></div>
      </Card>
      <Btn>Continue to Safety Pledge <ArrowRight size={16} /></Btn>
    </Page>
  );
}

/* 2 · Safety Pledge */
export function PledgeScreen({ on }) {
  const rows = [["Monthly budget", "₹5,000.00"], ["Max per NGO", "₹2,000.00"], ["Max NGOs per donation", "3"], ["Causes to support", null], ["Causes never to touch", "None"], ["Always", "Verified, active NGOs only"]];
  return (
    <Page step={2}>
      <div className="rounded-2xl border border-border bg-ivory p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-forest"><ShieldCheck size={18} /> Your Giving Rules</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors duration-700 ${on ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"}`}>{on ? "Active" : "Not authorized"}</span>
        </div>
        <p className="text-xs text-[#5E6460]">The agent may only act inside these limits.</p>
        <dl className="mt-2">
          {rows.map(([l, v]) => (
            <div key={l} className="flex items-start justify-between gap-4 border-b border-border/70 py-2 last:border-0">
              <dt className="text-xs text-[#5E6460]">{l}</dt>
              <dd className="text-right text-xs font-semibold text-charcoal">{v ?? <span className="flex flex-wrap justify-end gap-1"><span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-medium text-forest">Education</span><span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-medium text-forest">Hunger Relief</span></span>}</dd>
            </div>
          ))}
        </dl>
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-border bg-white p-3 text-xs text-[#444A47]">
        <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors duration-500 ${on ? "border-forest bg-forest text-white" : "border-border bg-white"}`}>{on && <Check size={11} strokeWidth={3} />}</span>
        I understand the agent can only donate inside these rules, and I can pause or revoke it any time.
      </label>
      <Btn gold><ShieldCheck size={16} /> {on ? "Pledge signed" : "Sign safety pledge"}</Btn>
    </Page>
  );
}

/* 3 · Describe what you want */
export function IntentScreen({ on }) {
  return (
    <Page step={3}>
      <Card title="Describe what you want">
        <div className="space-y-3">
          <Input label="Amount (₹ INR)" value="500" />
          <div>
            <p className="mb-1.5 text-sm font-semibold text-charcoal">Quick starts</p>
            <div className="flex flex-wrap gap-2"><Chip tone={on ? "on" : "off"}>Support education</Chip><Chip>Hunger relief</Chip><Chip>Healthcare for families</Chip><Chip>Split across my causes</Chip></div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-border bg-ivory p-3 text-xs"><span className="mt-0.5 h-4 w-4 shrink-0 rounded border border-border bg-white" /><span><b className="text-charcoal">Cover the platform fee for the NGO</b><span className="block text-[#5E6460]">Tick to add the fee on top so every NGO receives the full amount.</span></span></div>
          <Btn><Sparkles size={16} /> Find matches</Btn>
          <p className="flex items-center gap-1.5 text-xs text-[#5E6460]"><Wallet size={14} /> Available: <b>₹12,000.00</b> (simulated)</p>
        </div>
      </Card>
    </Page>
  );
}

/* 4 · Your matches (real NgoMatchCard + SplitBar) */
export function MatchesScreen() {
  return (
    <Page step={3}>
      <Card title="Your matches">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7C827F]">How ₹500 would be split</p>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-sage">{MATCHES.map((m, i) => <div key={m.ngoId} style={{ width: `${m.split}%`, background: COLORS[i] }} />)}</div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#5E6460]">{MATCHES.map((m, i) => <span key={m.ngoId} className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i] }} />{m.ngoName.split(" ")[0]} {m.split}%</span>)}</div>
      </Card>
      <div className="space-y-4">
        {MATCHES.map((m, i) => <NgoMatchCard key={m.ngoId} m={m} alloc={allocOf(m)} total={TOTAL * 100} color={COLORS[i]} dir={dir} />)}
      </div>
    </Page>
  );
}

/* 5 · Impact receipt */
export function ReceiptScreen() {
  return (
    <Page step={3}>
      <section className="surface-card overflow-hidden p-0">
        <div className="flex items-center justify-between bg-forest px-4 py-3 text-white"><div className="flex items-center gap-2"><Receipt size={18} className="text-gold" /><h2 className="text-base font-bold">Impact Receipt</h2></div><span className="text-[11px] text-white/70">Ref 7F3A92</span></div>
        <div className="p-4">
          <p className="text-xs text-[#5E6460]">Donation complete. Thank you.</p>
          <p className="mt-1 text-3xl font-extrabold text-forest">₹500.00</p>
          <p className="text-[11px] text-[#7C827F]">from your simulated wallet to 3 verified NGO(s)</p>
          <dl className="mt-3 space-y-1.5 rounded-xl border border-border p-3 text-xs">
            <div className="flex justify-between"><dt className="text-[#5E6460]">NGOs receive</dt><dd className="font-semibold text-forest">₹450.00</dd></div>
            <div className="flex justify-between"><dt className="text-[#5E6460]">Platform fee (10%)</dt><dd className="font-semibold">₹50.00</dd></div>
          </dl>
          <ul className="mt-4 space-y-3">
            {MATCHES.map((m, i) => (
              <li key={m.ngoId}>
                <div className="mb-1 flex items-baseline justify-between gap-2"><span className="text-sm font-semibold text-charcoal">{m.ngoName}</span><span className="text-xs"><b>₹{(TOTAL * m.split) / 100}</b> <span className="text-[#7C827F]">{m.split}%</span></span></div>
                <SplitBar pct={m.split} color={COLORS[i]} label={`${m.ngoName}: ${m.split}%`} />
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl bg-ivory p-3 text-xs text-charcoal">The agent split your gift by your rules across 3 verified NGOs. Each will report back with impact updates.</p>
          <div className="mt-4 flex gap-2"><span className="rounded-full bg-forest px-3 py-2 text-xs font-semibold text-white">View donation history</span><span className="rounded-full border border-border bg-white px-3 py-2 text-xs font-semibold text-forest">Watch NGO updates</span></div>
        </div>
      </section>
    </Page>
  );
}

export const SCREEN_LIST = [PrefsScreen, PledgeScreen, IntentScreen, MatchesScreen, ReceiptScreen];
// How far (logical px) each screen's content scrolls while its step is active.
export const SCREEN_SCROLL = [130, 150, 110, 640, 330];
