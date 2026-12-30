import { Suspense, lazy, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Heart,
  ShieldCheck,
  Users,
  HandHeart,
  LoaderCircle,
  Lock,
  FileCheck2,
} from "lucide-react";

import Navbar from "../components/layout/Navbar.jsx";
import Footer from "../components/layout/Footer.jsx";
import CauseCard from "../components/causes/CauseCard.jsx";
import NGOCard from "../components/ngos/NGOCard.jsx";
// Lazy: it pulls in the donor SevaKarma components, which the landing page otherwise does not need.
const HowItWorksVisual = lazy(() => import("../components/home/HowItWorksVisual.jsx"));
import CommunityMap from "../components/home/CommunityMap.jsx";
import { donatedLabel } from "../lib/format";
import {
  getPublicCauses,
  getPublicNGOs,
  getImpactOverview,
} from "../services/publicService.js";

function HeroImage() {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const fade = "linear-gradient(to right, transparent 0%, #000 30%)";
  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full opacity-30 lg:w-[58%] lg:opacity-100" aria-hidden>
      {failed ? (
        <div className="h-full w-full bg-gradient-to-br from-sage via-gold-soft to-terracotta-soft" style={{ WebkitMaskImage: fade, maskImage: fade }} />
      ) : (
        <img
          src="/images/hero.jpeg"
          alt=""
          loading="eager"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`hero-img h-full w-full object-cover object-[50%_35%] contrast-[1.04] saturate-[1.08] ${loaded ? "is-in" : ""}`}
          style={{ WebkitMaskImage: fade, maskImage: fade }}
        />
      )}
      {/* soft white fade along the top so the navbar and photo don't fight */}
      <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/80 to-transparent" />
    </div>
  );
}

