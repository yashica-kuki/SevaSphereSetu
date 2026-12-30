import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, HandHeart, MapPin } from "lucide-react";

/** Stock photo used when an NGO has not uploaded its own cover image. Order: own photo, gallery, cause photo, generic. */
const CAUSE_FALLBACK_IMAGES = {
  education: "/images/education.jpg",
  "hunger-relief": "/images/food.jpg",
  healthcare: "/images/health.jpg",
  environment: "/images/plantation.jpg",
  "animal-welfare": "/images/ngos/paws.jpg",
};
const GENERIC_FALLBACK = "/images/ngos/volunteer.jpg";

const causeName = (item) => item?.cause?.name || item?.name;
const causeSlug = (item) => {
  const c = item?.cause || item;
  return c?.slug || c?.name?.toLowerCase().replace(/\s+/g, "-");
};

export function getNgoCoverSources(ngo) {
  const list = [];
  if (ngo.logoUrl) list.push(ngo.logoUrl);
  if (Array.isArray(ngo.galleryUrls) && ngo.galleryUrls[0]) list.push(ngo.galleryUrls[0]);
  const fromCause = CAUSE_FALLBACK_IMAGES[causeSlug(ngo.causes?.[0])];
  if (fromCause) list.push(fromCause);
  list.push(GENERIC_FALLBACK);
  return [...new Set(list)];
}

/** "Verified" badge with a tooltip that works on hover, keyboard focus and touch (tap). */
export function VerifiedBadge({ className = "" }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const tipId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <span
      ref={wrapRef}
      className={`relative inline-block ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={tipId}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-forest shadow-sm backdrop-blur focus:outline-none focus-visible:ring-2 focus-visible:ring-forest"
      >
        <BadgeCheck size={14} className="text-emerald-700" />
        Verified
      </button>

      <span
        id={tipId}
        role="tooltip"
        className={`absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-border bg-white p-3.5 text-left text-xs leading-5 text-charcoal shadow-xl transition ${
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"
        }`}
      >
        <span className="block text-sm font-bold text-forest">Verified by SevaSphere</span>
        <span className="mt-1.5 block">An admin reviewed and approved this organization's registration and compliance documents before it could receive donations.</span>
        <span className="mt-1.5 block">Only verified, active NGOs appear here and can be matched by the agent.</span>
        <span className="mt-2 block border-t border-border pt-2 text-[#5E6460]">Verification checks documents, not results. Impact reports are labelled separately by who has reviewed them.</span>
      </span>
    </span>
  );
}

export default function NGOCard({ ngo, showCauses = true, compact = false }) {
  const sources = useMemo(() => getNgoCoverSources(ngo), [ngo]);
  const [srcIndex, setSrcIndex] = useState(0);
  const coverSrc = sources[srcIndex];
  const location = [ngo.city, ngo.state, ngo.country].filter(Boolean).join(", ");
  const causes = (ngo.causes || []).map(causeName).filter(Boolean);
  const detailPath = `/ngos/${ngo.id}`;

  return (
    <article className="group relative flex flex-col rounded-2xl border border-border bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:border-forest/40 hover:shadow-lg">
      <Link to={detailPath} tabIndex={-1} aria-hidden="true" className="relative block h-44 w-full overflow-hidden rounded-t-2xl bg-sage">
        {coverSrc ? (
          <img
            src={coverSrc}
            alt=""
            loading="lazy"
            onError={() => setSrcIndex((i) => i + 1)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sage via-gold-soft to-terracotta-soft text-forest">
            <HandHeart size={40} />
          </div>
        )}
        {/* soft warm wash so faces stay inviting and white text/badges stay readable */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/45 via-transparent to-gold/10" />
      </Link>

      <div className="absolute right-3 top-3 z-10">
        <VerifiedBadge />
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "p-5" : "p-6"}`}>
        <h3 className="font-display text-xl font-bold leading-snug text-forest">
          <Link to={detailPath} className="transition hover:text-gold-dark focus:outline-none focus-visible:underline">
            {ngo.organizationName}
          </Link>
        </h3>

        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#5E6460]">
          <MapPin size={14} className="shrink-0 text-terracotta" />
          {location || "—"}
        </p>

        <p className="mt-3 line-clamp-3 text-sm leading-6 text-charcoal/70">
          {ngo.description || "Working with local communities towards lasting social impact."}
        </p>

        {showCauses && causes.length > 0 && (
          <div className="mb-5 mt-4 flex flex-wrap gap-1.5">
            {causes.slice(0, 3).map((name) => (
              <span key={name} className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-medium text-forest">
                {name}
              </span>
            ))}
            {causes.length > 3 && <span className="rounded-full bg-ivory px-2.5 py-0.5 text-xs font-medium text-[#5E6460]">+{causes.length - 3}</span>}
          </div>
        )}

        <div className="mt-auto border-t border-border/70 pt-4">
          <Link to={detailPath} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-gold-dark">
            View organization
            <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
