import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BrainCircuit, FileText, Search, ShieldCheck, Wallet, Check } from "lucide-react";

/**
 * "How SevaSphere works" as a scroll-linked timeline: a line fills as you scroll down the section and each
 * step slides in and lights up when it reaches the reading position. The fill is written to a CSS variable
 * (no re-render per frame); React re-renders only when a step is reached. Reduced motion: everything is shown.
 */

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));

const Chip = ({ children, on }) => (
  <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${on ? "border-forest bg-sage text-forest" : "border-border text-[#5E6460]"}`}>{children}</span>
);

const VisualPurpose = () => (
  <div className="flex flex-wrap gap-1.5"><Chip on>Education</Chip><Chip on>Hunger relief</Chip><Chip>Monthly budget</Chip><Chip>Cap per NGO</Chip></div>
);
const VisualMatch = ({ show }) => (
  <div className="space-y-1.5">
    {[["Cause fit", 92], ["Your preferences", 80], ["Impact reporting", 70]].map(([l, v]) => (
      <div key={l} className="flex items-center gap-2 text-xs text-[#5E6460]">
        <span className="w-28 shrink-0">{l}</span>
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sage"><span className="block h-full rounded-full bg-forest transition-all duration-1000" style={{ width: show ? `${v}%` : "0%" }} /></span>
      </div>
    ))}
  </div>
);
const VisualSplit = ({ show }) => (
  <div>
    <div className="flex h-3 overflow-hidden rounded-full bg-sage">
      {[["50%", "bg-forest"], ["30%", "bg-gold"], ["20%", "bg-terracotta"]].map(([w, c]) => (
        <span key={w} className={`${c} h-full transition-all duration-1000`} style={{ width: show ? w : "0%" }} />
      ))}
    </div>
    <p className="mt-1.5 text-xs text-[#7C827F]">Same inputs always give the same split.</p>
  </div>
);
const VisualAuthorize = ({ show }) => (
  <div className="flex items-center gap-3 text-xs text-[#444A47]">
    <span className={`relative h-5 w-9 rounded-full transition-colors duration-500 ${show ? "bg-forest" : "bg-[#D5DAD7]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all duration-500 ${show ? "left-[18px]" : "left-0.5"}`} /></span>
    {show ? "Authorized within your limits" : "Waiting for your approval"}
  </div>
);
const VisualOutcome = ({ show }) => (
  <ul className="space-y-1 text-xs text-[#444A47]">
    {["Plain-language explanation", "Full audit trail", "NGO impact reports"].map((t, i) => (
      <li key={t} className="flex items-center gap-1.5 transition-all duration-500" style={{ opacity: show ? 1 : 0, transform: show ? "none" : "translateX(-8px)", transitionDelay: `${i * 150}ms` }}><Check size={14} className="text-forest" />{t}</li>
    ))}
  </ul>
);

const STEPS = [
  { n: "01", icon: Search, title: "Set your purpose", text: "Choose the causes you care about, or describe your intent in plain words. Set your limits: monthly budget, per-NGO cap and number of NGOs.", visual: VisualPurpose },
  { n: "02", icon: BrainCircuit, title: "The Agent finds matches", text: "The AI agent reads your request and looks across verified, active NGOs. Each NGO is scored on cause fit, your preferences, impact reporting and capacity.", visual: VisualMatch },
  { n: "03", icon: ShieldCheck, title: "Rules split the funds", text: "A deterministic allocation engine, not the AI, decides who is eligible and how much each NGO receives. You preview the split, fee included, before anything moves.", visual: VisualSplit },
  { n: "04", icon: Wallet, title: "Authorize and donate", text: "Nothing happens without your authorization. The agent validates your limits and wallet, then donates once or on a schedule. Revoke any time.", visual: VisualAuthorize },
  { n: "05", icon: FileText, title: "Understand the outcome", text: "The agent explains what it did in plain language, based only on the committed facts. Every step is recorded, and you can follow the impact reports NGOs publish.", visual: VisualOutcome },
];

export default function HowItWorksScroll() {
  const wrap = useRef(null);
  const list = useRef(null);
  const refs = useRef([]);
  const [reached, setReached] = useState(-1);
  const reachedRef = useRef(-1);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    setReduced(mq.matches);
    const on = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = list.current;
      if (!el) return;
      const mark = window.innerHeight * 0.6; // the "reading line"
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--fill", String(clamp((mark - rect.top) / rect.height)));
      let idx = -1;
      refs.current.forEach((n, i) => { if (n && n.getBoundingClientRect().top < mark) idx = i; });
      if (idx > reachedRef.current) { reachedRef.current = idx; setReached(idx); } // never un-reach while scrolling back
      else if (idx < reachedRef.current && rect.top > window.innerHeight) { reachedRef.current = -1; setReached(-1); } // replay when it leaves view below
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [reduced]);

  const done = (i) => reduced || i <= reached;

  return (
    <section ref={wrap} className="bg-[#E4EFE9] py-20" aria-label="How SevaSphere works">
      <div className="mx-auto max-w-5xl px-6 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-dark">Simple. Transparent. Meaningful.</p>
          <h2 className="mt-2 font-serif text-3xl font-bold text-forest sm:text-4xl">How SevaSphere works.</h2>
          <p className="mt-3 text-[#5E6460]">Tell the SevaSphere Agent what you care about once. It finds the right verified NGOs, splits your donation by clear rules, and only acts inside limits you authorize.</p>
        </div>

        <ol ref={list} className="relative mt-14 space-y-8" style={{ "--fill": reduced ? 1 : 0 }}>
          {/* track + fill */}
          <span className="absolute bottom-4 left-5 top-4 w-0.5 rounded bg-[#C9DDD3] md:left-1/2 md:-translate-x-1/2" aria-hidden="true" />
          <span className="absolute left-5 top-4 w-0.5 origin-top rounded bg-forest md:left-1/2 md:-translate-x-1/2" style={{ height: "calc(100% - 2rem)", transform: "scaleY(var(--fill))" }} aria-hidden="true" />

          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const Visual = s.visual;
            const on = done(i);
            const right = i % 2 === 1;
            return (
              <li key={s.n} ref={(el) => { refs.current[i] = el; }} className="relative pl-14 md:grid md:grid-cols-2 md:gap-16 md:pl-0">
                <span className={`absolute left-0 top-2 z-10 grid h-10 w-10 place-items-center rounded-full border-2 transition-all duration-500 md:left-1/2 md:-translate-x-1/2 ${on ? "scale-100 border-forest bg-forest text-white" : "scale-90 border-[#C9DDD3] bg-white text-forest"}`}><Icon size={18} /></span>
                <div
                  className={`rounded-2xl bg-white p-6 shadow-sm transition-all duration-700 md:col-span-1 ${right ? "md:col-start-2" : "md:col-start-1"}`}
                  style={{ opacity: on ? 1 : 0.35, transform: on ? "none" : `translate(${right ? 28 : -28}px, 20px)` }}
                >
                  <p className="text-3xl font-extrabold text-forest">{s.n}</p>
                  <h3 className="mt-2 text-xl font-bold text-forest">{s.title}</h3>
                  <p className="mt-2 leading-7 text-[#5E6460]">{s.text}</p>
                  <div className="mt-4 rounded-xl bg-ivory p-3"><Visual show={on} /></div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="mt-10 text-center">
          <Link to="/how-it-works" className="inline-flex items-center gap-2 font-semibold text-forest hover:text-gold-dark">See the full workflow <ArrowRight size={16} /></Link>
        </div>
      </div>
    </section>
  );
}
