import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { get } from "../../lib/q";

const allDone = (items = []) => items.length > 0 && items.every((i) => i.complete);

const HEADINGS = {
  SUBMITTED: "Submitted. Your application is waiting for review.",
  UNDER_REVIEW: "A reviewer is checking your application.",
  REJECTED: "Your application was rejected. Fix the reviewer's notes and submit again.",
  ACTION_REQUIRED: "The reviewer needs corrections. Update the flagged items and resubmit.",
};

export default function OnboardingChecklist() {
  // Always refetch on mount: causes and profile are saved outside this cache.
  const verification = useQuery({ queryKey: ["ngo-verification"], queryFn: () => get("/ngo/verification"), staleTime: 0 });
  const causes = useQuery({ queryKey: ["ngo-causes"], queryFn: () => get("/ngo/causes"), staleTime: 0 });
  const v = verification.data;
  if (!v || !causes.data || v.status === "VERIFIED") return null;

  if (v.status === "SUSPENDED") {
    return <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Your organization is suspended and cannot receive donations. <Link to="/ngo/contact" className="font-semibold underline">Contact support</Link></div>;
  }

  const inReview = ["SUBMITTED", "UNDER_REVIEW"].includes(v.status);
  const steps = [
    { label: "Complete your profile", to: "/ngo/profile", done: allDone(v.checklist?.profile) },
    { label: "Choose your causes", to: "/ngo/profile?tab=causes", done: causes.data.selectedCauseIds?.length > 0 },
    { label: "Upload documents", to: "/ngo/verification#documents", done: allDone(v.checklist?.documents) },
    { label: "Submit for verification", to: "/ngo/verification", done: inReview },
  ];
  const next = steps.findIndex((s) => !s.done);
  const count = steps.filter((s) => s.done).length;

  return (
    <section aria-label="Onboarding checklist" className="rounded-2xl border border-[#F2DE7A] bg-gold-soft p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-forest">{HEADINGS[v.status] || "Get verified to start receiving donations"}</h2>
        <span className="text-sm font-semibold text-gold-dark">{count} of {steps.length} done</span>
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link to={s.to} aria-current={i === next ? "step" : undefined} className={`flex h-full items-center gap-3 rounded-xl border bg-white p-4 text-sm font-semibold text-forest hover:border-forest ${i === next ? "border-forest" : "border-border"}`}>
              {s.done ? <CheckCircle2 size={20} className="shrink-0 text-emerald-600" aria-label="Done" /> : <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage text-xs">{i + 1}</span>}
              <span className="flex-1">{s.label}</span>
              {i === next && <ArrowRight size={16} />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
