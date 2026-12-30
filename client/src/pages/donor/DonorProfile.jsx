import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { UserRound, SlidersHorizontal, KeyRound } from "lucide-react";
import toast from "react-hot-toast";
import { get, send } from "../../lib/q";
import { PageHeader, Section, Field, inputClass, Btn, PageLoader, Notice } from "../../components/portal/ui";
import PreferencesForm from "../../components/portal/PreferencesForm";
import { useAuth } from "../../context/AuthContext";

const TABS = [
  { id: "details", label: "Personal details", icon: UserRound },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
  { id: "security", label: "Security", icon: KeyRound },
];

function DetailsTab() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["donor-profile"], queryFn: () => get("/donor/profile") });
  const [f, setF] = useState(null);
  useEffect(() => { if (q.data && !f) setF({ name: q.data.name, phone: q.data.phone ?? "", address: q.data.address ?? "", city: q.data.city ?? "", state: q.data.state ?? "", anonymous: q.data.anonymous }); }, [q.data, f]);
  const save = useMutation({ mutationFn: () => send("put", "/donor/profile", f), onSuccess: (r) => { toast.success(r.message); qc.invalidateQueries({ queryKey: ["donor-profile"] }); }, onError: (e) => toast.error(e.message) });
  if (q.isLoading || !f) return <PageLoader />;
  if (q.isError) return <Notice tone="error">{q.error.message}</Notice>;
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Section title="Personal details">
      <form className="max-w-2xl space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Full name" htmlFor="n"><input id="n" required minLength={2} className={inputClass} value={f.name} onChange={set("name")} /></Field>
        <Field label="Email" htmlFor="e" hint="Email cannot be changed here"><input id="e" disabled className={inputClass} value={user?.email} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Phone" htmlFor="p"><input id="p" className={inputClass} value={f.phone} onChange={set("phone")} /></Field><Field label="City" htmlFor="c"><input id="c" className={inputClass} value={f.city} onChange={set("city")} /></Field></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="State" htmlFor="s"><input id="s" className={inputClass} value={f.state} onChange={set("state")} /></Field><Field label="Address" htmlFor="a"><input id="a" className={inputClass} value={f.address} onChange={set("address")} /></Field></div>
        <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={f.anonymous} onChange={(e) => setF((s) => ({ ...s, anonymous: e.target.checked }))} /><span><b>Donate anonymously.</b> NGOs only see “Anonymous”. (Applies the next time you authorize.)</span></label>
        <Btn type="submit" loading={save.isPending}>Save profile</Btn>
      </form>
    </Section>
  );
}

function SecurityTab() {
  const [p, setP] = useState({ currentPassword: "", newPassword: "" });
  const changePw = useMutation({ mutationFn: () => send("post", "/auth/password", p), onSuccess: (r) => { toast.success(r.message); setP({ currentPassword: "", newPassword: "" }); }, onError: (e) => toast.error(e.message) });
  return (
    <Section title="Change password">
      <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); changePw.mutate(); }}>
        <Field label="Current password" htmlFor="cp"><input id="cp" type="password" autoComplete="current-password" required className={inputClass} value={p.currentPassword} onChange={(e) => setP({ ...p, currentPassword: e.target.value })} /></Field>
        <Field label="New password" htmlFor="np" hint="At least 8 characters"><input id="np" type="password" autoComplete="new-password" required minLength={8} className={inputClass} value={p.newPassword} onChange={(e) => setP({ ...p, newPassword: e.target.value })} /></Field>
        <Btn type="submit" loading={changePw.isPending}>Update password</Btn>
      </form>
    </Section>
  );
}

export default function DonorProfile() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "details";
  const setTab = (id) => setParams(id === "details" ? {} : { tab: id }, { replace: true });
  return (
    <>
      <PageHeader title="Profile" subtitle="Your details, giving preferences and account security." />
      <div role="tablist" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ${tab === t.id ? "bg-forest text-white" : "border border-border bg-white text-forest hover:bg-ivory"}`}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>
      {tab === "details" && <DetailsTab />}
      {tab === "preferences" && (
        <div className="space-y-4">
          <Notice tone="info">Choose the causes you want to support, the ones to avoid, and your limits. The agent only uses these once you confirm them on the authorization step.</Notice>
          <PreferencesForm />
        </div>
      )}
      {tab === "security" && <SecurityTab />}
    </>
  );
}
