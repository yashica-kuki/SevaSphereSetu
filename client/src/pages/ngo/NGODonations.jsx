import NGOAnalytics from "./NGOAnalytics";
import { Tabs, useTab } from "../../components/portal/Tabs";
import { PageHeader, Section, Notice } from "../../components/portal/ui";
import ServerGrid from "../../components/grid/ServerGrid";
import { dateCol, moneyCol, textCol, statusCol, plainCol } from "../../components/grid/cells";

const donationCols = [
  textCol("donationId", "Donation ID", { valueFormatter: (p) => (p.value ? p.value.slice(0, 8).toUpperCase() : ""), sortable: false, filter: false, minWidth: 130 }),
  textCol("donor", "Donor", { sortable: false, filter: false }),
  moneyCol("amount", "You receive"),
  moneyCol("gross", "Donor paid", { currencyField: "grossCurrency", hide: true }),
  moneyCol("platformFee", "Platform fee", { currencyField: "grossCurrency", hide: true }),
  moneyCol("feeTax", "Tax on fee", { currencyField: "grossCurrency", hide: true }),
  dateCol("createdAt", "Date"),
  plainCol("cause", "Cause", { flex: 1.4 }),
  statusCol("status", "Donation status"),
  plainCol("payoutStatus", "Payout", { cellRenderer: (p) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${/complete|paid/i.test(p.value) ? "bg-sage text-forest" : "bg-gold-soft text-gold-dark"}`}>{p.value}</span> }),
];
const payoutCols = [
  dateCol("createdAt", "Requested"),
  moneyCol("amount", "Amount"),
  statusCol("status", "Status"),
  textCol("reference", "Reference"),
  dateCol("processedAt", "Processed"),
];

const TABS = [["donations", "Donations received"], ["payouts", "Payout history"], ["insights", "Insights & Trends"]];

export default function NGODonations() {
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageHeader title="Donations & Insights" subtitle="Donations allocated to your organization. You only ever see your own, and anonymous donors are never identified." />
      <Notice tone="sandbox" className="mb-4">"You receive" is the net amount after the platform fee, shown in your payout currency. Use the column menu to show what the donor paid, the fee and the tax. Payouts are tracked here; actual transfers are out of scope.</Notice>
      <Tabs tabs={TABS} active={tab} onSelect={setTab} label="Donation sections" />
      {tab === "insights" ? <NGOAnalytics /> : <Section>{tab === "donations"
        ? <ServerGrid key="d" endpoint="/ngo/grids/donations" columns={donationCols} searchPlaceholder="Filter in columns using the header menu…" emptyMessage="No donations received yet." csv />
        : <ServerGrid key="p" endpoint="/ngo/grids/payouts" columns={payoutCols} searchPlaceholder="Search by reference…" emptyMessage="No payouts yet." />}</Section>}
    </>
  );
}
