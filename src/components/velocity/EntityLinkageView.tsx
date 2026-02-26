import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Globe,
  Cpu,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  CreditCard,
} from 'lucide-react';
import type { TransactionWithFlags, FilterState } from '../../types';
import { SEVERITY_COLORS, STATUS_COLORS, ANOMALY_LABELS } from '../../constants';
import { FilterPanel } from '../anomaly/FilterPanel';
import { useFilteredTransactions } from '../../hooks/useFilteredTransactions';

interface EntityLinkageViewProps {
  transactions: TransactionWithFlags[];
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
}

type EntityTab = 'email' | 'ip' | 'device';

interface EntityRow {
  entity: string;
  uniqueCards: number;
  transactionCount: number;
  totalAmount: number;
  approvedCount: number;
  declinedCount: number;
  timeSpanMinutes: number;
  maxSeverity: string;
  flagTypes: string[];
  transactions: TransactionWithFlags[];
}

const TAB_CONFIG: Record<EntityTab, { label: string; icon: React.ReactNode; extractor: (t: TransactionWithFlags) => string }> = {
  email: { label: 'By Email', icon: <Mail size={16} />, extractor: (t) => t.email },
  ip: { label: 'By IP', icon: <Globe size={16} />, extractor: (t) => t.ipAddress },
  device: { label: 'By Device', icon: <Cpu size={16} />, extractor: (t) => t.deviceFingerprint },
};

