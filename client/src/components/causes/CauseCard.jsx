import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, GraduationCap, Heart, Leaf, PawPrint, Stethoscope, Utensils } from "lucide-react";

const causeIcons = {
  education: GraduationCap,
  "child-education": BookOpen,
  healthcare: Stethoscope,
  environment: Leaf,
  "hunger-relief": Utensils,
  "animal-welfare": PawPrint,
};

const causePhotos = {
  education: "/images/education.jpg",
  "child-education": "/images/education.jpg",
  healthcare: "/images/health.jpg",
  environment: "/images/plantation.jpg",
  "hunger-relief": "/images/food.jpg",
  "animal-welfare": "/images/ngos/paws.jpg",
};

export default function CauseCard({ cause, ctaLabel = "Explore cause" }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const slug = cause.slug || cause.name?.toLowerCase().replace(/\s+/g, "-");
  const Icon = causeIcons[slug] || Heart;
  const photo = causePhotos[slug];
  const showPhoto = photo && !photoFailed;

  return (
    <Link
      to={`/causes/${slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:border-forest hover:shadow-lg"
    >
      <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-sage via-gold-soft to-terracotta-soft">
        {showPhoto && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            onError={() => setPhotoFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/50 via-transparent to-gold/10" />

        {typeof cause.ngoCount === "number" && (
          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-forest shadow-sm">
            {cause.ngoCount} {cause.ngoCount === 1 ? "verified NGO" : "verified NGOs"}
          </span>
        )}
      </div>

      <div className="relative flex flex-1 flex-col px-6 pb-6">
        <div className="-mt-6 inline-flex h-12 w-12 items-center justify-center rounded-xl border-4 border-white bg-sage text-forest shadow-sm transition group-hover:bg-forest group-hover:text-white">
          <Icon size={22} />
        </div>

        <h3 className="mt-3 font-display text-xl font-bold text-forest">{cause.name}</h3>

        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-charcoal/70">
          {cause.description || `Support verified initiatives working towards ${cause.name?.toLowerCase()}.`}
        </p>

        <div className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-forest">
          <span>{ctaLabel}</span>
          <ArrowRight size={16} className="transition group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  );
}
