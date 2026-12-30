import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ShieldCheck, SlidersHorizontal, Sparkles, Heart } from "lucide-react";

/**
 * Scroll-driven product demo: the section is tall, an inner stage is pinned (position: sticky) and the
 * scroll position drives a device that grows into view while its screen walks through three steps.
 * Progress is written to CSS variables on the stage (no React re-render per frame); React only re-renders
 * when the active step changes. With reduced motion the three steps are shown as a plain static list.
 */

const STEPS = [
  { icon: SlidersHorizontal, title: "You set the rules", text: "Choose an amount, the causes you care about and your own caps. Nothing moves until you authorize." },
  { icon: Sparkles, title: "The agent matches NGOs", text: "Deterministic rules score verified NGOs and split your gift. No black box, and every split can be explained." },
  { icon: CheckCircle2, title: "You get a receipt", text: "See what each NGO received, the platform fee and the impact reports they publish later." },
];

const FALLBACK = ["Udaan Education Trust", "Annapurna Food Bank", "Swasthya Community Foundation"];
const WEIGHTS = [50, 30, 20];
const GIFT = 500; // illustrative
const RATE_PCT = 10; // illustrative platform fee

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const inr = (n) => `₹${n.toLocaleString("en-IN")}`;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    setReduced(mq.matches);
    const on = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

/* ---- the three "screens" shown inside the device ---- */

