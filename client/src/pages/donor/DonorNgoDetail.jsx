import { useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { ArrowLeft, Heart, MapPin, BadgeCheck, Globe, HandHeart } from "lucide-react";
import toast from "react-hot-toast";
import { get, send } from "../../lib/q";
import { inrFromAmount, dateOnly } from "../../lib/format";
import { PageHeader, QueryState, Section, Notice, Btn, Empty, LevelBadge } from "../../components/portal/ui";
import { useSupportedNgos } from "../../components/portal/NgoUpdates";

// LevelBadge now lives in portal/ui.jsx; re-exported so existing imports (NGO + admin pages) keep working.
export { LevelBadge };

/** The profile as a donor sees it. `preview` leaves out reports and donor-only actions. */
export function DonorNgoProfile({ n, actions, preview = false, supported = false }) {
  const reports = n.impactReports ?? [];
  const count = (lvl) => reports.filter((r) => r.verificationLevel === lvl).length;
  return (
          <div className="space-y-6">
            <PageHeader title={n.name} subtitle={n.mission || n.description}
              actions={actions} />
            <div className="flex flex-wrap items-center gap-4 text-sm text-[#444A47]">
              <span className="inline-flex items-center gap-1 text-emerald-700"><BadgeCheck size={16} /> Verified NGO</span>
              <span className="inline-flex items-center gap-1"><MapPin size={16} /> {[n.city, n.state, n.country].filter(Boolean).join(", ")}</span>
              {n.website && <a href={n.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-forest underline"><Globe size={16} /> Website</a>}
              <span>Minimum donation: {n.minimumDonation ? inrFromAmount(n.minimumDonation) : "none"}</span>
            </div>
            {n.credentials && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-[#444A47]">
                <span className="font-semibold text-charcoal">Credentials (self-declared):</span>
                {n.credentials.establishedYear && <span>Est. {n.credentials.establishedYear}</span>}
                {n.credentials.registrationAuthority && <span>· Registered with {n.credentials.registrationAuthority}</span>}
                {n.credentials.darpanId && <span>· NGO DARPAN {n.credentials.darpanId}</span>}
                {n.credentials.has12A && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-gold-dark">12A</span>}
                {n.credentials.has80G && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-gold-dark">80G</span>}
                {n.payoutCurrency && <span>· Receives {n.payoutCurrency}</span>}
              </div>
            )}
            <div className="flex flex-wrap gap-2">{n.causes.map((c) => <span key={c.id} className="rounded-full bg-sage px-3 py-1 text-sm font-medium text-forest">{c.name}</span>)}</div>
            {n.vision && <Section title="Vision"><p className="text-sm text-[#444A47]">{n.vision}</p></Section>}
            {n.initiatives?.length > 0 && (
              <Section title="Active initiatives"><ul className="grid gap-3 md:grid-cols-2">{n.initiatives.map((i) => (
                <li key={i.id} className="rounded-xl border border-border p-4"><p className="font-semibold text-charcoal">{i.title}</p><p className="mt-1 text-sm text-[#5E6460]">{i.description}</p></li>))}</ul></Section>
            )}
            {!preview && (<>
            {supported && (
              <Notice tone="success"><span className="inline-flex flex-wrap items-center gap-x-2"><HandHeart size={16} /> <b>You have supported this NGO.</b> The reports below are how it accounts for its work.{" "}<Link to="/donor/donations" className="font-semibold underline">View your donations</Link></span></Notice>
            )}
            <Section title="Impact reports" description={supported ? "Reports from an NGO you have given to. Each one shows who has checked its claims." : "Each report shows who has checked its claims."}>
              <Notice tone="info" className="mb-4">“Reported by NGO” means the organization submitted the figures itself. Only reports marked “Independently verified” were confirmed by SevaSphere reviewers.</Notice>
              {reports.length > 0 && (
                <p className="mb-4 text-xs text-[#5E6460]">{reports.length} published · {count("INDEPENDENTLY_VERIFIED")} independently verified · {count("ADMIN_REVIEWED")} admin-reviewed · {count("NGO_REPORTED")} NGO-reported only</p>
              )}
              {reports.length === 0 ? (
                <Empty title="No published impact reports yet" message="This NGO hasn't published a report yet. Add it to your favourites to find it again, or discover other NGOs."
                  actions={[{ label: "Discover other NGOs", to: "/donor/ngos" }, ...(supported ? [{ label: "View my donations", to: "/donor/donations" }] : [])]} />
              ) : (
                <ul className="space-y-4">{reports.map((r) => (
                  <li key={r.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold text-charcoal">{r.title}</h4><LevelBadge level={r.verificationLevel} /></div>
                    <p className="mt-2 text-sm text-[#444A47]">{r.description}</p>
                    <p className="mt-2 text-xs text-[#7C827F]">{r.peopleImpacted ? `${r.peopleImpacted} people reported impacted · ` : ""}{r.amountUsed ? `${inrFromAmount(r.amountUsed)} reported used · ` : ""}{dateOnly(r.reportedAt)}</p>
                  </li>))}</ul>
              )}
            </Section>
            <Notice tone="info">Donations are made by the SevaSphere agent under your authorization. <Link to="/donor/sevakarma" className="font-semibold underline">Set up your giving policy</Link></Notice>
            </>)}
          </div>
  );
}

export default function DonorNgoDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { ngos: supportedNgos } = useSupportedNgos(30);
  const q = useQuery({ queryKey: ["donor-ngo", id], queryFn: () => get(`/donor/ngos/${id}`) });
  const fav = useMutation({
    mutationFn: (on) => send(on ? "delete" : "post", `/donor/favorites/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["donor-ngo", id] }),
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <Link to="/donor/ngos" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-forest"><ArrowLeft size={16} /> All NGOs</Link>
      <QueryState query={q}>
        {(n) => (
          <DonorNgoProfile n={n} supported={supportedNgos.some((x) => String(x.id) === String(n.id))} actions={<Btn variant="outline" onClick={() => fav.mutate(n.isFavorite)}><Heart size={16} className={n.isFavorite ? "fill-red-500 text-red-500" : ""} /> {n.isFavorite ? "Favourited" : "Add to favourites"}</Btn>} />
        )}
      </QueryState>
    </>
  );
}
