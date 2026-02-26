import type { Transaction, TransactionWithFlags, AnomalyFlag, ThresholdConfig } from '../types';

export function detectAnomalies(
  transactions: Transaction[],
  config: ThresholdConfig
): TransactionWithFlags[] {
  const flagsMap = new Map<string, AnomalyFlag[]>();

  // Initialize flags map
  for (const t of transactions) {
    flagsMap.set(t.id, []);
  }

  // 1. Card velocity: same card used N+ times within M minutes
  detectCardVelocity(transactions, config, flagsMap);

  // 2. Multi-card: same entity (IP/email/device) linked to N+ different cards in M minutes
  detectMultiCard(transactions, config, flagsMap);

  // 3. Geographic mismatch: issuing country ≠ transaction country or shipping country
  if (config.enableGeoMismatch) {
    detectGeoMismatch(transactions, flagsMap);
  }

  // 4. Decline then approve: rapid declines followed by approval on same card
  if (config.enableDeclineThenApprove) {
    detectDeclineThenApprove(transactions, flagsMap);
  }

  // 5. Amount escalation: small test amounts followed by large purchase
  if (config.enableAmountEscalation) {
    detectAmountEscalation(transactions, config, flagsMap);
  }

  return transactions.map((t) => ({
    ...t,
    flags: flagsMap.get(t.id) || [],
  }));
}

function detectCardVelocity(
  transactions: Transaction[],
  config: ThresholdConfig,
  flagsMap: Map<string, AnomalyFlag[]>
) {
  const byCard = groupBy(transactions, (t) => t.cardFingerprint);

  for (const [card, txns] of Object.entries(byCard)) {
    if (!card) continue;
    const sorted = sortByTime(txns);

    // Sliding window
    for (let i = 0; i < sorted.length; i++) {
      const windowStart = new Date(sorted[i].timestamp).getTime();
      const windowEnd = windowStart + config.cardVelocityWindowMinutes * 60 * 1000;
      const inWindow = sorted.filter((t) => {
        const time = new Date(t.timestamp).getTime();
        return time >= windowStart && time <= windowEnd;
      });

      if (inWindow.length >= config.cardVelocityCount) {
        const severity =
          inWindow.length >= config.cardVelocityCount * 3
            ? 'critical'
            : inWindow.length >= config.cardVelocityCount * 2
              ? 'high'
              : 'medium';

        const flag: AnomalyFlag = {
          type: 'velocity',
          severity,
          description: `Card ${card.slice(0, 12)}... used ${inWindow.length} times in ${config.cardVelocityWindowMinutes} min`,
          relatedTransactions: inWindow.map((t) => t.id),
          entity: card,
        };

        for (const t of inWindow) {
          const existing = flagsMap.get(t.id) || [];
          if (!existing.some((f) => f.type === 'velocity' && f.entity === card)) {
            existing.push(flag);
            flagsMap.set(t.id, existing);
          }
        }
        break; // Only flag once per card
      }
    }
  }
}

function detectMultiCard(
  transactions: Transaction[],
  config: ThresholdConfig,
  flagsMap: Map<string, AnomalyFlag[]>
) {
  const entityTypes: { key: string; extractor: (t: Transaction) => string }[] = [
    { key: 'IP', extractor: (t) => t.ipAddress },
    { key: 'Email', extractor: (t) => t.email },
    { key: 'Device', extractor: (t) => t.deviceFingerprint },
  ];

  for (const { key, extractor } of entityTypes) {
    const byEntity = groupBy(transactions, extractor);

    for (const [entity, txns] of Object.entries(byEntity)) {
      if (!entity) continue;
      const sorted = sortByTime(txns);

      for (let i = 0; i < sorted.length; i++) {
        const windowStart = new Date(sorted[i].timestamp).getTime();
        const windowEnd = windowStart + config.multiCardWindowMinutes * 60 * 1000;
        const inWindow = sorted.filter((t) => {
          const time = new Date(t.timestamp).getTime();
          return time >= windowStart && time <= windowEnd;
        });

        const uniqueCards = new Set(inWindow.map((t) => t.cardFingerprint));
        if (uniqueCards.size >= config.multiCardCount) {
          const severity =
            uniqueCards.size >= config.multiCardCount * 2 ? 'critical' : 'high';

          const flag: AnomalyFlag = {
            type: 'multi_card',
            severity,
            description: `${key} ${entity.slice(0, 16)}... linked to ${uniqueCards.size} different cards in ${config.multiCardWindowMinutes} min`,
            relatedTransactions: inWindow.map((t) => t.id),
            entity,
          };

          for (const t of inWindow) {
            const existing = flagsMap.get(t.id) || [];
            if (!existing.some((f) => f.type === 'multi_card' && f.entity === entity)) {
              existing.push(flag);
              flagsMap.set(t.id, existing);
            }
          }
          break;
        }
      }
    }
  }
}