/** Counts from 0 to `value` once, respecting reduced motion. */
function useCountUp(value, ms = 1200) {
  const target = Number(value) || 0;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!target) return setN(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setN(target);
    let raf; const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

function HeroStat({ value, label }) {
  const n = useCountUp(value);
  return (
    <div>
      <p className="font-display text-3xl font-extrabold text-forest">{n.toLocaleString("en-IN")}</p>
      <p className="text-xs font-semibold uppercase tracking-wider text-[#7C827F]">{label}</p>
    </div>
  );
}

/** Live trust numbers under the hero. Hidden until real data arrives, so it never shows zeros or errors. */
function HeroStats({ stats, loading }) {
  if (loading || !(Number(stats?.verifiedNGOs) > 0)) return null;
  return (
    <div className="relative border-t border-border/70 bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap gap-x-12 gap-y-4 px-6 py-5 lg:px-10">
        <HeroStat value={stats.verifiedNGOs} label="Verified NGOs" />
        <HeroStat value={stats.activeCauses} label="Active causes" />
        <HeroStat value={stats.donationCount} label="Donations completed" />
      </div>
    </div>
  );
}

/** Hero photo with a warm, inviting wash and a graceful fallback if the image file is missing. */
function HeroPhoto() {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative h-[460px] w-full overflow-hidden rounded-[2rem] bg-gradient-to-br from-sage via-gold-soft to-terracotta-soft shadow-2xl">
      {!failed ? (
        <img
          src="/images/hero.jpg"
          alt="Volunteers helping a community"
          className="h-full w-full object-cover"
          loading="eager"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-forest/70">
          <Heart size={72} />
        </div>
      )}
      {/* warm marigold-to-terracotta glow, so faces feel welcoming instead of cold */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-gold/25 via-transparent to-terracotta/20" />
      {/* soft forest fade at the bottom so the overlapping card stays readable */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/70 via-forest/5 to-transparent" />
    </div>
  );
}

function SectionTitle({ eyebrow, title, description }) {
  return (
    <div className="mb-10 max-w-2xl">
      <p className="mb-3 text-sm font-bold uppercase tracking-widest text-gold-dark">
        {eyebrow}
      </p>

      <h2 className="font-display text-3xl font-bold tracking-tight text-forest sm:text-4xl">
        {title}
      </h2>

      <p className="mt-4 leading-7 text-gray-600">
        {description}
      </p>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-[#E4E6E3] bg-white p-6">
      <div className="mb-4 inline-flex rounded-xl bg-[#E4EFE9] p-3">
        <Icon className="text-[#094C3B]" size={23} />
      </div>

      <p className="text-3xl font-bold text-[#094C3B]">
        {value ?? 0}
      </p>

      <p className="mt-2 text-sm text-gray-500">{label}</p>
    </div>
  );
}

function LoadingMessage() {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-gray-500">
      <LoaderCircle className="animate-spin" size={20} />
      Loading information...
    </div>
  );
}

function ErrorMessage({ message }) {
  return (
    <p className="rounded-xl bg-red-50 p-5 text-sm text-red-600">
      {message || "Unable to load information. Please try again."}
    </p>
  );
}

export default function Home() {
  const causesQuery = useQuery({
    queryKey: ["public-causes"],
    queryFn: getPublicCauses,
  });

  const ngosQuery = useQuery({
    queryKey: ["public-ngos-featured"],
    queryFn: getPublicNGOs,
  });

  const impactQuery = useQuery({
    queryKey: ["public-impact"],
    queryFn: getImpactOverview,
  });

  const causes = causesQuery.data || [];
  const ngos = ngosQuery.data?.ngos || [];
  const stats = impactQuery.data?.stats || {};

  const formatCurrency = (paise) => {
    const rupees = Number(paise || 0) / 100;

    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(rupees);
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6]">
      <Navbar />

      <main>
        {/* HERO */}
        <section className="relative isolate overflow-hidden bg-white">
          <HeroImage />
          <div className="relative mx-auto flex min-h-[620px] max-w-7xl items-center px-6 py-20 lg:px-10">
            <div className="hero-stagger max-w-xl lg:max-w-[52%]">
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-border bg-white/90 px-4 py-2 text-sm text-[#5E6460] shadow-sm">
                <span className="h-2 w-2 rounded-full bg-terracotta" />
                Intelligent giving. Meaningful impact.
              </div>

              <h1 className="font-display text-5xl font-extrabold leading-[1.05] text-charcoal xl:text-6xl">
                <span className="lg:whitespace-nowrap">Make every donation</span>
                <span className="block text-forest">count.</span>
              </h1>

              <p className="mt-6 max-w-lg text-lg leading-8 text-[#5E6460]">
                Discover verified NGOs, support the causes you believe in, and{" "}
                <span className="border-b-2 border-gold font-semibold text-charcoal">see how your generosity creates real change.</span>
              </p>

              <div className="mt-9 flex flex-wrap gap-4">
                <Link to="/signup" className="inline-flex items-center gap-2 rounded-full bg-forest px-7 py-3.5 font-semibold text-white shadow-lg shadow-forest/20 transition hover:-translate-y-0.5 hover:bg-[#07372B]">
                  Start giving
                  <ArrowRight size={18} />
                </Link>
                <Link to="/ngos" className="rounded-full border border-forest/30 bg-white px-7 py-3.5 font-semibold text-forest transition hover:-translate-y-0.5 hover:bg-sage">
                  Explore NGOs
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap gap-6 text-sm text-[#5E6460]">
                <span className="flex items-center gap-2"><ShieldCheck size={18} className="text-forest" /> Verified organizations</span>
                <span className="flex items-center gap-2"><Heart size={18} className="text-terracotta" /> Transparent donations</span>
              </div>
            </div>
          </div>
        </section>

        {/* TRUST PILLARS */}
        <section className="border-b border-border bg-white">
          <div className="mx-auto grid max-w-7xl gap-6 px-6 py-8 md:grid-cols-3 lg:px-10">
            {[
              {
                icon: ShieldCheck,
                title: "Admin-verified documents",
                text: "Registration and compliance filings are reviewed before an NGO is approved.",
              },
              {
                icon: Lock,
                title: "Rule-enforced budget caps",
                text: "Deterministic code—never AI—enforces your monthly limit and per-NGO caps.",
              },
              {
                icon: FileCheck2,
                title: "Evidenced impact reports",
                text: "Track how funds are used through NGO-submitted and admin-reviewed outcomes.",
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage text-forest">
                    <Icon size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-forest">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-[#5E6460]">
                      {pillar.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* IMPACT STATISTICS */}
        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <SectionTitle
            eyebrow="Our growing community"
            title="Every contribution matters."
            description="See how verified organizations and community support come together on SevaSphere."
          />

          {impactQuery.isLoading ? (
            <LoadingMessage />
          ) : impactQuery.isError ? (
            <ErrorMessage message={impactQuery.error.message} />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Verified NGOs"
                  value={stats.verifiedNGOs}
                  icon={ShieldCheck}
                />

                <StatCard
                  label="Active causes"
                  value={stats.activeCauses}
                  icon={Heart}
                />

                <StatCard
                  label="Completed donations"
                  value={stats.donationCount}
                  icon={HandHeart}
                />

                <StatCard
                  label="Recorded donations"
                  value={donatedLabel(stats)}
                  icon={Users}
                />
              </div>

              <p className="mt-4 text-xs text-[#7C827F]">
                Live platform totals updated from verified partner NGOs and completed donations.
              </p>
            </>
          )}
        </section>

        {/* COMMUNITY MAP */}
        <CommunityMap />

        {/* CAUSES */}
        <section className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <SectionTitle
              eyebrow="Find your purpose"
              title="Explore causes that matter."
              description="Choose an area where you want to make a difference."
            />

            {causesQuery.isLoading ? (
              <LoadingMessage />
            ) : causesQuery.isError ? (
              <ErrorMessage message={causesQuery.error.message} />
            ) : causes.length === 0 ? (
              <p className="text-gray-500">No causes available yet.</p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {causes.slice(0, 6).map((cause) => (
                  <CauseCard key={cause.id} cause={cause} ctaLabel="Explore" />
                ))}
              </div>
            )}

            <div className="mt-9 text-center">
              <Link
                to="/causes"
                className="inline-flex items-center gap-2 font-semibold text-forest hover:text-gold-dark"
              >
                Explore all causes <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </section>

        {/* NGOS */}
        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <SectionTitle
            eyebrow="Organizations making a difference"
            title="Meet verified NGOs."
            description="Discover organizations and learn about the work they do in their communities."
          />

          {ngosQuery.isLoading ? (
            <LoadingMessage />
          ) : ngosQuery.isError ? (
            <ErrorMessage message={ngosQuery.error.message} />
          ) : ngos.length === 0 ? (
            <p className="text-gray-500">
              No verified organizations available yet.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {ngos.slice(0, 4).map((ngo) => (
                <NGOCard key={ngo.id} ngo={ngo} compact />
              ))}
            </div>
          )}

          <div className="mt-9 text-center">
            <Link
              to="/ngos"
              className="inline-flex items-center gap-2 font-semibold text-forest hover:text-gold-dark"
            >
              Discover all NGOs <ArrowRight size={17} />
            </Link>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <Suspense fallback={<div className="bg-ivory" style={{ height: "60vh" }} aria-hidden="true" />}>
          <HowItWorksVisual />
        </Suspense>

        {/* CTA */}
        <section className="bg-forest px-6 py-20 text-center text-white">
          <Heart className="mx-auto mb-5 text-terracotta" size={35} />

          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Your generosity can create change.
          </h2>

          <p className="mx-auto mt-4 max-w-xl leading-7 text-white/70">
            Start exploring causes and organizations that are working
            towards a better tomorrow.
          </p>

          <Link
            to="/signup"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-gold px-8 py-4 font-semibold text-forest transition hover:bg-gold-light"
          >
            Join SevaSphere <ArrowRight size={18} />
          </Link>
        </section>
      </main>

      <Footer />
    </div>
  );
}