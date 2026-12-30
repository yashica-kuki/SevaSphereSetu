import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BrainCircuit, ReceiptText, ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react";
import { APP_W, SCREEN_LIST, SCREEN_SCROLL } from "./SevaKarmaScreens.jsx";

/**
 * "How SevaSphere works": a pinned phone that scrolls through the real SevaKarma Agent pages in sync with the
 * page scroll, like a thumb scrolling a real phone.
 *
 * Smoothness notes (why this version is lighter than the last):
 *  - No 3D tilt and no nested scales. Each page is ONE layer with ONE transform (translate + a fixed scale).
 *  - Nothing per-frame goes through inherited CSS variables (that forced style recalculation of the whole stage).
 *    The animation loop writes transforms straight to the few elements that move, via refs.
 *  - The page content scrolls continuously (near-linear) across each step instead of easing to a stop at every
 *    step, so it feels like one long scroll; a spring-like damping adds finger-flick inertia.
 *  - React state changes only when the active step changes.
 * Reduced motion: the five pages are shown side by side, static.
 */

const FOREST = "#094C3B";
const SAGE = "#E4EFE9";

const STEPS = [
  { key: "prefs", icon: SlidersHorizontal, label: "Set your limits", text: "Pick your causes, monthly budget, a cap per NGO and how many NGOs you want to support." },
  { key: "pledge", icon: ShieldCheck, label: "Sign the safety pledge", text: "Review exactly what the agent may do. It can only act inside your rules, and you can revoke it any time." },
  { key: "intent", icon: Sparkles, label: "Describe your gift", text: "Enter an amount and say what you want in plain words, or use a quick start." },
  { key: "match", icon: BrainCircuit, label: "Review the matches", text: "Verified NGOs are scored and your gift is split by clear rules. You preview the split before anything moves." },
  { key: "receipt", icon: ReceiptText, label: "Get your receipt", text: "See what each NGO received, the fee, and a plain-language explanation. NGOs report their impact back." },
];
const N = STEPS.length;
const BACKDROP = ["#E4EFE9", "#FDF1D8", "#E4EFE9", "#FBE6DC", "#FDF1D8"];

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smoothstep = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;

/* Phone geometry (logical px). The whole phone gets one static scale (fit) that only changes on resize. */
const PW = 250, PH = 500, BEZEL = 9;
const SW = PW - BEZEL * 2, SH = PH - BEZEL * 2;
const APP_SCALE = SW / APP_W;

function StatusBar() {
  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 36, background: "linear-gradient(#F7F8F6 60%, rgba(247,248,246,0))", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 18px 0", fontSize: 10, fontWeight: 700, color: "#1D1E1D", zIndex: 20 }}>
      <span>9:41</span>
      <span style={{ position: "absolute", left: "50%", top: 7, width: 68, height: 19, marginLeft: -34, borderRadius: 12, background: "#0b2f26" }} />
      <span>●●● 5G</span>
    </div>
  );
}

