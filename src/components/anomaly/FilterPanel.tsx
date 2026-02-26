import { useMemo } from 'react';
import {
  Search,
  X,
  Filter,
  CheckSquare,
  Square,
  ShieldAlert,
} from 'lucide-react';
import type { FilterState, TransactionWithFlags, AnomalyType } from '../../types';
import { ANOMALY_LABELS } from '../../constants';

interface FilterPanelProps {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  allTransactions: TransactionWithFlags[];
  filteredCount: number;
  flaggedCount: number;
}

export function FilterPanel({
  filters,
  onFiltersChange,
  allTransactions,
  filteredCount,
  flaggedCount,
}: FilterPanelProps) {
  const allCountries = useMemo(() => {
    const set = new Set<string>();
    for (const t of allTransactions) {
      if (t.cardIssuingCountry) set.add(t.cardIssuingCountry);
      if (t.transactionCountry) set.add(t.transactionCountry);
      if (t.shippingCountry) set.add(t.shippingCountry);
    }
    return Array.from(set).sort();
  }, [allTransactions]);

  const update = (partial: Partial<FilterState>) => {
    onFiltersChange({ ...filters, ...partial });
  };

  const toggleStatus = (status: 'approved' | 'declined' | 'pending') => {
    const current = filters.status;
    const next = current.includes(status)
      ? current.filter((s) => s !== status)
      : [...current, status];
    if (next.length > 0) update({ status: next });
  };

  const toggleAnomalyType = (type: AnomalyType) => {
    const current = filters.anomalyTypes;
    const next = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type];
    update({ anomalyTypes: next });
  };

  const toggleCountry = (country: string) => {
    const current = filters.countries;
    const next = current.includes(country)
      ? current.filter((c) => c !== country)
      : [...current, country];
    update({ countries: next });
  };

  const clearAll = () => {
    onFiltersChange({
      timeRange: { start: null, end: null },
      status: ['approved', 'declined', 'pending'],
      flaggedOnly: false,
      searchEntity: '',
      anomalyTypes: [],
      countries: [],
      amountRange: { min: null, max: null },
    });
  };

  const activeFilterCount =
    (filters.status.length < 3 ? 1 : 0) +
    (filters.flaggedOnly ? 1 : 0) +
    (filters.searchEntity ? 1 : 0) +
    (filters.anomalyTypes.length > 0 ? 1 : 0) +
    (filters.countries.length > 0 ? 1 : 0) +
    (filters.amountRange.min !== null || filters.amountRange.max !== null ? 1 : 0) +
    (filters.timeRange.start || filters.timeRange.end ? 1 : 0);

  // Build chips
  const chips: { label: string; onRemove: () => void }[] = [];
  if (filters.status.length < 3) {
    chips.push({
      label: `Status: ${filters.status.join(', ')}`,
      onRemove: () => update({ status: ['approved', 'declined', 'pending'] }),
    });
  }
  if (filters.flaggedOnly) {
    chips.push({ label: 'Flagged only', onRemove: () => update({ flaggedOnly: false }) });
  }
  if (filters.searchEntity) {
    chips.push({
      label: `Search: "${filters.searchEntity}"`,
      onRemove: () => update({ searchEntity: '' }),
    });
  }
  for (const type of filters.anomalyTypes) {
    chips.push({
      label: ANOMALY_LABELS[type] || type,
      onRemove: () => toggleAnomalyType(type),
    });
  }
  for (const country of filters.countries) {
    chips.push({
      label: `Country: ${country}`,
      onRemove: () => toggleCountry(country),
    });
  }
  if (filters.amountRange.min !== null || filters.amountRange.max !== null) {
    const label = `Amount: ${filters.amountRange.min ?? '0'}–${filters.amountRange.max ?? '∞'}`;
    chips.push({
      label,
      onRemove: () => update({ amountRange: { min: null, max: null } }),
    });
  }
  if (filters.timeRange.start || filters.timeRange.end) {
    chips.push({
      label: 'Time range active',
      onRemove: () => update({ timeRange: { start: null, end: null } }),
    });
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-3">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Filter size={16} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="bg-primary-100 text-primary-700 text-xs px-2 py-0.5 rounded-full">
              {activeFilterCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-500">
            Showing <strong className="text-slate-900">{filteredCount}</strong> of{' '}
            {allTransactions.length} transactions
            {flaggedCount > 0 && (
              <span className="text-danger-600 ml-1">
                (<ShieldAlert size={12} className="inline -mt-0.5" /> {flaggedCount} flagged)
              </span>
            )}
          </span>
          {activeFilterCount > 0 && (
            <button
              onClick={clearAll}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Controls row */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-[300px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search email, IP, card, device..."
            value={filters.searchEntity}
            onChange={(e) => update({ searchEntity: e.target.value })}
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-primary-300 focus:border-primary-400"
          />
        </div>

        {/* Status toggles */}
        <div className="flex items-center gap-1">
          {(['approved', 'declined', 'pending'] as const).map((status) => {
            const active = filters.status.includes(status);
            const colors: Record<string, string> = {
              approved: active ? 'bg-success-50 text-success-700 border-success-200' : 'bg-slate-50 text-slate-400 border-slate-200',
              declined: active ? 'bg-danger-50 text-danger-700 border-danger-200' : 'bg-slate-50 text-slate-400 border-slate-200',
              pending: active ? 'bg-warning-50 text-warning-700 border-warning-200' : 'bg-slate-50 text-slate-400 border-slate-200',
            };
            return (
              <button
                key={status}
                onClick={() => toggleStatus(status)}
                className={`text-xs px-2.5 py-1 rounded border cursor-pointer capitalize ${colors[status]}`}
              >
                {status}
              </button>
            );
          })}
        </div>

        {/* Flagged only */}
        <button
          onClick={() => update({ flaggedOnly: !filters.flaggedOnly })}
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border cursor-pointer ${
            filters.flaggedOnly
              ? 'bg-danger-50 text-danger-700 border-danger-200'
              : 'bg-slate-50 text-slate-500 border-slate-200'
          }`}
        >
          {filters.flaggedOnly ? <CheckSquare size={12} /> : <Square size={12} />}
          Flagged only
        </button>

        {/* Country dropdown */}
        <div className="relative">
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) toggleCountry(e.target.value);
            }}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-600
                       focus:outline-none focus:ring-2 focus:ring-primary-300 cursor-pointer"
          >
            <option value="">+ Country</option>
            {allCountries
              .filter((c) => !filters.countries.includes(c))
              .map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
          </select>
        </div>

        {/* Amount range */}
        <div className="flex items-center gap-1">
          <input
            type="number"
            placeholder="Min $"
            value={filters.amountRange.min ?? ''}
            onChange={(e) =>
              update({
                amountRange: {
                  ...filters.amountRange,
                  min: e.target.value ? Number(e.target.value) : null,
                },
              })
            }
            className="w-20 text-xs px-2 py-1.5 border border-slate-200 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-primary-300"
          />
          <span className="text-slate-400 text-xs">–</span>
          <input
            type="number"
            placeholder="Max $"
            value={filters.amountRange.max ?? ''}
            onChange={(e) =>
              update({
                amountRange: {
                  ...filters.amountRange,
                  max: e.target.value ? Number(e.target.value) : null,
                },
              })
            }
            className="w-20 text-xs px-2 py-1.5 border border-slate-200 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-primary-300"
          />
        </div>
      </div>

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full"
            >
              {chip.label}
              <button onClick={chip.onRemove} className="hover:text-slate-900 cursor-pointer">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
