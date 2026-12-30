import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ExternalLink,
  FileCheck2,
  HandHeart,
  Heart,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";

import Navbar from "../components/layout/Navbar.jsx";
import Footer from "../components/layout/Footer.jsx";
import { getNgoCoverSources } from "../components/ngos/NGOCard.jsx";
import { getImpactStories, getPublicNGOs } from "../services/publicService.js";

/** Who has checked this report? Shown on every story so claims are never mistaken for proof. */
const VERIFICATION = {
  NGO_REPORTED: {
    label: "Reported by the NGO",
    hint: "Figures were submitted by the organization and have not been independently checked.",
    icon: FileCheck2,
    className: "bg-ivory text-[#5E6460] border border-border",
  },
  ADMIN_REVIEWED: {
    label: "Reviewed by SevaSphere",
    hint: "A SevaSphere admin reviewed the evidence attached to this report.",
    icon: ShieldCheck,
    className: "bg-sage text-forest",
  },
  INDEPENDENTLY_VERIFIED: {
    label: "Independently verified",
    hint: "Outcomes were confirmed by a SevaSphere reviewer.",
    icon: BadgeCheck,
    className: "bg-forest text-white",
  },
};

const formatInr = (paise) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(paise || 0) / 100);

function StoryCover({ ngo }) {
  const sources = useMemo(() => getNgoCoverSources(ngo || {}), [ngo]);
  const [index, setIndex] = useState(0);
  const src = sources[index];

  return (
    <div className="relative h-40 w-full overflow-hidden rounded-t-2xl bg-gradient-to-br from-sage via-gold-soft to-terracotta-soft">
      {src && (
        <img src={src} alt="" loading="lazy" onError={() => setIndex((i) => i + 1)} className="h-full w-full object-cover" />
      )}
      {!src && (
        <div className="flex h-full w-full items-center justify-center text-forest">
          <HandHeart size={38} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/55 via-transparent to-gold/10" />
    </div>
  );
}

export default function Stories() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["public-impact-stories"],
    queryFn: getImpactStories,
  });

  // Reuse the NGO directory (already cached on other pages) for each story's cover photo and location.
  const ngoQuery = useQuery({ queryKey: ["public-ngos"], queryFn: getPublicNGOs });
  const ngoById = useMemo(
    () => new Map((ngoQuery.data?.ngos || []).map((n) => [n.id, n])),
    [ngoQuery.data]
  );

  const stories = Array.isArray(data) ? data : data?.stories || data?.reports || [];

  return (
    <div className="min-h-screen bg-ivory">
      <Navbar />

      <section className="bg-forest px-6 py-20 text-white">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">Real work. Real outcomes.</p>

          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-5xl">
            Stories of change from the organizations making a difference.
          </h1>

          <p className="mt-5 max-w-2xl leading-7 text-white/75">
            Explore impact reports shared by NGOs and see how their initiatives are helping communities.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-forest">Impact stories</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-charcoal">Progress worth sharing</h2>
          <p className="mt-3 max-w-2xl text-charcoal/60">
            Every story shows who has checked it, so you can tell what an organization reports from what has been reviewed.
          </p>

          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
            {Object.values(VERIFICATION).map((v) => {
              const Icon = v.icon;
              return (
                <span key={v.label} title={v.hint} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${v.className}`}>
                  <Icon size={13} />
                  {v.label}
                </span>
              );
            })}
          </div>
        </div>

        {isLoading && (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-72 animate-pulse rounded-2xl bg-sage" />
            ))}
          </div>
        )}

        {isError && (
          <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
            {error?.message || "Unable to load impact stories."}
          </div>
        )}

        {!isLoading && !isError && stories.length === 0 && (
          <div className="mt-8 rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-forest" />
            <h3 className="mt-4 text-xl font-semibold text-charcoal">No impact stories available yet</h3>
            <p className="mt-2 text-sm text-charcoal/60">Stories will appear here when verified NGOs submit impact reports.</p>
          </div>
        )}

        {!isLoading && !isError && stories.length > 0 && (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {stories.map((story) => {
              const ngoRef = story.ngo || story.NGOProfile;
              const ngo = (ngoRef?.id && ngoById.get(ngoRef.id)) || ngoRef;
              const evidence = story.evidence || [];
              const level = VERIFICATION[story.verificationLevel] || VERIFICATION.NGO_REPORTED;
              const LevelIcon = level.icon;
              const location = [ngo?.city, ngo?.state].filter(Boolean).join(", ");
              const firstCause = ngo?.causes?.[0]?.cause?.name || ngo?.causes?.[0]?.name;

              return (
                <article
                  key={story.id}
                  className="group flex flex-col rounded-2xl border border-border bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative">
                    <StoryCover ngo={ngo} />
                    <span
                      title={level.hint}
                      className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${level.className}`}
                    >
                      <LevelIcon size={13} />
                      {level.label}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {firstCause && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-terracotta-soft px-2.5 py-1 font-semibold text-terracotta">
                          <Heart size={12} />
                          {firstCause}
                        </span>
                      )}
                      {story.reportedAt && (
                        <span className="inline-flex items-center gap-1.5 text-charcoal/55">
                          <CalendarDays size={14} />
                          {new Date(story.reportedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 font-display text-xl font-bold leading-snug text-charcoal">{story.title}</h3>

                    {ngo?.organizationName && (
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <span className="font-semibold text-forest">{ngo.organizationName}</span>
                        {location && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#5E6460]">
                            <MapPin size={13} className="text-terracotta" />
                            {location}
                          </span>
                        )}
                      </p>
                    )}

                    <p className="mt-4 line-clamp-5 whitespace-pre-line text-sm leading-7 text-charcoal/70">{story.description}</p>

                    {(story.peopleImpacted != null || story.amountUsedPaise != null) && (
                      <div className="mt-5 flex flex-wrap gap-3">
                        {story.peopleImpacted != null && (
                          <div className="inline-flex items-center gap-2 rounded-xl bg-gold-soft px-3.5 py-2 text-sm font-semibold text-gold-dark">
                            <Users size={16} />
                            {Number(story.peopleImpacted).toLocaleString("en-IN")} people reached
                          </div>
                        )}
                        {story.amountUsedPaise != null && (
                          <div className="inline-flex items-center gap-2 rounded-xl bg-sage px-3.5 py-2 text-sm font-semibold text-forest">
                            {formatInr(story.amountUsedPaise)} reported used
                          </div>
                        )}
                      </div>
                    )}

                    <p className="mt-3 flex items-start gap-1.5 text-xs text-[#7C827F]">
                      <LevelIcon size={13} className="mt-0.5 shrink-0" />
                      {level.hint}
                    </p>

                    {evidence.length > 0 && (
                      <div className="mb-5 mt-5 border-t border-border pt-4">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-charcoal/50">Supporting evidence</p>

                        <div className="flex flex-wrap gap-2">
                          {evidence.map((item) =>
                            item.type === "LINK" && /^https?:\/\//i.test(item.url || "") ? (
                              <a
                                key={item.id}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 rounded-full bg-sage px-3 py-2 text-xs font-semibold text-forest transition hover:bg-[#D9E5DF]"
                              >
                                {item.title || "View evidence"}
                                <ExternalLink size={13} />
                              </a>
                            ) : (
                              <span
                                key={item.id}
                                title="Files are kept private and are visible to the NGO and SevaSphere reviewers."
                                className="inline-flex items-center gap-2 rounded-full border border-border bg-ivory px-3 py-2 text-xs font-semibold text-[#5E6460]"
                              >
                                <FileCheck2 size={13} />
                                {item.title || "Document"} · on file
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    <div className="mt-auto border-t border-border pt-5">
                      {ngoRef?.id ? (
                        <Link to={`/ngos/${ngoRef.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-forest transition hover:text-gold-dark">
                          View organization
                          <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                        </Link>
                      ) : (
                        <span className="text-xs text-charcoal/40">Published impact report</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!isLoading && !isError && stories.length > 0 && (
          <p className="mt-8 text-xs text-[#7C827F]">
            Photos are illustrative and may be stock images. They do not necessarily show the beneficiaries described.
          </p>
        )}
      </main>
      <Footer />
    </div>
  );
}
