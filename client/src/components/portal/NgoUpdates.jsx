import { useQuery, useQueries } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Megaphone, MapPin, ArrowRight } from "lucide-react";
import { get } from "../../lib/q";
import { inrFromAmount, dateOnly } from "../../lib/format";
import { Section, Empty, LevelBadge, PageLoader } from "./ui";

/**
 * NGOs the donor has given to, derived from the donor dashboard's recent donations.
 * Recipients are matched by id when the API provides one, otherwise by organization name against the NGO directory.
 * Query keys are shared with the dashboard, preferences and NGO detail pages, so nothing is fetched twice.
 */
export function useSupportedNgos(max = 6) {
  const dash = useQuery({ queryKey: ["donor-dashboard"], queryFn: () => get("/donor/dashboard") });
  const dir = useQuery({ queryKey: ["donor-ngos-all"], queryFn: () => get("/donor/ngos", { limit: 30 }) });

  const byName = new Map((dir.data ?? []).map((n) => [n.name?.trim().toLowerCase(), n]));
  const byId = new Map((dir.data ?? []).map((n) => [n.id, n]));
  const found = new Map();
  for (const d of dash.data?.recentDonations ?? []) {
    for (const r of d.recipients ?? []) {
      const id = r.ngoId ?? r.organizationId;
      const ngo = (id && byId.get(id)) || byName.get(r.organizationName?.trim().toLowerCase());
      const key = ngo?.id ?? id;
      if (key && !found.has(key)) found.set(key, { id: key, name: ngo?.name ?? r.organizationName, city: ngo?.city, state: ngo?.state, logoUrl: ngo?.logoUrl });
    }
  }
  const ngos = [...found.values()].slice(0, max);
  const hasDonations = (dash.data?.recentDonations?.length ?? 0) > 0;
  return { ngos, hasDonations, isLoading: dash.isLoading || (hasDonations && dir.isLoading), isError: dash.isError };
}

/** Published impact reports for the given NGOs, newest first. */
export function useReportsFor(ngos) {
  const results = useQueries({ queries: ngos.map((n) => ({ queryKey: ["donor-ngo", String(n.id)], queryFn: () => get(`/donor/ngos/${n.id}`) })) });
  const loading = results.some((r) => r.isLoading);
  const reports = results
    .flatMap((r, i) => (r.data?.impactReports ?? []).map((rep) => ({ ...rep, ngo: ngos[i] })))
    .sort((a, b) => new Date(b.reportedAt || 0) - new Date(a.reportedAt || 0));
  return { reports, loading };
}

export function ReportCard({ r }) {
  return (
    <li className="rounded-xl border border-border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/donor/ngos/${r.ngo.id}`} className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-forest hover:underline">{r.ngo.name}{r.ngo.city && <span className="inline-flex items-center gap-0.5 font-normal normal-case text-[#7C827F]"><MapPin size={11} /> {r.ngo.city}</span>}</Link>
        <LevelBadge level={r.verificationLevel} />
      </div>
      <h4 className="mt-2 font-bold text-charcoal">{r.title}</h4>
      {r.description && <p className="mt-1 line-clamp-2 text-sm text-[#444A47]">{r.description}</p>}
      <p className="mt-2 text-xs text-[#7C827F]">{r.peopleImpacted ? `${r.peopleImpacted} people reported impacted · ` : ""}{r.amountUsed ? `${inrFromAmount(r.amountUsed)} reported used · ` : ""}{dateOnly(r.reportedAt)}</p>
    </li>
  );
}

/** "Updates from NGOs you've supported" — used on the donor home and donations pages. */
export default function NgoUpdatesFeed({ title = "Updates from NGOs you've supported", description = "Impact reports published by NGOs you have given to. Each one shows who has checked its claims.", limit = 4 }) {
  const { ngos, hasDonations, isLoading } = useSupportedNgos();
  const { reports, loading } = useReportsFor(ngos);
  const link = <Link to="/donor/ngos" className="inline-flex items-center gap-1 text-sm font-semibold text-forest">Discover NGOs <ArrowRight size={14} /></Link>;

  return (
    <Section title={title} description={description} actions={link}>
      {isLoading || loading ? <PageLoader label="Loading updates…" /> : !hasDonations ? (
        <Empty icon={Megaphone} title="No updates yet" message="Once you give to an NGO, its published impact reports show up here."
          actions={[{ label: "Make your first donation", to: "/donor/sevakarma" }, { label: "Browse NGOs", to: "/donor/ngos" }]} />
      ) : reports.length === 0 ? (
        <Empty icon={Megaphone} title="No impact reports published yet" message={`${ngos.map((n) => n.name).join(", ")} ${ngos.length === 1 ? "hasn't" : "haven't"} published an impact report yet. Check back soon, or look at their profile.`}
          actions={ngos.slice(0, 2).map((n) => ({ label: `View ${n.name}`, to: `/donor/ngos/${n.id}` }))} />
      ) : (
        <>
          <ul className="grid gap-3 lg:grid-cols-2">{reports.slice(0, limit).map((r) => <ReportCard key={`${r.ngo.id}-${r.id}`} r={r} />)}</ul>
          {reports.length > limit && <p className="mt-3 text-xs text-[#7C827F]">Showing the latest {limit} of {reports.length} reports. Open an NGO to see them all.</p>}
        </>
      )}
    </Section>
  );
}