function detectGeoMismatch(
  transactions: Transaction[],
  flagsMap: Map<string, AnomalyFlag[]>
) {
  for (const t of transactions) {
    if (!t.cardIssuingCountry || !t.transactionCountry) continue;

    const issuingDiffTransaction =
      t.cardIssuingCountry.toLowerCase() !== t.transactionCountry.toLowerCase();
    const issuingDiffShipping =
      t.shippingCountry &&
      t.cardIssuingCountry.toLowerCase() !== t.shippingCountry.toLowerCase();
    const transactionDiffShipping =
      t.shippingCountry &&
      t.transactionCountry.toLowerCase() !== t.shippingCountry.toLowerCase();

    const mismatches: string[] = [];
    if (issuingDiffTransaction) mismatches.push(`issued in ${t.cardIssuingCountry}, used in ${t.transactionCountry}`);
    if (issuingDiffShipping) mismatches.push(`shipped to ${t.shippingCountry}`);

    if (mismatches.length > 0) {
      const severity =
        issuingDiffTransaction && transactionDiffShipping ? 'high' : 'medium';

      const flag: AnomalyFlag = {
        type: 'geo_mismatch',
        severity,
        description: `Geo mismatch: ${mismatches.join('; ')}`,
        relatedTransactions: [t.id],
        entity: t.cardFingerprint,
      };

      const existing = flagsMap.get(t.id) || [];
      existing.push(flag);
      flagsMap.set(t.id, existing);
    }
  }
}

function detectDeclineThenApprove(
  transactions: Transaction[],
  flagsMap: Map<string, AnomalyFlag[]>
) {
  const byCard = groupBy(transactions, (t) => t.cardFingerprint);

  for (const [card, txns] of Object.entries(byCard)) {
    if (!card) continue;
    const sorted = sortByTime(txns);

    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].status === 'approved') {
        // Count preceding declines
        let declineCount = 0;
        for (let j = i - 1; j >= 0; j--) {
          const gap =
            new Date(sorted[i].timestamp).getTime() -
            new Date(sorted[j].timestamp).getTime();
          if (gap > 30 * 60 * 1000) break; // 30 min window
          if (sorted[j].status === 'declined') declineCount++;
          else break;
        }

        if (declineCount >= 2) {
          const relatedIds = sorted.slice(Math.max(0, i - declineCount), i + 1).map((t) => t.id);
          const flag: AnomalyFlag = {
            type: 'decline_then_approve',
            severity: declineCount >= 4 ? 'critical' : 'high',
            description: `${declineCount} declines then approval on card ${card.slice(0, 12)}...`,
            relatedTransactions: relatedIds,
            entity: card,
          };

          for (const id of relatedIds) {
            const existing = flagsMap.get(id) || [];
            if (!existing.some((f) => f.type === 'decline_then_approve' && f.entity === card)) {
              existing.push(flag);
              flagsMap.set(id, existing);
            }
          }
        }
      }
    }
  }
}

function detectAmountEscalation(
  transactions: Transaction[],
  config: ThresholdConfig,
  flagsMap: Map<string, AnomalyFlag[]>
) {
  const byCard = groupBy(transactions, (t) => t.cardFingerprint);

  for (const [card, txns] of Object.entries(byCard)) {
    if (!card || txns.length < 2) continue;
    const sorted = sortByTime(txns);

    const smallTxns = sorted.filter((t) => t.amount <= 10);
    const largeTxns = sorted.filter((t) => t.amount > 10);

    if (smallTxns.length >= 2 && largeTxns.length >= 1) {
      const avgSmall = smallTxns.reduce((s, t) => s + t.amount, 0) / smallTxns.length;
      const maxLarge = Math.max(...largeTxns.map((t) => t.amount));

      if (maxLarge >= avgSmall * config.amountEscalationMultiplier) {
        const allRelated = [...smallTxns, ...largeTxns];
        const flag: AnomalyFlag = {
          type: 'amount_escalation',
          severity: maxLarge >= avgSmall * config.amountEscalationMultiplier * 2 ? 'critical' : 'high',
          description: `Card ${card.slice(0, 12)}... escalated from avg $${avgSmall.toFixed(2)} to $${maxLarge.toFixed(2)}`,
          relatedTransactions: allRelated.map((t) => t.id),
          entity: card,
        };

        for (const t of allRelated) {
          const existing = flagsMap.get(t.id) || [];
          if (!existing.some((f) => f.type === 'amount_escalation' && f.entity === card)) {
            existing.push(flag);
            flagsMap.set(t.id, existing);
          }
        }
      }
    }
  }
}

// --- Helpers ---

function groupBy<T>(items: T[], keyFn: (item: T) => string): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const item of items) {
    const key = keyFn(item);
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }
  return groups;
}

function sortByTime(txns: Transaction[]): Transaction[] {
  return [...txns].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}
