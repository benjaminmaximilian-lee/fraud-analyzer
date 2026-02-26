import type { ThresholdConfig } from '../types';

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  cardVelocityCount: 3,
  cardVelocityWindowMinutes: 10,
  multiCardCount: 5,
  multiCardWindowMinutes: 60,
  enableGeoMismatch: true,
  enableDeclineThenApprove: true,
  enableAmountEscalation: true,
  amountEscalationMultiplier: 5,
};

export const SEVERITY_COLORS: Record<string, string> = {
  critical: '#dc2626',
  high: '#ea580c',
  medium: '#d97706',
  low: '#2563eb',
};

export const STATUS_COLORS: Record<string, string> = {
  approved: '#16a34a',
  declined: '#dc2626',
  pending: '#d97706',
};

export const CHART_COLORS = [
  '#3b82f6',
  '#ef4444',
  '#f59e0b',
  '#22c55e',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#14b8a6',
  '#6366f1',
];

export const ANOMALY_LABELS: Record<string, string> = {
  velocity: 'Card Velocity',
  multi_card: 'Multi-Card Entity',
  geo_mismatch: 'Geographic Mismatch',
  decline_then_approve: 'Decline→Approve Pattern',
  amount_escalation: 'Amount Escalation',
};