function RulesScreen() {
  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C827F]">1 · Your giving rules</p>
      <div className="rounded-xl bg-ivory p-3">
        <p className="text-xs text-[#5E6460]">Amount</p>
        <p className="font-serif text-2xl font-bold text-forest">{inr(GIFT)}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {["Education", "Hunger relief", "Healthcare"].map((c, i) => (
          <span key={c} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${i < 2 ? "border-forest bg-sage text-forest" : "border-border text-[#5E6460]"}`}>{c}</span>
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-border p-3 text-xs text-[#444A47]">
        <ShieldCheck size={16} className="shrink-0 text-forest" /> Cap per NGO · Verified NGOs only · You authorize
      </div>
    </div>
  );
}

function MatchScreen({ names, fill }) {
  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C827F]">2 · Matched and split</p>
      {names.map((n, i) => {
        const share = Math.round((GIFT * WEIGHTS[i]) / 100);
        return (
          <div key={n} className="rounded-xl border border-border p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-sm font-semibold text-forest">{n}</p>
              <p className="text-sm font-bold text-charcoal">{inr(share)}</p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sage">
              <div className="h-full rounded-full bg-forest" style={{ width: `${WEIGHTS[i] * fill}%`, transition: "width .15s linear" }} />
            </div>
            <p className="mt-1 text-[11px] text-[#7C827F]">{WEIGHTS[i]}% share</p>
          </div>
        );
      })}
    </div>
  );
}

function ReceiptScreen({ names }) {
  const fee = Math.round((GIFT * RATE_PCT) / 100);
  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C827F]">3 · Impact receipt</p>
      <div className="rounded-xl bg-forest p-4 text-white">
        <Heart size={18} className="mb-1 text-gold" />
        <p className="font-serif text-2xl font-bold">{inr(GIFT)} shared</p>
        <p className="text-xs text-white/75">across {names.length} verified NGOs</p>
      </div>
      <dl className="space-y-1.5 rounded-xl border border-border p-3 text-xs">
        <div className="flex justify-between"><dt className="text-[#5E6460]">NGOs receive</dt><dd className="font-semibold text-forest">{inr(GIFT - fee)}</dd></div>
        <div className="flex justify-between"><dt className="text-[#5E6460]">Platform fee ({RATE_PCT}%)</dt><dd className="font-semibold">{inr(fee)}</dd></div>
        <div className="flex justify-between border-t border-border pt-1.5"><dt className="text-[#5E6460]">Total from your wallet</dt><dd className="font-semibold">{inr(GIFT)}</dd></div>
      </dl>
      <p className="text-[11px] text-[#7C827F]">Tick “cover the fee” to add it on top so NGOs get the full amount.</p>
    </div>
  );
}

const screenFor = (i, names, fill) => (i === 0 ? <RulesScreen /> : i === 1 ? <MatchScreen names={names} fill={fill} /> : <ReceiptScreen names={names} />);

function StepList({ active }) {
  return (
    <ol className="space-y-3">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const on = i === active;
        return (
          <li key={s.title} className={`flex gap-4 rounded-2xl border p-4 transition-all duration-500 ${on ? "border-forest bg-white shadow-md" : "border-transparent opacity-50"}`}>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors duration-500 ${on ? "bg-forest text-white" : "bg-sage text-forest"}`}><Icon size={20} /></span>
            <div>
              <h3 className="font-serif text-lg font-bold text-forest">{i + 1}. {s.title}</h3>
              <p className="mt-1 text-sm leading-6 text-[#5E6460]">{s.text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function ScrollDemo({ ngos = [] }) {
  const reduced = usePrefersReducedMotion();
  const names = [0, 1, 2].map((i) => ngos[i]?.organizationName || FALLBACK[i]);
  const wrap = useRef(null);
  const stage = useRef(null);
  const [active, setActive] = useState(0);
  const [fill, setFill] = useState(0);
  const activeRef = useRef(0);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = wrap.current;
      const st = stage.current;
      if (!el || !st) return;
      const rect = el.getBoundingClientRect();
      const span = Math.max(1, rect.height - window.innerHeight);
      const p = clamp(-rect.top / span);
      // Device grows in over the first 20% of the scroll, then stays full size.
      const grow = ease(clamp(p / 0.2));
      st.style.setProperty("--scale", String(0.72 + 0.28 * grow));
      st.style.setProperty("--lift", `${(1 - grow) * 40}px`);
      st.style.setProperty("--glow", String(0.25 + 0.75 * grow));
      const next = p < 0.38 ? 0 : p < 0.7 ? 1 : 2;
      if (next !== activeRef.current) { activeRef.current = next; setActive(next); }
      setFill((prev) => { const f = Math.round(ease(clamp((p - 0.38) / 0.22)) * 20) / 20; return f === prev ? prev : f; });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [reduced]);

  const header = (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold-dark">See it in action</p>
      <h2 className="mt-2 font-serif text-3xl font-bold text-forest sm:text-4xl">From a few taps to a verified receipt.</h2>
      <p className="mt-3 text-[#5E6460]">Scroll to watch a ₹500 gift go from your rules to real NGOs. Illustrative demo, no money moves.</p>
    </div>
  );

  if (reduced) {
    return (
      <section className="bg-[#E4EFE9] py-20" aria-label="How SevaKarma works">
        <div className="mx-auto max-w-5xl px-6">
          {header}
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="mb-3 font-serif text-lg font-bold text-forest">{i + 1}. {s.title}</h3>
                {screenFor(i, names, 1)}
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={wrap} className="relative bg-[#E4EFE9]" style={{ height: "300vh" }} aria-label="How SevaKarma works">
      <div ref={stage} className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden px-6 py-8 lg:px-10" style={{ "--scale": 0.72, "--lift": "40px", "--glow": 0.25 }}>
        <div className="hidden sm:block">{header}</div>
        <div className="mx-auto mt-6 grid w-full max-w-6xl items-center gap-8 lg:mt-10 lg:grid-cols-2">
          <div className="hidden lg:block"><StepList active={active} /></div>

          {/* the device */}
          <div className="relative mx-auto w-full max-w-[340px]" style={{ transform: "translateY(var(--lift)) scale(var(--scale))", transformOrigin: "center", willChange: "transform" }}>
            <div className="absolute -inset-8 rounded-[3rem] bg-gold/30 blur-3xl" style={{ opacity: "var(--glow)" }} aria-hidden="true" />
            <div className="relative rounded-[2.2rem] border-[10px] border-[#0b2f26] bg-white shadow-2xl">
              <div className="mx-auto -mt-px h-5 w-24 rounded-b-2xl bg-[#0b2f26]" aria-hidden="true" />
              <div className="relative min-h-[360px] p-4 sm:min-h-[400px]">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="absolute inset-4 transition-all duration-500" style={{ opacity: active === i ? 1 : 0, transform: `translateY(${active === i ? 0 : active > i ? -16 : 16}px)`, pointerEvents: active === i ? "auto" : "none" }} aria-hidden={active !== i}>
                    {screenFor(i, names, fill)}
                  </div>
                ))}
              </div>
              <div className="flex justify-center gap-1.5 pb-3" aria-hidden="true">
                {[0, 1, 2].map((i) => <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${active === i ? "w-6 bg-forest" : "w-1.5 bg-[#D5DAD7]"}`} />)}
              </div>
            </div>
          </div>
        </div>

        {/* small screens: caption under the device */}
        <div className="mx-auto mt-5 max-w-md text-center lg:hidden">
          <h3 className="font-serif text-xl font-bold text-forest">{active + 1}. {STEPS[active].title}</h3>
          <p className="mt-1 text-sm text-[#5E6460]">{STEPS[active].text}</p>
        </div>

        <div className="mx-auto mt-5 hidden justify-center lg:flex">
          <Link to="/signup" className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#073b2e]">Try it with your own rules <ArrowRight size={16} /></Link>
        </div>
      </div>
    </section>
  );
}
