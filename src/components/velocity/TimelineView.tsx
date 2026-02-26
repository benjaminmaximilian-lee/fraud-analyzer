import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import {
  ArrowUpDown,
  ShieldAlert,
} from 'lucide-react';
import type { TransactionWithFlags, FilterState } from '../../types';
import { STATUS_COLORS, SEVERITY_COLORS } from '../../constants';
import { FilterPanel } from '../anomaly/FilterPanel';
import { useFilteredTransactions } from '../../hooks/useFilteredTransactions';

interface TimelineViewProps {
  transactions: TransactionWithFlags[];
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
}

type SortKey = 'timestamp' | 'amount' | 'status' | 'flags';
type SortDir = 'asc' | 'desc';

export function TimelineView({ transactions, filters, onFiltersChange }: TimelineViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const { filtered, flaggedCount } = useFilteredTransactions(transactions, filters);

  // Heatmap data: hours (X) × 5-min blocks (Y)
  const heatmapData = useMemo(() => {
    if (filtered.length === 0) return { cells: [], hours: [], maxCount: 0 };

    const times = filtered.map((t) => new Date(t.timestamp));
    const minHour = Math.min(...times.map((d) => d.getUTCHours()));
    const maxHour = Math.max(...times.map((d) => d.getUTCHours()));
    const hours = Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);
    const blocks = Array.from({ length: 12 }, (_, i) => i * 5); // 0, 5, 10, ..., 55

    const countMap: Record<string, number> = {};
    let maxCount = 0;
    for (const t of times) {
      const h = t.getUTCHours();
      const m = Math.floor(t.getUTCMinutes() / 5) * 5;
      const key = `${h}-${m}`;
      countMap[key] = (countMap[key] || 0) + 1;
      if (countMap[key] > maxCount) maxCount = countMap[key];
    }

    const cells: { hour: number; block: number; count: number; key: string }[] = [];
    for (const h of hours) {
      for (const b of blocks) {
        const key = `${h}-${b}`;
        cells.push({ hour: h, block: b, count: countMap[key] || 0, key });
      }
    }

    return { cells, hours, maxCount };
  }, [filtered]);

  // Area chart: per-minute volume stacked by status
  const areaData = useMemo(() => {
    if (filtered.length === 0) return { data: [], spikes: [] };

    const minuteBuckets: Record<string, { approved: number; declined: number; pending: number; total: number }> = {};
    for (const t of filtered) {
      const d = new Date(t.timestamp);
      const key = `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
      if (!minuteBuckets[key]) minuteBuckets[key] = { approved: 0, declined: 0, pending: 0, total: 0 };
      minuteBuckets[key][t.status]++;
      minuteBuckets[key].total++;
    }

    const data = Object.entries(minuteBuckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, counts]) => ({ time, ...counts }));

    // Detect spikes (> mean + 2*std)
    const totals = data.map((d) => d.total);
    const mean = totals.reduce((s, v) => s + v, 0) / totals.length;
    const std = Math.sqrt(totals.reduce((s, v) => s + (v - mean) ** 2, 0) / totals.length);
    const threshold = mean + 2 * std;
    const spikes = data.filter((d) => d.total >= threshold).map((d) => d.time);

    return { data, spikes };
  }, [filtered]);

  // Sorted table data
  const sortedTable = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'timestamp':
          cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
          break;
        case 'amount':
          cmp = a.amount - b.amount;
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
        case 'flags':
          cmp = a.flags.length - b.flags.length;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir(key === 'flags' ? 'desc' : 'asc');
    }
  };

  const heatmapColor = (count: number) => {
    if (count === 0) return '#f1f5f9';
    const max = heatmapData.maxCount || 1;
    const intensity = count / max;
    if (intensity > 0.7) return '#dc2626';
    if (intensity > 0.4) return '#f59e0b';
    if (intensity > 0.15) return '#3b82f6';
    return '#93c5fd';
  };

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Activity Timeline</h2>

      <FilterPanel
        filters={filters}
        onFiltersChange={onFiltersChange}
        allTransactions={transactions}
        filteredCount={filtered.length}
        flaggedCount={flaggedCount}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Heatmap */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-1">Activity Heatmap</h3>
          <p className="text-xs text-slate-400 mb-4">
            Rows = 5-min blocks, Columns = hours (UTC). Brighter = more transactions.
          </p>
          <div className="overflow-x-auto">
            <div className="inline-block">
              {/* Hour headers */}
              <div className="flex ml-10">
                {heatmapData.hours.map((h) => (
                  <div
                    key={h}
                    className="text-[10px] text-slate-400 text-center"
                    style={{ width: 36 }}
                  >
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
              </div>
              {/* Grid */}
              {Array.from({ length: 12 }, (_, bi) => bi * 5).map((block) => (
                <div key={block} className="flex items-center">
                  <div className="w-10 text-[10px] text-slate-400 text-right pr-2">
                    :{String(block).padStart(2, '0')}
                  </div>
                  {heatmapData.hours.map((h) => {
                    const cell = heatmapData.cells.find(
                      (c) => c.hour === h && c.block === block
                    );
                    const count = cell?.count || 0;
                    return (
                      <div
                        key={`${h}-${block}`}
                        className="rounded-sm border border-white"
                        style={{
                          width: 32,
                          height: 20,
                          backgroundColor: heatmapColor(count),
                        }}
                        title={`${String(h).padStart(2, '0')}:${String(block).padStart(2, '0')} — ${count} txns`}
                      />
                    );
                  })}
                </div>
              ))}
              {/* Legend */}
              <div className="flex items-center gap-2 mt-3 ml-10">
                <span className="text-[10px] text-slate-400">Less</span>
                {['#f1f5f9', '#93c5fd', '#3b82f6', '#f59e0b', '#dc2626'].map((c) => (
                  <div
                    key={c}
                    className="w-4 h-3 rounded-sm"
                    style={{ backgroundColor: c }}
                  />
                ))}
                <span className="text-[10px] text-slate-400">More</span>
              </div>
            </div>
          </div>
        </div>

        {/* Stacked area chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-1">Volume Per Minute</h3>
          <p className="text-xs text-slate-400 mb-4">
            Stacked by status. Red lines mark detected spikes.
          </p>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={areaData.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 10 }}
                interval="preserveStartEnd"
              />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                content={({ payload, label }) => {
                  if (!payload?.length) return null;
                  return (
                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-lg text-xs">
                      <p className="font-bold text-slate-700 mb-1">{label} UTC</p>
                      {payload.map((p) => (
                        <div key={p.dataKey as string} className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="capitalize">{p.dataKey as string}: {p.value}</span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="approved"
                stackId="1"
                stroke={STATUS_COLORS.approved}
                fill={STATUS_COLORS.approved}
                fillOpacity={0.6}
              />
              <Area
                type="monotone"
                dataKey="declined"
                stackId="1"
                stroke={STATUS_COLORS.declined}
                fill={STATUS_COLORS.declined}
                fillOpacity={0.6}
              />
              <Area
                type="monotone"
                dataKey="pending"
                stackId="1"
                stroke={STATUS_COLORS.pending}
                fill={STATUS_COLORS.pending}
                fillOpacity={0.6}
              />
              {areaData.spikes.map((time) => (
                <ReferenceLine
                  key={time}
                  x={time}
                  stroke="#dc2626"
                  strokeDasharray="4 2"
                  strokeWidth={1.5}
                  label={{
                    value: 'SPIKE',
                    position: 'top',
                    fill: '#dc2626',
                    fontSize: 9,
                  }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Transaction table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">
            Transaction Log ({filtered.length})
          </h3>
        </div>
        <div className="max-h-[400px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-50 z-10">
              <tr className="text-left text-slate-500 uppercase tracking-wider">
                <SortHeader label="Time" sortKey="timestamp" current={sortKey} dir={sortDir} onSort={toggleSort} />
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Card</th>
                <SortHeader label="Amount" sortKey="amount" current={sortKey} dir={sortDir} onSort={toggleSort} />
                <SortHeader label="Status" sortKey="status" current={sortKey} dir={sortDir} onSort={toggleSort} />
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">IP</th>
                <th className="px-3 py-2">Countries</th>
                <SortHeader label="Flags" sortKey="flags" current={sortKey} dir={sortDir} onSort={toggleSort} />
              </tr>
            </thead>
            <tbody>
              {sortedTable.slice(0, 200).map((t) => (
                <tr
                  key={t.id}
                  className={`border-b border-slate-50 ${
                    t.flags.length > 0
                      ? 'bg-danger-50/40 hover:bg-danger-50/70'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-4 py-2 font-mono">
                    {format(new Date(t.timestamp), 'HH:mm:ss')}
                  </td>
                  <td className="px-3 py-2 text-slate-400">{t.id}</td>
                  <td className="px-3 py-2 font-mono truncate max-w-[100px]">
                    {t.cardFingerprint.slice(5, 13)}
                  </td>
                  <td className="px-3 py-2 text-right">${t.amount.toFixed(2)}</td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: STATUS_COLORS[t.status] }}
                      />
                      {t.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 truncate max-w-[140px] text-slate-500">{t.email}</td>
                  <td className="px-3 py-2 font-mono text-slate-500">{t.ipAddress}</td>
                  <td className="px-3 py-2 text-slate-500">
                    {t.cardIssuingCountry}→{t.transactionCountry}→{t.shippingCountry}
                  </td>
                  <td className="px-4 py-2">
                    {t.flags.length > 0 && (
                      <div className="flex items-center gap-1">
                        {t.flags.map((f, i) => (
                          <span
                            key={i}
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: SEVERITY_COLORS[f.severity] }}
                            title={f.description}
                          />
                        ))}
                        <ShieldAlert size={10} className="text-danger-500 ml-0.5" />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length > 200 && (
            <div className="py-3 text-center text-xs text-slate-400">
              Showing first 200 of {filtered.length} transactions. Use filters to narrow down.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SortHeader({
  label,
  sortKey,
  current,
  dir,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  current: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
}) {
  const isActive = current === sortKey;
  return (
    <th
      className="px-4 py-2 cursor-pointer select-none hover:text-slate-700"
      onClick={() => onSort(sortKey)}
    >
      <span className="flex items-center gap-1">
        {label}
        <ArrowUpDown
          size={10}
          className={isActive ? 'text-primary-500' : 'text-slate-300'}
        />
        {isActive && (
          <span className="text-[9px] text-primary-500">{dir === 'asc' ? '↑' : '↓'}</span>
        )}
      </span>
    </th>
  );
}
