export interface Transaction {
  id: string;
  timestamp: string; // ISO 8601
  cardFingerprint: string;
  bin: string;
  lastFour: string;
  amount: number;
  currency: string;
  status: 'approved' | 'declined' | 'pending';
  email: string;
  ipAddress: string;
  deviceFingerprint: string;
  shippingCountry: string;
  shippingAddress: string;
  cardIssuingCountry: string;
  transactionCountry: string;
}

export type AnomalyType =
  | 'velocity'
  | 'multi_card'
  | 'geo_mismatch'
  | 'decline_then_approve'
  | 'amount_escalation';

export type Severity = 'low' | 'medium' | 'high' | 'critical';

export interface AnomalyFlag {
  type: AnomalyType;
  severity: Severity;
  description: string;
  relatedTransactions: string[];
  entity: string;
}

export interface FilterState {
  timeRange: { start: string | null; end: string | null };
  status: ('approved' | 'declined' | 'pending')[];
  flaggedOnly: boolean;
  searchEntity: string;
  anomalyTypes: AnomalyType[];
  countries: string[];
  amountRange: { min: number | null; max: number | null };
}

export interface TransactionWithFlags extends Transaction {
  flags: AnomalyFlag[];
}

export interface EntitySummary {
  entity: string;
  entityType: 'card' | 'email' | 'ip' | 'device';
  transactionCount: number;
  uniqueCards: number;
  uniqueEmails: number;
  uniqueIPs: number;
  totalAmount: number;
  approvedCount: number;
  declinedCount: number;
  timeSpanMinutes: number;
  flags: AnomalyFlag[];
  transactions: Transaction[];
}

export interface DatasetSummary {
  totalTransactions: number;
  dateRange: { start: string; end: string };
  uniqueCards: number;
  uniqueEmails: number;
  uniqueIPs: number;
  uniqueDevices: number;
  approvalRate: number;
  declineRate: number;
  pendingRate: number;
  totalAmount: number;
  avgAmount: number;
  topCountries: { country: string; count: number }[];
  totalFlagged: number;
}

export interface ThresholdConfig {
  cardVelocityCount: number;
  cardVelocityWindowMinutes: number;
  multiCardCount: number;
  multiCardWindowMinutes: number;
  enableGeoMismatch: boolean;
  enableDeclineThenApprove: boolean;
  enableAmountEscalation: boolean;
  amountEscalationMultiplier: number;
}
