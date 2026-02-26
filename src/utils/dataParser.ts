import type { Transaction, TransactionWithFlags, DatasetSummary } from '../types';

const REQUIRED_FIELDS = [
  'id',
  'timestamp',
  'cardFingerprint',
  'amount',
  'status',
];

const FIELD_ALIASES: Record<string, string> = {
  transaction_id: 'id',
  txn_id: 'id',
  card_fingerprint: 'cardFingerprint',
  card_fp: 'cardFingerprint',
  last_four: 'lastFour',
  last4: 'lastFour',
  ip_address: 'ipAddress',
  ip: 'ipAddress',
  device_fingerprint: 'deviceFingerprint',
  device_fp: 'deviceFingerprint',
  shipping_country: 'shippingCountry',
  shipping_address: 'shippingAddress',
  card_issuing_country: 'cardIssuingCountry',
  issuing_country: 'cardIssuingCountry',
  transaction_country: 'transactionCountry',
  txn_country: 'transactionCountry',
};

function normalizeFieldName(field: string): string {
  const trimmed = field.trim();
  // Already camelCase (e.g. cardFingerprint) — return as-is
  if (!trimmed.includes('_') && !trimmed.includes(' ') && /[a-z][A-Z]/.test(trimmed)) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (FIELD_ALIASES[lower]) return FIELD_ALIASES[lower];
  // Convert snake_case to camelCase
  return lower.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function normalizeRecord(raw: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    normalized[normalizeFieldName(key)] = value;
  }
  return normalized;
}

export function parseTransactions(rawData: Record<string, unknown>[]): Transaction[] {
  const transactions: Transaction[] = [];

  for (const raw of rawData) {
    const record = normalizeRecord(raw);

    // Check required fields
    const missing = REQUIRED_FIELDS.filter((f) => !record[f] && record[f] !== 0);
    if (missing.length > 0) continue;

    const status = String(record.status).toLowerCase();
    if (!['approved', 'declined', 'pending'].includes(status)) continue;

    transactions.push({
      id: String(record.id),
      timestamp: String(record.timestamp),
      cardFingerprint: String(record.cardFingerprint || ''),
      bin: String(record.bin || ''),
      lastFour: String(record.lastFour || ''),
      amount: Number(record.amount),
      currency: String(record.currency || 'BRL'),
      status: status as 'approved' | 'declined' | 'pending',
      email: String(record.email || ''),
      ipAddress: String(record.ipAddress || ''),
      deviceFingerprint: String(record.deviceFingerprint || ''),
      shippingCountry: String(record.shippingCountry || ''),
      shippingAddress: String(record.shippingAddress || ''),
      cardIssuingCountry: String(record.cardIssuingCountry || ''),
      transactionCountry: String(record.transactionCountry || ''),
    });
  }

  return transactions.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

export function computeSummary(transactions: TransactionWithFlags[]): DatasetSummary {
  if (transactions.length === 0) {
    return {
      totalTransactions: 0,
      dateRange: { start: '', end: '' },
      uniqueCards: 0,
      uniqueEmails: 0,
      uniqueIPs: 0,
      uniqueDevices: 0,
      approvalRate: 0,
      declineRate: 0,
      pendingRate: 0,
      totalAmount: 0,
      avgAmount: 0,
      topCountries: [],
      totalFlagged: 0,
    };
  }

  const sorted = [...transactions].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const cards = new Set(transactions.map((t) => t.cardFingerprint));
  const emails = new Set(transactions.map((t) => t.email));
  const ips = new Set(transactions.map((t) => t.ipAddress));
  const devices = new Set(transactions.map((t) => t.deviceFingerprint));

  const approved = transactions.filter((t) => t.status === 'approved').length;
  const declined = transactions.filter((t) => t.status === 'declined').length;
  const pending = transactions.filter((t) => t.status === 'pending').length;
  const total = transactions.length;

  const totalAmount = transactions.reduce((sum, t) => sum + t.amount, 0);

  const countryCounts: Record<string, number> = {};
  for (const t of transactions) {
    const c = t.transactionCountry || 'Unknown';
    countryCounts[c] = (countryCounts[c] || 0) + 1;
  }
  const topCountries = Object.entries(countryCounts)
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const totalFlagged = transactions.filter((t) => t.flags.length > 0).length;

  return {
    totalTransactions: total,
    dateRange: {
      start: sorted[0].timestamp,
      end: sorted[sorted.length - 1].timestamp,
    },
    uniqueCards: cards.size,
    uniqueEmails: emails.size,
    uniqueIPs: ips.size,
    uniqueDevices: devices.size,
    approvalRate: (approved / total) * 100,
    declineRate: (declined / total) * 100,
    pendingRate: (pending / total) * 100,
    totalAmount,
    avgAmount: totalAmount / total,
    topCountries,
    totalFlagged,
  };
}
