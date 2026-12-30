import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowLeft, Building2, Globe, HandHeart, MapPin, ShieldCheck, User, X } from "lucide-react";
import { getCommunityMap } from "../../services/publicService.js";
import { COUNTRY_POINT, MAP_H, MAP_W, countryName, decodeTopo, flagEmoji, pointInRing, project, ringPath } from "./countryGeo.js";
import { ngoLatLng } from "./ngoGeo.js";

/**
 * "Where our community is": an animated world map. Dots mark countries with verified NGOs (forest) and donors
 * (terracotta). Click a dot (or a country chip) and the map zooms in and a panel lists the actual NGOs there and the
 * donors as an anonymous crowd: donors are only ever counted, never named, and a city is shown only when 3+ donors share it.
 *
 * Land shapes come from a world TopoJSON file. Put it at public/world-110m.json (see README note) or the component
 * falls back to the public CDN copy; if neither loads, the map still works on a plain grid.
 */

const FOREST = "#094C3B", TERRA = "#D96B43", SAGE = "#E4EFE9", GOLD = "#F4B942";
const TOPO_SOURCES = ["/world-110m.json", "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json", "https://unpkg.com/world-atlas@2.0.2/countries-110m.json"];
const ZOOM = 2.8;
const MAX_ZOOM = 6;
const PIN_PATH = "M0 0C-4.5-6.5-6-8.5-6-12a6 6 0 1 1 12 0c0 3.5-1.5 5.5-6 12z";
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function useWorld() {
  const [world, setWorld] = useState(null);
  useEffect(() => {
    let dead = false;
    (async () => {
      for (const url of TOPO_SOURCES) {
        try {
          const r = await fetch(url); if (!r.ok) continue;
          const topo = await r.json(); const features = decodeTopo(topo, topo.objects.countries ? "countries" : Object.keys(topo.objects)[0]);
          if (!dead) { setWorld(features); return; }
        } catch { /* try the next source */ }
      }
    })();
    return () => { dead = true; };
  }, []);
  return world;
}

const radius = (n) => 5 + Math.min(13, Math.sqrt(Math.max(0, n)) * 1.4);

