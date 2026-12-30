import { useState } from "react";
import { Building2, HeartHandshake, KeyRound } from "lucide-react";
import { PageHeader } from "../../components/portal/ui";
import { Tabs, useTab } from "../../components/portal/Tabs";
import NGOCausesSection from "../../components/ngos/NGOCausesSection";
import NGOInitiativesSection from "../../components/ngos/NGOInitiativesSection";
import { ProfileSection } from "./NGOSectionPage";
import NGOSettings from "./NGOSettings";

const TABS = [["profile", "Profile", Building2], ["causes", "Causes & Initiatives", HeartHandshake], ["security", "Security", KeyRound]];

export default function NGOOrganization() {
  const [tab, setTab] = useTab(TABS);
  // Remounts Initiatives after causes are saved, so its cause list stays current.
  const [causesVersion, setCausesVersion] = useState(0);
  return (
    <>
      <PageHeader title="Organization & Causes" subtitle="Your profile, causes, initiatives and account security." />
      <Tabs tabs={TABS} active={tab} onSelect={setTab} label="Organization sections" />
      {tab === "profile" && <ProfileSection />}
      {tab === "causes" && <div className="space-y-6"><NGOCausesSection onSaved={() => setCausesVersion((v) => v + 1)} /><NGOInitiativesSection key={causesVersion} /></div>}
      {tab === "security" && <NGOSettings />}
    </>
  );
}
