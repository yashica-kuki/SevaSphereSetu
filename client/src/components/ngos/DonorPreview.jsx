import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { get } from "../../lib/q";
import { Modal, Notice, Btn } from "../portal/ui";
import { Tabs } from "../portal/Tabs";
import NGOCard from "./NGOCard";
import { DonorNgoCard } from "../../pages/donor/DonorNgos";
import { DonorNgoProfile } from "../../pages/donor/DonorNgoDetail";

const VIEWS = [["card", "Donor card"], ["profile", "Donor profile"], ["public", "Public directory card"]];
const inert = (el) => el?.setAttribute("inert", "");

/** Shows the profile form's current values the way donors see them, including unsaved edits. */
export default function DonorPreview({ form, status, ngoId, onClose }) {
  const [view, setView] = useState("card");
  const causes = useQuery({ queryKey: ["ngo-causes"], queryFn: () => get("/ngo/causes"), staleTime: 0 });
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const ngo = {
    ...form,
    id: ngoId,
    name: form.organizationName || "Your organization",
    organizationName: form.organizationName || "Your organization",
    minimumDonation: Number(form.minimumDonation) ? { rupees: Number(form.minimumDonation), currency: form.payoutCurrency || "INR" } : null,
    causes: (causes.data?.causes || []).filter((c) => causes.data.selectedCauseIds.includes(c.id)),
    initiatives: [],
  };
  const verified = status === "VERIFIED";

  return (
    <Modal open wide onClose={onClose} title="Preview as donor">
      <button type="button" onClick={onClose} aria-label="Close preview" className="absolute right-4 top-4 rounded-full p-2 hover:bg-sage"><X size={18} /></button>
      <Notice tone={verified ? "info" : "warn"} className="mb-4">
        {verified ? "Includes unsaved edits. Donors see changes after you save." : "Donors can't see you yet. This is how you will appear once verified, including unsaved edits."}
      </Notice>
      <Tabs tabs={VIEWS} active={view} onSelect={setView} label="Preview type" />

      <div className="rounded-2xl bg-ivory p-4">
        {view === "card" && <div className="mx-auto max-w-sm"><DonorNgoCard n={ngo} footer={<span className="mt-4 rounded-full bg-forest px-4 py-2.5 text-center text-sm font-semibold text-white opacity-60">View details</span>} /></div>}
        {view === "profile" && <><DonorNgoProfile n={ngo} preview /><p className="mt-4 text-xs text-[#5E6460]">Your initiatives and published impact reports also appear on the live profile.</p></>}
        {view === "public" && <div ref={inert} className="mx-auto max-w-sm"><NGOCard ngo={ngo} /></div>}
      </div>

      <div className="mt-5 space-y-2 text-sm text-[#444A47]">
        <h4 className="font-bold text-forest">Why a clear description matters</h4>
        <p>Signed-in donors see your <b>mission</b> on your card and profile, or your description if the mission is empty. The public directory card shows your <b>description</b>. Say who you help, where and how, so donors can find you and choose you.</p>
        <p>Your text does not change the match score. The score uses cause fit, the donor's preferences, impact reporting and capacity, so also select the right causes and publish impact reports.</p>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {verified && ngoId && <a href={`/ngos/${ngoId}`} target="_blank" rel="noopener noreferrer" className="rounded-full px-4 py-2.5 text-sm font-semibold text-forest underline">Open your live public page</a>}
        <Btn onClick={onClose}>Done</Btn>
      </div>
    </Modal>
  );
}
