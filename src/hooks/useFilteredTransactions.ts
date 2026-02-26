import { useMemo } from 'react';
import type { TransactionWithFlags, FilterState } from '../types';

export function useFilteredTransactions(
  transactions: TransactionWithFlags[],
  filters: FilterState
) {
  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      // Status filter
      if (!filters.status.includes(t.status)) return false;

      // Flagged only
      if (filters.flaggedOnly && t.flags.length === 0) return false;

      // Anomaly type filter
      if (filters.anomalyTypes.length > 0) {
        const hasMatchingFlag = t.flags.some((f) =>
          filters.anomalyTypes.includes(f.type)
        );
        if (!hasMatchingFlag) return false;
      }

      // Time range
      if (filters.timeRange.start) {
        if (new Date(t.timestamp) < new Date(filters.timeRange.start)) return false;
      }
      if (filters.timeRange.end) {
        if (new Date(t.timestamp) > new Date(filters.timeRange.end)) return false;
      }

      // Country filter (checks issuing, transaction, and shipping)
      if (filters.countries.length > 0) {
        const matchesCountry =
          filters.countries.includes(t.cardIssuingCountry) ||
          filters.countries.includes(t.transactionCountry) ||
          filters.countries.includes(t.shippingCountry);
        if (!matchesCountry) return false;
      }

      // Amount range
      if (filters.amountRange.min !== null && t.amount < filters.amountRange.min)
        return false;
      if (filters.amountRange.max !== null && t.amount > filters.amountRange.max)
        return false;

      // Search entity
      if (filters.searchEntity) {
        const q = filters.searchEntity.toLowerCase();
        const matches =
          t.email.toLowerCase().includes(q) ||
          t.ipAddress.toLowerCase().includes(q) ||
          t.cardFingerprint.toLowerCase().includes(q) ||
          t.deviceFingerprint.toLowerCase().includes(q) ||
          t.bin.includes(q) ||
          t.lastFour.includes(q) ||
          t.shippingAddress.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [transactions, filters]);

  const flaggedCount = useMemo(
    () => filtered.filter((t) => t.flags.length > 0).length,
    [filtered]
  );

  return { filtered, flaggedCount };
}
