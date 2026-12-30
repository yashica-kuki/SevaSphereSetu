import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { get, send } from "../../lib/q";
import { currencySymbol } from "../../lib/format";
import { Section, Notice, Btn, Field, inputClass, PageLoader } from "./ui";

/** Giving preferences: causes, preferred NGOs and limits. Used on the Profile page and the SevaKarma Agent page. */
const paiseToRupeesStr = (a) => (a ? String(a.rupees) : "");

export default function PreferencesForm({ onReviewAuthorization }) {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ["donor-prefs"], queryFn: () => get("/donor/preferences") });
  const causes = useQuery({ queryKey: ["donor-causes"], queryFn: () => get("/donor/causes") });
  const ngos = useQuery({ queryKey: ["donor-ngos-all"], queryFn: () => get("/donor/ngos", { limit: 30 }) });
  const wallet = useQuery({ queryKey: ["donor-wallet"], queryFn: () => get("/donor/wallet") });
  const cur = prefs.data?.currency || wallet.data?.currency || "INR";
  const sym = currencySymbol(cur);
  const [f, setF] = useState(null);

  useEffect(() => {
    if (prefs.data && !f) {
      const p = prefs.data;
      setF({ preferredCauseIds: p.preferredCauseIds, excludedCauseIds: p.excludedCauseIds, preferredNgoIds: p.preferredNgoIds, monthlyBudget: paiseToRupeesStr(p.monthlyBudget), maxDonationPerNgo: paiseToRupeesStr(p.maxDonationPerNgo), maxNgosPerAllocation: p.maxNgosPerAllocation, minDonation: String(p.minDonation.rupees), donateAnyCause: p.donateAnyCause, anonymous: p.anonymous });
    }
  }, [prefs.data, f]);

  const save = useMutation({
    mutationFn: () => send("put", "/donor/preferences", { ...f, monthlyBudget: f.monthlyBudget || null, maxDonationPerNgo: f.maxDonationPerNgo || null, minDonation: f.minDonation || "0", maxNgosPerAllocation: Number(f.maxNgosPerAllocation) }),
    onSuccess: () => { toast.success("Preferences saved"); qc.invalidateQueries({ queryKey: ["donor-prefs"] }); qc.invalidateQueries({ queryKey: ["donor-policy"] }); },
    onError: (e) => toast.error(e.message),
  });

  if (prefs.isLoading || causes.isLoading || !f) return <PageLoader />;
  if (prefs.isError) return <Notice tone="error">{prefs.error.message}</Notice>;

  const toggle = (key, id, other) => setF((s) => ({ ...s, [key]: s[key].includes(id) ? s[key].filter((x) => x !== id) : [...s[key], id], ...(other ? { [other]: s[other].filter((x) => x !== id) } : {}) }));
  const num = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-6">
      <Section title="Causes" description="Which causes should the agent support, and which must it never touch?">
        <div className="grid gap-6 md:grid-cols-2">
          <fieldset><legend className="mb-2 text-sm font-semibold">Preferred causes</legend>
            {causes.data.map((c) => <label key={c.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={f.preferredCauseIds.includes(c.id)} onChange={() => toggle("preferredCauseIds", c.id, "excludedCauseIds")} />{c.name}</label>)}</fieldset>
          <fieldset><legend className="mb-2 text-sm font-semibold">Excluded causes (never donate)</legend>
            {causes.data.map((c) => <label key={c.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={f.excludedCauseIds.includes(c.id)} onChange={() => toggle("excludedCauseIds", c.id, "preferredCauseIds")} />{c.name}</label>)}</fieldset>
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={f.donateAnyCause} onChange={(e) => setF((s) => ({ ...s, donateAnyCause: e.target.checked }))} />
          <span><b>Allow any cause</b> (except excluded). Without this, the agent only considers your preferred causes.</span></label>
      </Section>
      <Section title="Preferred NGOs" description="Optional. Preferred NGOs get a higher match score but must still be verified and eligible.">
        <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
          {ngos.data?.map((n) => <label key={n.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={f.preferredNgoIds.includes(n.id)} onChange={() => toggle("preferredNgoIds", n.id)} />{n.name}</label>)}
        </div>
      </Section>
      <Section title="Limits">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={`Monthly budget (${sym} ${cur})`} htmlFor="mb"><input id="mb" inputMode="decimal" className={inputClass} value={f.monthlyBudget} onChange={num("monthlyBudget")} placeholder="e.g. 5000" required /></Field>
          <Field label={`Max per NGO (${sym} ${cur})`} htmlFor="mp" hint="Blank = no separate limit"><input id="mp" inputMode="decimal" className={inputClass} value={f.maxDonationPerNgo} onChange={num("maxDonationPerNgo")} /></Field>
          <Field label="Max NGOs per allocation" htmlFor="mn"><input id="mn" type="number" min="1" max="10" className={inputClass} value={f.maxNgosPerAllocation} onChange={num("maxNgosPerAllocation")} /></Field>
          <Field label={`Minimum per NGO (${sym} ${cur})`} htmlFor="mm"><input id="mm" inputMode="decimal" className={inputClass} value={f.minDonation} onChange={num("minDonation")} /></Field>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.anonymous} onChange={(e) => setF((s) => ({ ...s, anonymous: e.target.checked }))} /> Donate anonymously (NGOs see “Anonymous”)</label>
      </Section>
      <div className="flex items-center gap-3"><Btn type="submit" loading={save.isPending}>Save preferences</Btn>
        <span className="text-sm text-[#5E6460]">
          Saving updates your preferences only. The agent keeps using what you already authorized until you{" "}
          {onReviewAuthorization
            ? <button type="button" onClick={onReviewAuthorization} className="font-semibold text-forest underline">review and re-confirm your authorization</button>
            : <Link to="/donor/sevakarma" className="font-semibold text-forest underline">review and re-confirm your authorization on the SevaKarma Agent page</Link>}.
        </span></div>
    </form>
  );
}
