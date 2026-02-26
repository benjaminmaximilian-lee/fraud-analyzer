import { format } from 'date-fns';
import {
  CreditCard,
  Mail,
  Globe,
  Cpu,
  ShieldAlert,
  TrendingUp,
  DollarSign,
  BarChart3,
  CheckCircle,
  XCircle,
  Clock,
} from 'lucide-react';
import type { DatasetSummary, TransactionWithFlags, FilterState } from '../../types';
import { STATUS_COLORS } from '../../constants';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

interface SummaryOverviewProps {
  summary: DatasetSummary;
  flaggedTransactions: TransactionWithFlags[];
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
}

function MetricCard({
  icon,
  label,
  value,
  subtext,
  color = 'text-slate-700',
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtext?: string;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3 shadow-sm">
      <div className={`p-2 rounded-lg bg-slate-50 ${color}`}>{icon}</div>
      <div>
        <p className="text-xs text-slate-500 font-medium">{label}</p>
        <p className="text-xl font-bold text-slate-900">{value}</p>
        {subtext && <p className="text-xs text-slate-400 mt-0.5">{subtext}</p>}
      </div>
    </div>
  );
}

export function SummaryOverview({ summary, flaggedTransactions }: SummaryOverviewProps) {
  const statusData = [
    { name: 'Approved', value: summary.approvalRate, color: STATUS_COLORS.approved },
    { name: 'Declined', value: summary.declineRate, color: STATUS_COLORS.declined },
    { name: 'Pending', value: summary.pendingRate, color: STATUS_COLORS.pending },
  ].filter((d) => d.value > 0);

  const flaggedCount = summary.totalFlagged;
  const flagRate = ((flaggedCount / summary.totalTransactions) * 100).toFixed(1);

  // Anomaly type breakdown
  const anomalyBreakdown: Record<string, number> = {};
  for (const t of flaggedTransactions) {
    for (const f of t.flags) {
      anomalyBreakdown[f.type] = (anomalyBreakdown[f.type] || 0) + 1;
    }
  }
  const anomalyChartData = Object.entries(anomalyBreakdown).map(([type, count]) => ({
    type: type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    count,
  }));

  const formatDate = (iso: string) => {
    try {
      return format(new Date(iso), 'MMM d, yyyy HH:mm');
    } catch {
      return iso;
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Dataset Overview</h2>
        <p className="text-sm text-slate-500">
          {formatDate(summary.dateRange.start)} — {formatDate(summary.dateRange.end)}
        </p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        <MetricCard
          icon={<BarChart3 size={20} />}
          label="Total Transactions"
          value={summary.totalTransactions.toLocaleString()}
        />
        <MetricCard
          icon={<DollarSign size={20} />}
          label="Total Amount"
          value={`$${summary.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtext={`Avg: $${summary.avgAmount.toFixed(2)}`}
        />
        <MetricCard
          icon={<CreditCard size={20} />}
          label="Unique Cards"
          value={summary.uniqueCards}
        />
        <MetricCard
          icon={<Mail size={20} />}
          label="Unique Emails"
          value={summary.uniqueEmails}
        />
        <MetricCard
          icon={<Globe size={20} />}
          label="Unique IPs"
          value={summary.uniqueIPs}
        />
        <MetricCard
          icon={<Cpu size={20} />}
          label="Unique Devices"
          value={summary.uniqueDevices}
        />
        <MetricCard
          icon={<CheckCircle size={20} />}
          label="Approval Rate"
          value={`${summary.approvalRate.toFixed(1)}%`}
          color="text-success-600"
        />
        <MetricCard
          icon={<XCircle size={20} />}
          label="Decline Rate"
          value={`${summary.declineRate.toFixed(1)}%`}
          color="text-danger-600"
        />
        <MetricCard
          icon={<Clock size={20} />}
          label="Pending"
          value={`${summary.pendingRate.toFixed(1)}%`}
          color="text-warning-600"
        />
        <MetricCard
          icon={<ShieldAlert size={20} />}
          label="Flagged"
          value={flaggedCount}
          subtext={`${flagRate}% of transactions`}
          color="text-danger-600"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status breakdown pie */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Transaction Status</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${Number(value).toFixed(1)}%`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-4 mt-2">
            {statusData.map((entry) => (
              <div key={entry.name} className="flex items-center gap-1.5 text-xs">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                <span className="text-slate-600">{entry.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top countries — card issuing + shipping */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">
            <TrendingUp size={16} className="inline mr-1.5" />
            Countries (Issuing / Shipping)
          </h3>
          {(() => {
            const issuingCounts: Record<string, number> = {};
            const shippingCounts: Record<string, number> = {};
            for (const t of flaggedTransactions) {
              const ic = t.cardIssuingCountry || 'Unknown';
              const sc = t.shippingCountry || 'Unknown';
              issuingCounts[ic] = (issuingCounts[ic] || 0) + 1;
              shippingCounts[sc] = (shippingCounts[sc] || 0) + 1;
            }
            const allCountries = new Set([...Object.keys(issuingCounts), ...Object.keys(shippingCounts)]);
            const merged = Array.from(allCountries)
              .map((c) => ({
                country: c,
                issuing: issuingCounts[c] || 0,
                shipping: shippingCounts[c] || 0,
              }))
              .sort((a, b) => b.issuing + b.shipping - (a.issuing + a.shipping))
              .slice(0, 6);
            const total = flaggedTransactions.length;

            return (
              <div className="space-y-2.5">
                {merged.map(({ country, issuing, shipping }) => {
                  const issuePct = (issuing / total) * 100;
                  const shipPct = (shipping / total) * 100;
                  return (
                    <div key={country}>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-700 font-medium">{country}</span>
                        <span className="text-slate-500 text-xs">
                          {issuing > 0 && <span>Issued: {issuing} ({issuePct.toFixed(0)}%)</span>}
                          {issuing > 0 && shipping > 0 && <span className="mx-1">·</span>}
                          {shipping > 0 && <span>Shipped: {shipping} ({shipPct.toFixed(0)}%)</span>}
                        </span>
                      </div>
                      <div className="flex gap-0.5 mt-1">
                        <div className="h-2 rounded-l-full bg-primary-500 transition-all" style={{ width: `${issuePct}%` }} />
                        <div className="h-2 rounded-r-full bg-primary-200 transition-all" style={{ width: `${shipPct}%` }} />
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-2">
                  <div className="flex items-center gap-1"><div className="w-3 h-2 rounded bg-primary-500" /> Issuing</div>
                  <div className="flex items-center gap-1"><div className="w-3 h-2 rounded bg-primary-200" /> Shipping</div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Anomaly breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">
            <ShieldAlert size={16} className="inline mr-1.5 text-danger-500" />
            Anomaly Breakdown
          </h3>
          {anomalyChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={anomalyChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis dataKey="type" type="category" tick={{ fontSize: 11 }} width={120} />
                <Tooltip />
                <Bar dataKey="count" fill="#ef4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-slate-400 text-center py-8">No anomalies detected</p>
          )}
        </div>
      </div>
    </div>
  );
}
