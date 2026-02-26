import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
  Cell,
} from 'recharts';
import {
  X,
  CreditCard,
  Mail,
  Globe,
  Cpu,
  ShieldAlert,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { TransactionWithFlags, FilterState } from '../../types';
import { STATUS_COLORS, SEVERITY_COLORS } from '../../constants';
import { FilterPanel } from '../anomaly/FilterPanel';
import { useFilteredTransactions } from '../../hooks/useFilteredTransactions';

interface CardVelocityViewProps {
  transactions: TransactionWithFlags[];
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
}

interface CardGroup {
  card: string;
  bin: string;
  lastFour: string;
  count: number;
  totalAmount: number;
  approvedCount: number;
  declinedCount: number;
  pendingCount: number;
  flagCount: number;
  maxSeverity: string;
  transactions: TransactionWithFlags[];
}

function getBarColor(count: number): string {
  if (count >= 6) return '#dc2626';
  if (count >= 3) return '#f59e0b';
  return '#22c55e';
}

export function CardVelocityView({ transactions, filters, onFiltersChange }: CardVelocityViewProps) {
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const { filtered, flaggedCount } = useFilteredTransactions(transactions, filters);

  const cardGroups = useMemo(() => {
    const groups: Record<string, CardGroup> = {};
    for (const t of filtered) {
      if (!groups[t.cardFingerprint]) {
        groups[t.cardFingerprint] = {
          card: t.cardFingerprint,
          bin: t.bin,
          lastFour: t.lastFour,
          count: 0,
          totalAmount: 0,
          approvedCount: 0,
          declinedCount: 0,
          pendingCount: 0,
          flagCount: 0,
          maxSeverity: '',
          transactions: [],
        };
      }
      const g = groups[t.cardFingerprint];
      g.count++;
      g.totalAmount += t.amount;
      if (t.status === 'approved') g.approvedCount++;
      else if (t.status === 'declined') g.declinedCount++;
      else g.pendingCount++;
      if (t.flags.length > 0) g.flagCount += t.flags.length;
      for (const f of t.flags) {
        const order = ['critical', 'high', 'medium', 'low'];
        if (!g.maxSeverity || order.indexOf(f.severity) < order.indexOf(g.maxSeverity)) {
          g.maxSeverity = f.severity;
        }
      }
      g.transactions.push(t);
    }
    return Object.values(groups)
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);
  }, [filtered]);

  const selectedGroup = useMemo(
    () => cardGroups.find((g) => g.card === selectedCard) || null,
    [cardGroups, selectedCard]
  );

  const chartData = cardGroups.map((g) => ({
    card: `${g.card.slice(5, 13)}...`,
    fullCard: g.card,
    count: g.count,
    fill: getBarColor(g.count),
  }));

  const scatterData = useMemo(() => {
    if (!selectedGroup) return [];
    return selectedGroup.transactions.map((t) => ({
      time: new Date(t.timestamp).getTime(),
      amount: t.amount,
      status: t.status,
      id: t.id,
    }));
  }, [selectedGroup]);

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Card Velocity Analysis</h2>

      <FilterPanel
        filters={filters}
        onFiltersChange={onFiltersChange}
        allTransactions={transactions}
        filteredCount={filtered.length}
        flaggedCount={flaggedCount}
      />

      <div className="flex gap-4">
        {/* Main chart area */}
        <div className={`${selectedCard ? 'w-1/2' : 'w-full'} transition-all duration-300`}>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-1">
              Top 20 Cards by Transaction Frequency
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Click a bar to inspect card details
            </p>
            <div className="flex gap-3 mb-3">
              <Legend color="#22c55e" label="1–2 txns (normal)" />
              <Legend color="#f59e0b" label="3–5 txns (suspicious)" />
              <Legend color="#dc2626" label="6+ txns (high risk)" />
            </div>
            <ResponsiveContainer width="100%" height={Math.max(400, cardGroups.length * 32)}>
              <BarChart data={chartData} layout="vertical" margin={{ left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis
                  dataKey="card"
                  type="category"
                  tick={{ fontSize: 11 }}
                  width={100}
                />
                <Tooltip
                  content={({ payload }) => {
                    if (!payload?.[0]) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-lg text-xs">
                        <p className="font-mono font-bold">{d.fullCard}</p>
                        <p className="text-slate-600">{d.count} transactions</p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(_data, index) => {
                    const entry = chartData[index];
                    if (entry) {
                      setSelectedCard(
                        selectedCard === entry.fullCard ? null : entry.fullCard
                      );
                    }
                  }}
                >
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.fill}
                      stroke={entry.fullCard === selectedCard ? '#1e293b' : 'transparent'}
                      strokeWidth={2}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Detail panel */}
        <AnimatePresence>
          {selectedCard && selectedGroup && (
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              className="w-1/2"
            >
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                {/* Panel header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <CreditCard size={16} className="text-slate-500" />
                      <span className="text-sm font-mono font-bold text-slate-900">
                        {selectedGroup.card}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      BIN: {selectedGroup.bin} | Last 4: {selectedGroup.lastFour}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedCard(null)}
                    className="p-1 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <X size={18} className="text-slate-400" />
                  </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-px bg-slate-100">
                  <Stat label="Transactions" value={selectedGroup.count} />
                  <Stat
                    label="Total Amount"
                    value={`$${selectedGroup.totalAmount.toFixed(2)}`}
                  />
                  <Stat
                    label="Approval Rate"
                    value={`${((selectedGroup.approvedCount / selectedGroup.count) * 100).toFixed(0)}%`}
                  />
                </div>

                {/* Flags */}
                {selectedGroup.flagCount > 0 && (
                  <div className="px-5 py-3 bg-danger-50 border-b border-danger-100">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-danger-700 mb-1">
                      <ShieldAlert size={14} />
                      Anomaly Flags
                    </div>
                    {(() => {
                      const seen = new Set<string>();
                      return selectedGroup.transactions
                        .flatMap((t) => t.flags)
                        .filter((f) => {
                          const key = `${f.type}-${f.entity}`;
                          if (seen.has(key)) return false;
                          seen.add(key);
                          return true;
                        })
                        .map((f, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs text-danger-600 mt-1">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: SEVERITY_COLORS[f.severity] }}
                            />
                            {f.description}
                          </div>
                        ));
                    })()}
                  </div>
                )}

                {/* Scatter plot */}
                <div className="px-5 py-4 border-b border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-600 mb-3">
                    Transaction Timeline
                  </h4>
                  <ResponsiveContainer width="100%" height={160}>
                    <ScatterChart margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="time"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tickFormatter={(v) => format(new Date(v), 'HH:mm')}
                        tick={{ fontSize: 10 }}
                      />
                      <YAxis dataKey="amount" tick={{ fontSize: 10 }} />
                      <ZAxis range={[60, 60]} />
                      <Tooltip
                        content={({ payload }) => {
                          if (!payload?.[0]) return null;
                          const d = payload[0].payload;
                          return (
                            <div className="bg-white border rounded-lg p-2 shadow-lg text-xs">
                              <p>{format(new Date(d.time), 'HH:mm:ss')}</p>
                              <p>${d.amount.toFixed(2)} — {d.status}</p>
                            </div>
                          );
                        }}
                      />
                      <Scatter data={scatterData}>
                        {scatterData.map((d, i) => (
                          <Cell key={i} fill={STATUS_COLORS[d.status]} />
                        ))}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>

                {/* Associated entities */}
                <div className="px-5 py-3 border-b border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-600 mb-2">
                    Associated Entities
                  </h4>
                  <EntityList
                    icon={<Mail size={12} />}
                    label="Emails"
                    items={[...new Set(selectedGroup.transactions.map((t) => t.email))]}
                  />
                  <EntityList
                    icon={<Globe size={12} />}
                    label="IPs"
                    items={[...new Set(selectedGroup.transactions.map((t) => t.ipAddress))]}
                  />
                  <EntityList
                    icon={<Cpu size={12} />}
                    label="Devices"
                    items={[...new Set(selectedGroup.transactions.map((t) => t.deviceFingerprint))]}
                  />
                </div>

                {/* Transaction list */}
                <div className="px-5 py-3 max-h-[300px] overflow-y-auto">
                  <h4 className="text-xs font-semibold text-slate-600 mb-2">
                    All Transactions
                  </h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-400 border-b border-slate-100">
                        <th className="pb-1.5 pr-2">Time</th>
                        <th className="pb-1.5 pr-2">Amount</th>
                        <th className="pb-1.5 pr-2">Status</th>
                        <th className="pb-1.5">Gap</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedGroup.transactions.map((t, i) => {
                        const prev = i > 0 ? selectedGroup.transactions[i - 1] : null;
                        const gap = prev
                          ? Math.round(
                              (new Date(t.timestamp).getTime() -
                                new Date(prev.timestamp).getTime()) /
                                1000
                            )
                          : null;
                        return (
                          <tr
                            key={t.id}
                            className={`border-b border-slate-50 ${
                              t.flags.length > 0 ? 'bg-danger-50/50' : ''
                            }`}
                          >
                            <td className="py-1.5 pr-2 font-mono">
                              {format(new Date(t.timestamp), 'HH:mm:ss')}
                            </td>
                            <td className="py-1.5 pr-2">${t.amount.toFixed(2)}</td>
                            <td className="py-1.5 pr-2">
                              <span
                                className="inline-block w-2 h-2 rounded-full mr-1"
                                style={{ backgroundColor: STATUS_COLORS[t.status] }}
                              />
                              {t.status}
                            </td>
                            <td className="py-1.5 text-slate-400">
                              {gap !== null
                                ? gap < 60
                                  ? `${gap}s`
                                  : `${Math.floor(gap / 60)}m ${gap % 60}s`
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white px-4 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-slate-500">
      <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
      {label}
    </div>
  );
}

function EntityList({
  icon,
  label,
  items,
}: {
  icon: React.ReactNode;
  label: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="mb-2">
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1">
        {icon} {label} ({items.length})
      </div>
      <div className="flex flex-wrap gap-1">
        {items.map((item) => (
          <span
            key={item}
            className="text-[11px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
