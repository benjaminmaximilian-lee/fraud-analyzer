import { saveAs } from 'file-saver';
import type { TransactionWithFlags } from '../types';

export function exportTransactionsCSV(
  transactions: TransactionWithFlags[],
  filename: string
) {
  const headers = [
    'id',
    'timestamp',
    'cardFingerprint',
    'bin',
    'lastFour',
    'amount',
    'currency',
    'status',
    'email',
    'ipAddress',
    'deviceFingerprint',
    'shippingCountry',
    'shippingAddress',
    'cardIssuingCountry',
    'transactionCountry',
    'flag_types',
    'flag_severity',
    'flag_descriptions',
  ];

  const escapeCSV = (val: string | number): string => {
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = transactions.map((t) => {
    const flagTypes = t.flags.map((f) => f.type).join('; ');
    const flagSeverity = t.flags.length > 0
      ? t.flags.reduce((max, f) => {
          const order = ['critical', 'high', 'medium', 'low'];
          return order.indexOf(f.severity) < order.indexOf(max) ? f.severity : max;
        }, t.flags[0].severity)
      : '';
    const flagDescs = t.flags.map((f) => f.description).join('; ');

    return [
      t.id,
      t.timestamp,
      t.cardFingerprint,
      t.bin,
      t.lastFour,
      t.amount,
      t.currency,
      t.status,
      t.email,
      t.ipAddress,
      t.deviceFingerprint,
      t.shippingCountry,
      t.shippingAddress,
      t.cardIssuingCountry,
      t.transactionCountry,
      flagTypes,
      flagSeverity,
      flagDescs,
    ]
      .map(escapeCSV)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  saveAs(blob, filename);
}