export function EntityLinkageView({ transactions, filters, onFiltersChange }: EntityLinkageViewProps) {
  const [activeTab, setActiveTab] = useState<EntityTab>('ip');
  const [expandedEntity, setExpandedEntity] = useState<string | null>(null);
  const { filtered, flaggedCount } = useFilteredTransactions(transactions, filters);

  const entityRows = useMemo(() => {
    const { extractor } = TAB_CONFIG[activeTab];
    const groups: Record<string, TransactionWithFlags[]> = {};
    for (const t of filtered) {
      const key = extractor(t);
      if (!key) continue;
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    }

    const rows: EntityRow[] = Object.entries(groups).map(([entity, txns]) => {
      const sorted = [...txns].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
      const uniqueCards = new Set(txns.map((t) => t.cardFingerprint)).size;
      const approved = txns.filter((t) => t.status === 'approved').length;
      const declined = txns.filter((t) => t.status === 'declined').length;
      const total = txns.reduce((s, t) => s + t.amount, 0);
      const timeSpan =
        sorted.length > 1
          ? (new Date(sorted[sorted.length - 1].timestamp).getTime() -
              new Date(sorted[0].timestamp).getTime()) /
            60000
          : 0;

      let maxSeverity = '';
      const flagTypes = new Set<string>();
      const severityOrder = ['critical', 'high', 'medium', 'low'];
      for (const t of txns) {
        for (const f of t.flags) {
          flagTypes.add(f.type);
          if (!maxSeverity || severityOrder.indexOf(f.severity) < severityOrder.indexOf(maxSeverity)) {
            maxSeverity = f.severity;
          }
        }
      }

      return {
        entity,
        uniqueCards,
        transactionCount: txns.length,
        totalAmount: total,
        approvedCount: approved,
        declinedCount: declined,
        timeSpanMinutes: timeSpan,
        maxSeverity,
        flagTypes: Array.from(flagTypes),
        transactions: sorted,
      };
    });

    // Sort by risk: most unique cards first, then most transactions
    return rows.sort((a, b) => {
      if (a.maxSeverity && !b.maxSeverity) return -1;
      if (!a.maxSeverity && b.maxSeverity) return 1;
      if (b.uniqueCards !== a.uniqueCards) return b.uniqueCards - a.uniqueCards;
      return b.transactionCount - a.transactionCount;
    });
  }, [filtered, activeTab]);

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Entity Linkage Analysis</h2>

      <FilterPanel
        filters={filters}
        onFiltersChange={onFiltersChange}
        allTransactions={transactions}
        filteredCount={filtered.length}
        flaggedCount={flaggedCount}
      />

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-lg p-1 w-fit">
        {(Object.keys(TAB_CONFIG) as EntityTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setExpandedEntity(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 text-sm rounded-md cursor-pointer transition-colors ${
              activeTab === tab
                ? 'bg-white text-slate-900 font-semibold shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {TAB_CONFIG[tab].icon}
            {TAB_CONFIG[tab].label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wider">
              <th className="px-5 py-3 w-8"></th>
              <th className="px-5 py-3">Entity</th>
              <th className="px-3 py-3 text-center">Cards</th>
              <th className="px-3 py-3 text-center">Txns</th>
              <th className="px-3 py-3 text-right">Amount</th>
              <th className="px-3 py-3 text-center">Approved</th>
              <th className="px-3 py-3 text-center">Declined</th>
              <th className="px-3 py-3 text-right">Timespan</th>
              <th className="px-5 py-3">Flags</th>
            </tr>
          </thead>
          <tbody>
            {entityRows.map((row) => {
              const isExpanded = expandedEntity === row.entity;
              const isSuspicious = row.uniqueCards >= 3 || row.maxSeverity;
              return (
                <EntityRowComponent
                  key={row.entity}
                  row={row}
                  isExpanded={isExpanded}
                  isSuspicious={!!isSuspicious}
                  onToggle={() =>
                    setExpandedEntity(isExpanded ? null : row.entity)
                  }
                />
              );
            })}
          </tbody>
        </table>
        {entityRows.length === 0 && (
          <div className="py-12 text-center text-sm text-slate-400">
            No entities match current filters
          </div>
        )}
      </div>
    </div>
  );
}

function EntityRowComponent({
  row,
  isExpanded,
  isSuspicious,
  onToggle,
}: {
  row: EntityRow;
  isExpanded: boolean;
  isSuspicious: boolean;
  onToggle: () => void;
}) {
  const timeLabel =
    row.timeSpanMinutes < 1
      ? '<1 min'
      : row.timeSpanMinutes < 60
        ? `${Math.round(row.timeSpanMinutes)} min`
        : `${(row.timeSpanMinutes / 60).toFixed(1)} hrs`;

  return (
    <>
      <tr
        onClick={onToggle}
        className={`border-b border-slate-100 cursor-pointer transition-colors ${
          isSuspicious ? 'bg-danger-50/30 hover:bg-danger-50/60' : 'hover:bg-slate-50'
        } ${isExpanded ? 'bg-primary-50/30' : ''}`}
      >
        <td className="px-5 py-3">
          {isExpanded ? (
            <ChevronDown size={14} className="text-slate-400" />
          ) : (
            <ChevronRight size={14} className="text-slate-400" />
          )}
        </td>
        <td className="px-5 py-3 font-mono text-xs truncate max-w-[250px]">{row.entity}</td>
        <td className="px-3 py-3 text-center">
          <span
            className={`inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-full text-xs font-bold ${
              row.uniqueCards >= 5
                ? 'bg-danger-100 text-danger-700'
                : row.uniqueCards >= 3
                  ? 'bg-warning-100 text-warning-700'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {row.uniqueCards}
          </span>
        </td>
        <td className="px-3 py-3 text-center text-slate-700">{row.transactionCount}</td>
        <td className="px-3 py-3 text-right text-slate-700">${row.totalAmount.toFixed(2)}</td>
        <td className="px-3 py-3 text-center text-success-600">{row.approvedCount}</td>
        <td className="px-3 py-3 text-center text-danger-600">{row.declinedCount}</td>
        <td className="px-3 py-3 text-right text-slate-500 text-xs">{timeLabel}</td>
        <td className="px-5 py-3">
          <div className="flex items-center gap-1.5">
            {row.maxSeverity && (
              <span
                className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${SEVERITY_COLORS[row.maxSeverity]}15`,
                  color: SEVERITY_COLORS[row.maxSeverity],
                }}
              >
                <ShieldAlert size={10} />
                {row.maxSeverity}
              </span>
            )}
            {row.flagTypes.map((ft) => (
              <span key={ft} className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                {ANOMALY_LABELS[ft] || ft}
              </span>
            ))}
          </div>
        </td>
      </tr>

      {/* Expanded detail */}
      <AnimatePresence>
        {isExpanded && (
          <tr>
            <td colSpan={9} className="px-0 py-0">
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-8 py-4 bg-slate-50 border-b border-slate-200">
                  <h4 className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                    <CreditCard size={12} />
                    Cards & Transactions
                  </h4>

                  {/* Group by card within entity */}
                  {(() => {
                    const byCard: Record<string, TransactionWithFlags[]> = {};
                    for (const t of row.transactions) {
                      if (!byCard[t.cardFingerprint]) byCard[t.cardFingerprint] = [];
                      byCard[t.cardFingerprint].push(t);
                    }
                    return Object.entries(byCard).map(([card, txns]) => (
                      <div key={card} className="mb-3">
                        <p className="text-xs font-mono text-slate-500 mb-1">
                          {card}{' '}
                          <span className="text-slate-400">
                            ({txns.length} txns, ${txns.reduce((s, t) => s + t.amount, 0).toFixed(2)})
                          </span>
                        </p>
                        <div className="ml-4 space-y-0.5">
                          {txns.map((t) => (
                            <div
                              key={t.id}
                              className={`flex items-center gap-3 text-xs py-0.5 ${
                                t.flags.length > 0 ? 'text-danger-700' : 'text-slate-600'
                              }`}
                            >
                              <span className="font-mono w-16">
                                {format(new Date(t.timestamp), 'HH:mm:ss')}
                              </span>
                              <span className="w-20">${t.amount.toFixed(2)}</span>
                              <span className="flex items-center gap-1">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: STATUS_COLORS[t.status] }}
                                />
                                {t.status}
                              </span>
                              {t.flags.length > 0 && (
                                <ShieldAlert size={10} className="text-danger-500" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </motion.div>
            </td>
          </tr>
        )}
      </AnimatePresence>
    </>
  );
}
