
import { useQuery } from "@tanstack/react-query";
import { money, compactMoney } from "../../lib/format";
import {
  Wallet,
  HeartHandshake,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  IndianRupee,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { useAuth } from "../../context/AuthContext";
import OnboardingChecklist from "../../components/ngos/OnboardingChecklist";

const fetchDashboard = async () => {
  const response = await fetch("/api/dashboard/ngo", {
    method: "GET",
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to load NGO dashboard.");
  }

  return result.data;
};

const formatCurrency = (amount, currency = "INR") => money(amount || 0, currency);

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function StatCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-[#E4E6E3] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-[#5E6460]">{title}</p>
          <h3 className="mt-3 text-2xl font-bold text-[#094C3B]">
            {value}
          </h3>
          <p className="mt-2 text-xs text-[#7C827F]">{subtitle}</p>
        </div>

        <div className="rounded-xl bg-[#F4F6F4] p-3">
          <Icon size={21} className="text-[#1F7A5C]" />
        </div>
      </div>
    </div>
  );
}

function VerificationBadge({ status }) {
  const verified = status === "VERIFIED";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
        verified
          ? "bg-green-50 text-green-700"
          : "bg-amber-50 text-amber-700"
      }`}
    >
      {verified ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
      {status?.replaceAll("_", " ") || "PENDING"}
    </span>
  );
}

function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-lg bg-gray-200" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-32 rounded-2xl bg-gray-200" />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-gray-200" />
    </div>
  );
}

export default function NGOHome() {
  const { user } = useAuth();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["ngo-dashboard"],
    queryFn: fetchDashboard,
  });

  if (isLoading) {
    return <DashboardLoading />;
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-center gap-2 font-semibold text-red-700">
          <AlertCircle size={20} />
          Unable to load your dashboard
        </div>
        <p className="mt-2 text-sm text-red-600">{error.message}</p>
        <button
          onClick={() => refetch()}
          className="mt-4 rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Try again
        </button>
      </div>
    );
  }

  const ngo = data?.ngo;
  const overview = data?.overview || {};
  const monthlyTrend = data?.monthlyTrend || [];
  const recentDonations = data?.recentDonations || [];

  const ngoName =
    ngo?.organizationName ||
    user?.ngoProfile?.organizationName ||
    user?.name ||
    "Organization";

  return (
    <div className="space-y-8">
      {/* Welcome section */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold tracking-wide text-gold-dark">
            ORGANIZATION OVERVIEW
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#094C3B] sm:text-3xl">
            Welcome, {ngoName}
          </h1>

          <p className="mt-2 text-sm text-[#5E6460]">
            Here's an overview of your organization's activity on SevaSphere.
          </p>

          <p className="mt-2 text-sm text-[#5E6460]">
            {[ngo?.city, ngo?.state, ngo?.country].filter(Boolean).join(", ")}
          </p>
        </div>

        <VerificationBadge status={ngo?.status} />
      </section>

      <OnboardingChecklist />

      {/* Statistics */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#094C3B]">
            Your organization at a glance
          </h2>
          <p className="mt-1 text-sm text-[#5E6460]">
            Summary of your donation activity and payouts.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Allocations"
            value={overview.totalDonations || 0}
            subtitle="Donations allocated to your NGO"
            icon={HeartHandshake}
          />

          <StatCard
            title="Total Received"
            value={formatCurrency(overview.totalReceived, overview.currency)}
            subtitle="Completed allocations"
            icon={Wallet}
          />

          <StatCard
            title="Unique Donors"
            value={overview.donorCount || 0}
            subtitle="Distinct donor accounts"
            icon={Users}
          />

          <StatCard
            title="Pending Payouts"
            value={formatCurrency(overview.pendingPayoutAmount, overview.currency)}
            subtitle={`${overview.pendingPayoutCount || 0} payout requests`}
            icon={Clock}
          />
        </div>
      </section>

      {/* Monthly trend and payout summary */}
      <section className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-[#E4E6E3] bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-[#094C3B]">
                Donation Trend
              </h2>
              <p className="mt-1 text-sm text-[#5E6460]">
                Completed allocations over the last six months
              </p>
            </div>

            <div className="flex items-center gap-2 text-sm font-medium text-[#1F7A5C]">
              <TrendingUp size={17} />
              Monthly
            </div>
          </div>

          <div className="mt-6 h-64 w-full">
            {monthlyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlyTrend}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="donationGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#1F7A5C"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor="#1F7A5C"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E8ECE7"
                  />

                  <XAxis
                    dataKey="month"
                    tick={{ fill: "#7C827F", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    tickFormatter={(value) => compactMoney(value, overview.currency || "INR")}
                    tick={{ fill: "#7C827F", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={65}
                  />

                  <Tooltip
                    formatter={(value) => [
                      formatCurrency(value, overview.currency),
                      "Received",
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E4E6E3",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#1F7A5C"
                    strokeWidth={2.5}
                    fill="url(#donationGradient)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#7C827F]">
                No donation trend data available.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E6E3] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-[#094C3B]">
            Payout Summary
          </h2>
          <p className="mt-1 text-sm text-[#5E6460]">
            Your payout activity
          </p>

          <div className="mt-6 space-y-5">
            <div className="rounded-xl bg-[#F4F6F4] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#5E6460]">
                  Completed payouts
                </span>
                <CheckCircle2 size={18} className="text-green-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#094C3B]">
                {formatCurrency(overview.completedPayoutAmount, overview.currency)}
              </p>
              <p className="mt-1 text-xs text-[#7C827F]">
                {overview.completedPayoutCount || 0} completed transactions
              </p>
            </div>

            <div className="rounded-xl bg-[#FFF9D6] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#5E6460]">
                  Awaiting processing
                </span>
                <Clock size={18} className="text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#094C3B]">
                {formatCurrency(overview.pendingPayoutAmount, overview.currency)}
              </p>
              <p className="mt-1 text-xs text-[#7C827F]">
                {overview.pendingPayoutCount || 0} pending requests
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Recent donations */}
      <section className="overflow-hidden rounded-2xl border border-[#E4E6E3] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6E3] p-5">
          <div>
            <h2 className="font-bold text-[#094C3B]">
              Recent Donations
            </h2>
            <p className="mt-1 text-sm text-[#5E6460]">
              Latest allocations received by your organization
            </p>
          </div>

          <span className="flex items-center gap-1 text-xs font-medium text-[#5E6460]">
            Latest 6 <ArrowUpRight size={14} />
          </span>
        </div>

        {recentDonations.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F6F4]">
              <IndianRupee size={22} className="text-[#1F7A5C]" />
            </div>
            <h3 className="mt-4 font-semibold text-[#094C3B]">
              No donations yet
            </h3>
            <p className="mt-1 text-sm text-[#5E6460]">
              Your donation records will appear here when funds are allocated
              to your organization.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-[#F4F6F4] text-xs uppercase tracking-wide text-[#5E6460]">
                <tr>
                  <th className="px-5 py-4 font-semibold">Donor</th>
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Amount</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E4E6E3]">
                {recentDonations.map((donation) => (
                  <tr key={donation.id}>
                    <td className="px-5 py-4 font-medium text-[#094C3B]">
                      {donation.donorName}
                    </td>
                    <td className="px-5 py-4 text-[#5E6460]">
                      {formatDate(donation.date)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-[#094C3B]">
                      {formatCurrency(donation.amount, donation.currency)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-[#F4F6F4] px-3 py-1 text-xs font-semibold text-[#1F7A5C]">
                        {donation.status.replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
