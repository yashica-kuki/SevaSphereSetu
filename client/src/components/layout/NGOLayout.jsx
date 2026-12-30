import { LayoutDashboard, ShieldCheck, Building2, Wallet, FileText, CircleHelp } from "lucide-react";
import PortalShell from "../portal/PortalShell";
import { useAuth } from "../../context/AuthContext";

const navigation = [
  { label: "Overview", path: "/ngo/home", icon: LayoutDashboard },
  { label: "Verification & Docs", path: "/ngo/verification", icon: ShieldCheck },
  { label: "Organization & Causes", path: "/ngo/profile", icon: Building2 },
  { label: "Donations & Insights", path: "/ngo/donations", icon: Wallet },
  { label: "Impact Reports", path: "/ngo/impact-reports", icon: FileText },
];

const helpLink = { label: "Need help?", path: "/ngo/contact", icon: CircleHelp };

export default function NGOLayout() {
  const { user } = useAuth();

  return (
    <PortalShell
      brandBadge="NGO"
      portalLabel="Organization portal"
      navigation={navigation}
      subtitle="Manage your organization and impact"
      displayName={user?.ngoProfile?.organizationName}
      helpLink={helpLink}
    />
  );
}