function Shell({ children }) {
  return (
    <div style={{ width: PW, height: PH, borderRadius: 40, background: "linear-gradient(145deg,#12423a,#0b2f26 55%,#071f19)", padding: BEZEL, boxShadow: "0 30px 70px rgba(9,76,59,.35), inset 0 0 0 1.5px rgba(255,255,255,.12)", boxSizing: "border-box", position: "relative" }}>
      <span style={{ position: "absolute", left: -3, top: 110, width: 3, height: 44, borderRadius: 2, background: "#0b2f26" }} />
      <span style={{ position: "absolute", right: -3, top: 150, width: 3, height: 70, borderRadius: 2, background: "#0b2f26" }} />
      <div style={{ position: "relative", width: SW, height: SH, borderRadius: 31, background: "#F7F8F6", overflow: "hidden", isolation: "isolate" }}>
        {children}
        <StatusBar />
        <div style={{ position: "absolute", inset: 0, borderRadius: 31, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.08)", background: "linear-gradient(120deg, rgba(255,255,255,.14) 0%, rgba(255,255,255,0) 30%)", pointerEvents: "none", zIndex: 30 }} />
      </div>
    </div>
  );
}

/** Scroll-driven phone. Layers/content/tap are moved imperatively through the refs passed in. */
function LivePhone({ current, activated, layerRefs, contentRefs, tapRef }) {
  return (
    <Shell>
      {SCREEN_LIST.map((S, i) => {
        const on = i < current || (i === current && activated);
        return (
          <div
            key={i}
            ref={(el) => { layerRefs.current[i] = el; }}
            aria-hidden={current !== i}
            style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#F7F8F6", zIndex: i + 1, transform: i === 0 ? "translate3d(0,0,0)" : "translate3d(100%,0,0)", boxShadow: i === 0 ? "none" : "-14px 0 28px rgba(7,31,25,.14)", willChange: "transform", pointerEvents: "none", backfaceVisibility: "hidden" }}
          >
            <div ref={(el) => { contentRefs.current[i] = el; }} style={{ width: APP_W, transformOrigin: "0 0", transform: `translate3d(0,0,0) scale(${APP_SCALE})`, willChange: "transform", backfaceVisibility: "hidden" }}>
              <S on={on} />
            </div>
          </div>
        );
      })}
      <span
        ref={tapRef}
        aria-hidden="true"
        style={{ position: "absolute", left: "50%", bottom: 54, width: 46, height: 46, marginLeft: -23, borderRadius: "50%", zIndex: 25, pointerEvents: "none", border: `2px solid ${FOREST}`, background: "rgba(214,173,96,.35)", opacity: 0, transform: "scale(1.5)" }}
      />
    </Shell>
  );
}

function StaticPhone({ index }) {
  const S = SCREEN_LIST[index];
  return (
    <Shell>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <div style={{ width: APP_W, transformOrigin: "0 0", transform: `scale(${APP_SCALE})` }}><S on /></div>
      </div>
    </Shell>
  );
}

/** Step list with a connector drawn BETWEEN the circles (never behind them). */
function StepRail({ current, segRefs }) {
  return (
    <ol className="max-w-lg">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const active = i === current;
        const lit = i <= current;
        return (
          <li key={s.key} className="flex gap-4">
            <div className="flex w-11 shrink-0 flex-col items-center">
              <span className={`grid h-11 w-11 place-items-center rounded-full border-2 transition-colors duration-500 ${lit ? "border-forest bg-forest text-white" : "border-[#C9DDD3] bg-white text-forest"}`}><Icon size={19} /></span>
              {i < N - 1 && (
                <span className="relative my-1 min-h-[18px] w-0.5 flex-1 overflow-hidden rounded bg-[#C9DDD3]" aria-hidden="true">
                  <span ref={(el) => { segRefs.current[i] = el; }} className="absolute inset-0 origin-top bg-forest" style={{ transform: "scaleY(0)" }} />
                </span>
              )}
            </div>
            <div className={`mb-2 min-w-0 flex-1 rounded-2xl border px-4 py-2.5 transition-all duration-500 ${active ? "border-forest/30 bg-white shadow-md" : "border-transparent"}`} style={{ opacity: active ? 1 : lit ? 0.8 : 0.5 }}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C827F]">Step {i + 1}</p>
              <h3 className="font-display text-lg font-bold leading-snug text-forest">{s.label}</h3>
              <div className="grid transition-all duration-500" style={{ gridTemplateRows: active ? "1fr" : "0fr" }}>
                <p className="overflow-hidden text-sm leading-6 text-[#5E6460]">{s.text}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function HowItWorksVisual() {
  const wrap = useRef(null);
  const phoneBox = useRef(null);
  const layerRefs = useRef([]);
  const contentRefs = useRef([]);
  const segRefs = useRef([]);
  const tapRef = useRef(null);
  const [current, setCurrent] = useState(0);
  const [activated, setActivated] = useState(false);
  const [fit, setFit] = useState(0.9);
  const [navH, setNavH] = useState(96); // height of the site header that overlays the top of the viewport
  const navHRef = useRef(96);
  const currentRef = useRef(0);
  const activatedRef = useRef(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    setReduced(mq.matches);
    const on = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  /* fit is state, updated only on resize, so the phone is rasterised crisply at its final size */
  useEffect(() => {
    const calc = () => {
      const h = Math.round(document.querySelector("header")?.getBoundingClientRect().height || 96);
      navHRef.current = h;
      setNavH((prev) => (prev === h ? prev : h));
      const stageH = window.innerHeight - h; // visible area below the header
      const reserve = window.innerWidth >= 1024 ? 70 : 190;
      const f = clamp(Math.min((stageH - reserve) / PH, (window.innerWidth - 40) / PW), 0.6, 1.2);
      setFit((prev) => (Math.abs(prev - f) < 0.005 ? prev : Math.round(f * 100) / 100));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    let lastTime = performance.now();
    let target = 0;
    let smooth = 0;
    let vel = 0; // spring velocity

    const readTarget = () => {
      const el = wrap.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nh = navHRef.current;
      target = clamp((nh - rect.top) / Math.max(1, rect.height - (window.innerHeight - nh)));
    };

    const apply = (p) => {
      const scaled = p * N;
      const idx = Math.min(N - 1, Math.floor(scaled));
      const t = clamp(scaled - idx);

      // Beat 1 (0 → .78): the page scrolls, near-linear so it reads as one continuous scroll.
      // Beat 2: tap ring (.66 → .84), then the next page is pushed in (.8 → 1).
      const lin = clamp((t - 0.03) / 0.75);
      const scrollT = mix(lin, smoothstep(lin), 0.3);
      const push = idx < N - 1 ? smoothstep(clamp((t - 0.8) / 0.2)) : 0;
      const pos = idx + push;
      const tap = idx < N - 1 ? clamp((t - 0.66) / 0.1) * (1 - clamp((t - 0.82) / 0.08)) : 0;

      for (let i = 0; i < N; i += 1) {
        const layer = layerRefs.current[i];
        const content = contentRefs.current[i];
        if (!layer || !content) continue;
        const d = i - pos;
        const x = d >= 0 ? d * 100 : d * 28; // incoming at full speed, outgoing lags (parallax)
        layer.style.transform = `translate3d(${x.toFixed(3)}%,0,0)`;
        layer.style.visibility = d <= -1.001 || d >= 1.001 ? "hidden" : "visible";
        const sc = i < idx ? 1 : i > idx ? 0 : scrollT;
        content.style.transform = `translate3d(0,${(-sc * SCREEN_SCROLL[i] * APP_SCALE).toFixed(2)}px,0) scale(${APP_SCALE})`;
      }

      if (tapRef.current) {
        tapRef.current.style.opacity = String(tap);
        tapRef.current.style.transform = `scale(${(1.5 - tap * 0.55).toFixed(3)})`;
      }
      segRefs.current.forEach((seg, i) => { if (seg) seg.style.transform = `scaleY(${clamp(scaled - i).toFixed(4)})`; });
      if (phoneBox.current) phoneBox.current.style.transform = `translate3d(0,${((1 - Math.min(1, p * 12)) * 40).toFixed(2)}px,0)`;

      const nowActive = t > 0.12;
      if (idx !== currentRef.current) { currentRef.current = idx; setCurrent(idx); }
      if (nowActive !== activatedRef.current) { activatedRef.current = nowActive; setActivated(nowActive); }
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      // critically-damped spring: follows the scroll with a soft, flick-like settle and no overshoot
      const k = 90, c = 2 * Math.sqrt(k);
      vel += ((target - smooth) * k - vel * c) * dt;
      smooth += vel * dt;
      apply(clamp(smooth));
      if (Math.abs(target - smooth) > 0.0002 || Math.abs(vel) > 0.0008) raf = requestAnimationFrame(tick);
      else { smooth = target; vel = 0; apply(clamp(smooth)); raf = 0; }
    };

    const schedule = () => {
      readTarget();
      if (!raf) { lastTime = performance.now(); raf = requestAnimationFrame(tick); }
    };

    readTarget();
    smooth = target;
    apply(clamp(smooth));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const heading = (
    <div className="relative z-10 text-center lg:text-left">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold-dark">How SevaSphere works</p>
      <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-forest sm:text-4xl">Give in five easy moments.</h2>
    </div>
  );

  if (reduced) {
    return (
      <section className="relative overflow-hidden bg-ivory py-20" aria-label="How SevaSphere works">
        <div className="relative z-10 mx-auto max-w-6xl px-6">
          <div className="text-center">{heading}</div>
          <div className="mt-10 flex flex-wrap justify-center gap-10">
            {STEPS.map((s, i) => (
              <figure key={s.key} className="text-center">
                <div style={{ width: PW * 0.8, height: PH * 0.8 }}><div style={{ transform: "scale(.8)", transformOrigin: "top left" }}><StaticPhone index={i} /></div></div>
                <figcaption className="mt-2 font-semibold text-forest">{i + 1}. {s.label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={wrap} className="relative bg-ivory" style={{ height: "650vh" }} aria-label="How SevaSphere works">
      <div className="sticky flex flex-col items-center justify-center overflow-hidden px-4" style={{ top: navH, height: `calc(100vh - ${navH}px)` }}>
        <span aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-[380px] w-[380px] transition-colors duration-1000" style={{ borderRadius: "46% 54% 60% 40%", background: BACKDROP[current] }} />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-24 h-[460px] w-[460px] transition-colors duration-1000" style={{ borderRadius: "58% 42% 38% 62%", background: BACKDROP[(current + 1) % N] }} />

        <div className="relative z-10 grid w-full max-w-6xl items-center gap-4 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div className="space-y-6">
            {heading}
            <div className="hidden lg:block"><StepRail current={current} segRefs={segRefs} /></div>
            <Link to="/how-it-works" className="hidden items-center gap-2 text-sm font-semibold text-forest hover:text-gold-dark lg:inline-flex">See the full workflow <ArrowRight size={15} /></Link>
          </div>

          <div className="mx-auto" style={{ width: PW * fit + 40, height: PH * fit + 30 }}>
            <div ref={phoneBox} style={{ width: PW * fit, height: PH * fit, margin: "10px 20px", willChange: "transform" }}>
              <div style={{ width: PW, height: PH, transformOrigin: "0 0", transform: `scale(${fit})` }}>
                <LivePhone current={current} activated={activated} layerRefs={layerRefs} contentRefs={contentRefs} tapRef={tapRef} />
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-2 text-center lg:hidden">
          <p className="font-display text-lg font-bold text-forest">{current + 1}. {STEPS[current].label}</p>
          <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
            {STEPS.map((s, i) => <span key={s.key} className={`h-1.5 rounded-full transition-all duration-500 ${i === current ? "w-6 bg-forest" : "w-1.5 bg-[#C9DDD3]"}`} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