export default function CommunityMap() {
  const { data } = useQuery({ queryKey: ["community-map"], queryFn: getCommunityMap, staleTime: 5 * 60 * 1000 });
  const world = useWorld();
  const [sel, setSel] = useState(null);
  const [tab, setTab] = useState("ngos");
  const [hover, setHover] = useState(null);
  const [selNgo, setSelNgo] = useState(null); // id of the NGO whose pin / detail is open
  const [hoverNgo, setHoverNgo] = useState(null);
  const wrap = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => { // start the entrance when the section scrolls into view
    const el = wrap.current; if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el); return () => io.disconnect();
  }, []);

  const countries = useMemo(() => (data?.countries || []).filter((c) => c.ngoCount + c.donorCount > 0), [data]);
  const byCode = useMemo(() => new Map(countries.map((c) => [c.code, c])), [countries]);
  const totals = data?.totals || { ngos: 0, donors: 0, countries: 0 };

  const land = useMemo(() => (world || []).map((f) => ({ name: f.name, d: f.polygons.map((p) => p.map(ringPath).join("")).join(""), polygons: f.polygons })), [world]);
  // Which land shape holds each data country's marker point, so those countries can be tinted.
  const tinted = useMemo(() => {
    const set = new Set();
    land.forEach((f, i) => { for (const c of countries) { const pt = COUNTRY_POINT[c.code]; if (!pt) continue; if (f.polygons.some((poly) => pointInRing(pt[1], pt[0], poly[0]))) set.add(i); } });
    return set;
  }, [land, countries]);

  const markers = useMemo(() => countries.filter((c) => COUNTRY_POINT[c.code]).map((c) => ({ ...c, xy: project(...COUNTRY_POINT[c.code]) })), [countries]);
  // Gentle "giving flows": arcs from donor countries to the country with the most NGOs.
  const arcs = useMemo(() => {
    const hub = [...markers].sort((a, b) => b.ngoCount - a.ngoCount)[0];
    if (!hub || hub.ngoCount === 0) return [];
    return markers.filter((m) => m.code !== hub.code && m.donorCount > 0).slice(0, 10).map((m) => {
      const [x1, y1] = m.xy, [x2, y2] = hub.xy; const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - Math.hypot(x2 - x1, y2 - y1) * 0.22;
      return { code: m.code, d: `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}` };
    });
  }, [markers]);

  const active = sel ? byCode.get(sel) : null;
  const am = sel ? markers.find((m) => m.code === sel) : null;

  // One pin per NGO in the selected country, placed by its own coordinates, city, or state (see ngoGeo.js).
  const pins = useMemo(() => (active ? (active.ngos || []).map((n) => { const ll = ngoLatLng(n, active.code); return { n, xy: project(ll[0], ll[1]) }; }) : []), [active]);
  const selPin = selNgo ? pins.find((p) => p.n.id === selNgo) : null;

  // Camera: fit all pins of the country; when an NGO is selected, fly to it.
  let s = 1, cx = MAP_W / 2, cy = MAP_H / 2;
  const zoomed = Boolean(sel && (am || pins.length));
  if (zoomed) {
    if (pins.length >= 2) {
      const xs = pins.map((p) => p.xy[0]), ys = pins.map((p) => p.xy[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      s = clamp(0.55 * Math.min(MAP_W / Math.max(maxX - minX, 1), MAP_H / Math.max(maxY - minY, 1)), ZOOM, MAX_ZOOM);
      cx = (minX + maxX) / 2; cy = (minY + maxY) / 2;
    } else if (pins.length === 1) { s = 4; [cx, cy] = pins[0].xy; } else { s = ZOOM; [cx, cy] = am.xy; }
    if (selPin) { s = Math.max(s, 5); [cx, cy] = selPin.xy; }
  }
  const tx = zoomed ? clamp(MAP_W / 2 - s * cx, MAP_W - MAP_W * s, 0) : 0;
  const ty = zoomed ? clamp(MAP_H / 2 - s * cy, MAP_H - MAP_H * s, 0) : 0;

  // Pins that would overlap at this zoom are fanned out in a small ring so each stays clickable.
  const placed = useMemo(() => {
    const clusters = [];
    for (const p of pins) {
      const c = clusters.find((k) => Math.hypot(k.x - p.xy[0], k.y - p.xy[1]) < 12 / s);
      if (c) c.items.push(p); else clusters.push({ x: p.xy[0], y: p.xy[1], items: [p] });
    }
    return clusters.flatMap((c) => c.items.map((p, i) => {
      if (c.items.length === 1) return { ...p, x: c.x, y: c.y };
      const a = (i / c.items.length) * Math.PI * 2 - Math.PI / 2, r = (9 + c.items.length * 1.6) / s;
      return { ...p, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
    }));
  }, [pins, s]);
  const ordered = [...placed].sort((a, b) => (a.n.id === selNgo) - (b.n.id === selNgo) || (a.n.id === hoverNgo) - (b.n.id === hoverNgo) || a.y - b.y);
  const selNgoData = selPin?.n || null;

  const clear = () => { setSel(null); setSelNgo(null); };
  const backdrop = () => { if (selNgo) setSelNgo(null); else clear(); };
  const choose = (code) => { setSel(code); setSelNgo(null); setTab(byCode.get(code)?.ngoCount ? "ngos" : "donors"); };
  const top = countries.slice(0, 8);

  return (
    <section ref={wrap} className="bg-white py-20" aria-label="Where our community is">
      <style>{`@keyframes cm-drop{0%{opacity:0;transform:translateY(-18px)}70%{opacity:1;transform:translateY(2px)}100%{opacity:1;transform:none}}.cm-drop{animation:cm-drop .55s cubic-bezier(.3,1.4,.5,1) both}`}</style>
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-gold-dark">Our global community</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-forest sm:text-4xl">Giving without borders.</h2>
        <p className="mt-3 max-w-2xl text-charcoal/70">Tap a glowing point to zoom in: every verified NGO there appears as a pin. Tap a pin to see its details. Donors always stay anonymous.</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* MAP */}
          <div className="relative overflow-hidden lg:col-span-2 rounded-2xl border border-border bg-ivory shadow-soft">
            <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="block h-auto w-full" role="img" aria-label="World map of NGOs and donors" onClick={(e) => { if (e.target === e.currentTarget) backdrop(); }}>
              <defs>
                <pattern id="cm-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#E4E6E3" strokeWidth=".6" /></pattern>
              </defs>
              <rect width={MAP_W} height={MAP_H} fill="url(#cm-grid)" onClick={backdrop} />
              <g style={{ transform: `translate(${tx}px, ${ty}px) scale(${s})`, transformOrigin: "0 0", transition: "transform .9s cubic-bezier(.2,.7,.2,1)" }}>
                {land.map((f, i) => <path key={i} d={f.d} fill={tinted.has(i) ? "#CFE3D9" : SAGE} stroke="#fff" strokeWidth={0.6 / s} onClick={backdrop} />)}
                {arcs.map((a, i) => <path key={a.code} d={a.d} fill="none" stroke={TERRA} strokeWidth={1.4 / s} strokeLinecap="round" strokeDasharray={`${4 / s} ${7 / s}`} className="cm-flow" style={{ opacity: shown ? (sel && sel !== a.code ? 0.15 : 0.7) : 0, transition: `opacity .8s ${0.6 + i * 0.08}s` }} />)}
                {markers.map((m, i) => {
                  const both = m.ngoCount > 0 && m.donorCount > 0; const on = sel === m.code; const dim = sel && !on;
                  const rN = radius(m.ngoCount) / s, rD = radius(m.donorCount) / s * 0.85; const off = both ? (rN + rD) * 0.45 : 0;
                  return (
                    <g key={m.code} tabIndex={0} role="button" aria-label={`${countryName(m.code)}: ${m.ngoCount} NGOs, ${m.donorCount} donors`} style={{ cursor: "pointer", pointerEvents: on && pins.length ? "none" : undefined, opacity: shown ? (on && pins.length ? 0.12 : dim ? 0.35 : 1) : 0, transform: shown ? "scale(1)" : "scale(.2)", transformOrigin: `${m.xy[0]}px ${m.xy[1]}px`, transition: `opacity .5s ${0.15 * i}s, transform .6s cubic-bezier(.3,1.5,.5,1) ${0.15 * i}s` }}
                      onClick={(e) => { e.stopPropagation(); choose(m.code); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(m.code); } }} onMouseEnter={() => setHover(m.code)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(m.code)} onBlur={() => setHover(null)}>
                      {m.ngoCount > 0 && <circle cx={m.xy[0] - off} cy={m.xy[1]} r={rN} fill={FOREST} className="cm-pulse" style={{ transformBox: "fill-box", transformOrigin: "center", animationDelay: `${i * 0.3}s` }} opacity=".25" />}
                      {m.donorCount > 0 && <circle cx={m.xy[0] + off} cy={m.xy[1]} r={rD} fill={TERRA} className="cm-pulse" style={{ transformBox: "fill-box", transformOrigin: "center", animationDelay: `${i * 0.3 + 0.9}s` }} opacity=".25" />}
                      {m.ngoCount > 0 && <circle cx={m.xy[0] - off} cy={m.xy[1]} r={rN * 0.62} fill={FOREST} stroke="#fff" strokeWidth={1.6 / s} />}
                      {m.donorCount > 0 && <circle cx={m.xy[0] + off} cy={m.xy[1]} r={rD * 0.62} fill={TERRA} stroke="#fff" strokeWidth={1.6 / s} />}
                      {(on || hover === m.code) && <circle cx={m.xy[0]} cy={m.xy[1]} r={(Math.max(rN, rD) + 5 / s) + off} fill="none" stroke={GOLD} strokeWidth={2 / s} />}
                    </g>
                  );
                })}
                {/* NGO pins for the selected country */}
                {ordered.map((p, i) => {
                  const on = selNgo === p.n.id, hv = hoverNgo === p.n.id;
                  const k = (on ? 1.35 : hv ? 1.15 : 1) / s;
                  const pick = (e) => { e.stopPropagation(); setSelNgo(p.n.id); setTab("ngos"); };
                  return (
                    <g key={p.n.id} transform={`translate(${p.x} ${p.y}) scale(${k})`} role="button" tabIndex={0} aria-label={`${p.n.name}${p.n.city ? `, ${p.n.city}` : ""}`} style={{ cursor: "pointer", outline: "none" }}
                      onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(e); } }}
                      onMouseEnter={() => setHoverNgo(p.n.id)} onMouseLeave={() => setHoverNgo(null)} onFocus={() => setHoverNgo(p.n.id)} onBlur={() => setHoverNgo(null)}>
                      <g className="cm-drop" style={{ animationDelay: `${0.45 + i * 0.07}s` }}>
                        {on && <circle cy="-12" r="8" fill="none" stroke={GOLD} strokeWidth="2"><animate attributeName="r" values="8;22" dur="1.4s" repeatCount="indefinite" /><animate attributeName="opacity" values=".7;0" dur="1.4s" repeatCount="indefinite" /></circle>}
                        <ellipse cx="0" cy="0" rx="4.5" ry="1.7" fill="rgba(0,0,0,.25)" />
                        <path d={PIN_PATH} fill={on ? GOLD : FOREST} stroke="#fff" strokeWidth="1.6" />
                        <circle cy="-12" r="2.6" fill={on ? FOREST : "#fff"} />
                        {(on || hv) && <text y="-25" textAnchor="middle" fontSize="11" fontWeight="700" fill={FOREST} stroke="#fff" strokeWidth="3.5" paintOrder="stroke" style={{ pointerEvents: "none" }}>{p.n.name}</text>}
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
            {!world && <p className="pointer-events-none absolute bottom-3 left-4 text-xs text-charcoal/50">Loading map…</p>}
            <div className="absolute left-4 top-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-forest shadow-soft"><span className="h-2.5 w-2.5 rounded-full" style={{ background: FOREST }} /> NGOs · {totals.ngos}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-forest shadow-soft"><span className="h-2.5 w-2.5 rounded-full" style={{ background: TERRA }} /> Donors · {totals.donors}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-forest shadow-soft"><Globe size={13} /> {totals.countries} countries</span>
            </div>
            {sel && <button type="button" onClick={clear} className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-forest shadow-soft hover:bg-sage"><X size={13} /> Reset map</button>}
            {hover && !sel && byCode.get(hover) && (
              <div className="pointer-events-none absolute bottom-4 left-4 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-white shadow-soft">{flagEmoji(hover)} {countryName(hover)} · {byCode.get(hover).ngoCount} NGOs · {byCode.get(hover).donorCount} donors</div>
            )}
          </div>

          {/* PANEL */}
          <aside className="surface-card flex min-h-[22rem] flex-col rounded-2xl border border-border bg-white p-5 shadow-soft" aria-live="polite">
            {!active ? (
              <>
                <p className="text-sm font-semibold uppercase tracking-wide text-gold-dark">Explore</p>
                <h3 className="mt-1 font-display text-xl font-bold text-forest">Pick a country</h3>
                <p className="mt-1 text-sm text-charcoal/70">Select a point on the map or a country below.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {top.map((c) => (
                    <button key={c.code} type="button" onClick={() => choose(c.code)} className="inline-flex items-center gap-2 rounded-full border border-border bg-ivory px-3 py-1.5 text-sm font-semibold text-forest transition hover:border-forest hover:bg-sage">
                      <span aria-hidden="true">{flagEmoji(c.code)}</span>{countryName(c.code)}<span className="text-xs text-charcoal/60">{c.ngoCount + c.donorCount}</span>
                    </button>
                  ))}
                  {top.length === 0 && <p className="text-sm text-charcoal/60">No community data yet.</p>}
                </div>
                <p className="mt-auto flex items-start gap-2 pt-6 text-xs text-charcoal/60"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-forest" /> Donors are never named. We only show how many give from each place.</p>
              </>
            ) : (
              <div key={active.code} className="flex flex-1 flex-col" style={{ animation: "cm-panel .45s ease both" }}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-3xl" aria-hidden="true">{flagEmoji(active.code)}</p>
                    <h3 className="font-display text-xl font-bold text-forest">{countryName(active.code)}</h3>
                  </div>
                  <button type="button" onClick={clear} aria-label="Close" className="rounded-full p-1.5 text-charcoal/60 hover:bg-sage"><X size={16} /></button>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-ivory p-1 text-sm font-semibold" role="tablist">
                  {[["ngos", `NGOs · ${active.ngoCount}`, Building2], ["donors", `Donors · ${active.donorCount}`, HandHeart]].map(([k, label, Icon]) => (
                    <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 transition ${tab === k ? "bg-forest text-white shadow-soft" : "text-forest hover:bg-sage"}`}><Icon size={15} />{label}</button>
                  ))}
                </div>

                {tab === "ngos" ? (
                  selNgoData ? (
                    <div className="mt-4" style={{ animation: "cm-panel .4s ease both" }}>
                      <button type="button" onClick={() => setSelNgo(null)} className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:text-gold-dark"><ArrowLeft size={13} /> All NGOs in {countryName(active.code)}</button>
                      {selNgoData.logoUrl && <img src={selNgoData.logoUrl} alt="" className="mb-3 h-14 w-14 rounded-xl border border-border object-cover" />}
                      <h4 className="font-display text-lg font-bold leading-snug text-forest">{selNgoData.name}</h4>
                      <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-sage px-2.5 py-1 text-[11px] font-semibold text-forest"><ShieldCheck size={12} /> Verified NGO</p>
                      {(selNgoData.city || selNgoData.state) && <p className="mt-3 flex items-center gap-1.5 text-sm text-charcoal/70"><MapPin size={14} className="shrink-0 text-forest" />{[selNgoData.city, selNgoData.state, countryName(active.code)].filter(Boolean).join(", ")}</p>}
                      {(selNgoData.description || selNgoData.mission) && <p className="mt-3 line-clamp-4 text-sm leading-6 text-charcoal/80">{selNgoData.description || selNgoData.mission}</p>}
                      {(selNgoData.causes || []).length > 0 && (
                        <div className="mt-3"><p className="text-xs font-semibold uppercase tracking-wide text-charcoal/60">Causes</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">{selNgoData.causes.map((c) => <span key={c} className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-forest">{c}</span>)}</div>
                        </div>
                      )}
                      <Link to={`/ngos/${selNgoData.id}`} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#073b2e]">View full profile</Link>
                    </div>
                  ) : (
                    <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
                      {active.ngos.length === 0 && <li className="text-sm text-charcoal/60">No verified NGOs here yet.</li>}
                      {active.ngos.map((n, i) => (
                        <li key={n.id} style={{ animation: `cm-panel .4s ease ${i * 0.06}s both` }}>
                          <button type="button" onClick={() => setSelNgo(n.id)} onMouseEnter={() => setHoverNgo(n.id)} onMouseLeave={() => setHoverNgo(null)} className="block w-full rounded-xl border border-border p-3 text-left transition hover:border-forest hover:bg-sage/40">
                            <p className="font-semibold text-forest">{n.name}</p>
                            {(n.city || n.state) && <p className="mt-0.5 flex items-center gap-1 text-xs text-charcoal/60"><MapPin size={12} />{[n.city, n.state].filter(Boolean).join(", ")}</p>}
                            {(n.causes || []).length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{n.causes.slice(0, 3).map((c) => <span key={c} className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-forest">{c}</span>)}</div>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  <div className="mt-4">
                    <p className="font-display text-3xl font-bold text-forest">{active.donorCount}</p>
                    <p className="text-sm text-charcoal/70">anonymous {active.donorCount === 1 ? "donor gives" : "donors give"} from {countryName(active.code)}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5" aria-hidden="true">
                      {Array.from({ length: Math.min(active.donorCount, 36) }).map((_, i) => (
                        <span key={i} className="grid h-8 w-8 place-items-center rounded-full text-white" style={{ background: i % 3 === 0 ? TERRA : i % 3 === 1 ? FOREST : "#C98A1B", animation: `cm-panel .35s ease ${i * 0.025}s both` }}><User size={15} /></span>
                      ))}
                      {active.donorCount > 36 && <span className="grid h-8 place-items-center rounded-full bg-sage px-2 text-xs font-semibold text-forest">+{active.donorCount - 36}</span>}
                    </div>
                    {active.donorCities.length > 0 && (
                      <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-wide text-charcoal/60">Most active places</p>
                        <ul className="mt-2 space-y-1 text-sm text-forest">{active.donorCities.slice(0, 5).map((c) => <li key={c.city} className="flex justify-between rounded-lg bg-ivory px-3 py-1.5"><span>{c.city}</span><span className="font-semibold">{c.count} donors</span></li>)}</ul>
                      </div>
                    )}
                    <p className="mt-4 flex items-start gap-2 rounded-xl bg-ivory p-3 text-xs text-charcoal/70"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-forest" /> Names, emails and exact locations are never shown. Cities appear only when at least 3 donors share them.</p>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
