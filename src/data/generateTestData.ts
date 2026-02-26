/**
 * Test Data Generator for Fraud Pattern Analyzer
 * Generates ~450 transactions spanning 12 hours with realistic patterns.
 *
 * Run: npx tsx src/data/generateTestData.ts
 */

import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Types ────────────────────────────────────────────────────────────────────

interface Transaction {
  id: string;
  timestamp: string;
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

let idCounter = 1;

function txnId(): string {
  return `txn_${String(idCounter++).padStart(5, '0')}`;
}

function cardFp(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'card_';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function randomBin(country: string): string {
  const bins: Record<string, string[]> = {
    BR: ['516220', '545301', '402587', '411111', '535350', '422942', '405060', '457632', '539478', '401135'],
    DE: ['491761', '520085', '676700', '414720', '431940'],
    FR: ['497010', '414733', '543820', '497011', '414734'],
    GB: ['454313', '475129', '539942', '454314', '475130'],
    US: ['401200', '511234', '601100', '371449', '453211', '422203', '519456', '410022', '530125', '400012'],
    JP: ['356600', '352800', '354400'],
    NG: ['539941', '506099'],
    AR: ['450799', '501041'],
    MX: ['546616', '520088'],
    AU: ['456732', '520601'],
  };
  const list = bins[country] || bins.BR;
  return list[Math.floor(Math.random() * list.length)];
}

function lastFour(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function randomIpBR(): string {
  const prefixes = ['177.38', '189.40', '200.193', '186.214', '179.108', '187.55', '191.37', '201.22'];
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  return `${p}.${Math.floor(1 + Math.random() * 254)}.${Math.floor(1 + Math.random() * 254)}`;
}

function deviceFp(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'device_';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomFloat(min: number, max: number, decimals = 2): number {
  return parseFloat((min + Math.random() * (max - min)).toFixed(decimals));
}

function randomInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

// Base time: 2025-02-25T06:00:00Z
const BASE = new Date('2025-02-25T06:00:00Z').getTime();
const HOUR = 3600_000;
const MIN = 60_000;
const SEC = 1_000;

function timeOffset(hours: number, minutes = 0, seconds = 0): string {
  return new Date(BASE + hours * HOUR + minutes * MIN + seconds * SEC).toISOString();
}

function randomTimeInRange(startMs: number, endMs: number): string {
  return new Date(startMs + Math.random() * (endMs - startMs)).toISOString();
}

// ─── Brazilian Names & Addresses ──────────────────────────────────────────────

const BR_FIRST = [
  'Ana', 'Maria', 'Juliana', 'Fernanda', 'Beatriz', 'Camila', 'Larissa', 'Gabriela', 'Letícia', 'Rafaela',
  'João', 'Pedro', 'Lucas', 'Matheus', 'Rafael', 'Gabriel', 'Bruno', 'Carlos', 'Diego', 'Eduardo',
  'Felipe', 'Guilherme', 'Henrique', 'Igor', 'Leonardo', 'Marcos', 'Nelson', 'Otávio', 'Paulo', 'Ricardo',
  'Thiago', 'Vinícius', 'Wagner', 'André', 'Daniel', 'Fábio', 'Gustavo', 'Hugo', 'Ivan', 'Jorge',
];

const BR_LAST = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Almeida', 'Nascimento',
  'Lima', 'Araújo', 'Pereira', 'Barbosa', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins',
  'Costa', 'Lopes', 'Melo', 'Moreira', 'Teixeira', 'Vieira', 'Monteiro', 'Cardoso',
  'Mendes', 'Correia', 'Nunes', 'Freitas', 'Ramos', 'Pinto',
];

const BR_DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com.br', 'uol.com.br', 'terra.com.br'];

function brEmail(first: string, last: string): string {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sep = randomItem(['.', '_', '']);
  const suffix = Math.random() > 0.6 ? String(randomInt(1, 99)) : '';
  return `${norm(first)}${sep}${norm(last)}${suffix}@${randomItem(BR_DOMAINS)}`;
}

const BR_STREETS = [
  'Rua Augusta', 'Rua Oscar Freire', 'Av. Brigadeiro Faria Lima', 'Rua Haddock Lobo',
  'Rua Consolação', 'Av. Rebouças', 'Rua Bela Cintra', 'Av. São João',
  'Rua XV de Novembro', 'Rua da Mooca', 'Av. Ipiranga', 'Rua Vergueiro',
  'Av. Interlagos', 'Rua José Bonifácio', 'Av. Santo Amaro', 'Rua Voluntários da Pátria',
  'Rua Barão de Itapetininga', 'Av. Paulista', 'Rua Pamplona', 'Rua Peixoto Gomide',
];

const BR_CITIES = [
  'São Paulo, SP', 'Rio de Janeiro, RJ', 'Belo Horizonte, MG', 'Curitiba, PR',
  'Porto Alegre, RS', 'Recife, PE', 'Salvador, BA', 'Fortaleza, CE',
  'Brasília, DF', 'Campinas, SP', 'Santos, SP', 'Florianópolis, SC',
];

function brAddress(): string {
  return `${randomItem(BR_STREETS)} ${randomInt(10, 2500)}, ${randomItem(BR_CITIES)}`;
}

// ─── Normal Transactions (~280) ───────────────────────────────────────────────

function generateNormal(): Transaction[] {
  const txns: Transaction[] = [];
  const numCards = 200; // ~200 unique cards, 1-2 txns each

  for (let i = 0; i < numCards; i++) {
    const card = cardFp();
    const bin = randomBin('BR');
    const lf = lastFour();
    const first = randomItem(BR_FIRST);
    const last = randomItem(BR_LAST);
    const email = brEmail(first, last);
    const ip = randomIpBR();
    const device = deviceFp();
    const addr = brAddress();

    // 1 or 2 transactions per card
    const numTxns = Math.random() > 0.55 ? 2 : 1;

    for (let j = 0; j < numTxns; j++) {
      // Spread across 12 hours with some natural clustering in morning/afternoon
      const hourBias = randomItem([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 2, 3, 4, 8, 9, 10]);
      const minute = randomInt(0, 59);
      const second = randomInt(0, 59);
      const ts = timeOffset(hourBias, minute, second);

      const amount = randomFloat(25, 500);
      // 90% approved, 7% declined, 3% pending
      const roll = Math.random();
      const status: Transaction['status'] = roll < 0.90 ? 'approved' : roll < 0.97 ? 'declined' : 'pending';

      txns.push({
        id: txnId(),
        timestamp: ts,
        cardFingerprint: card,
        bin,
        lastFour: lf,
        amount,
        currency: 'BRL',
        status,
        email,
        ipAddress: ip,
        deviceFingerprint: device,
        shippingCountry: 'BR',
        shippingAddress: addr,
        cardIssuingCountry: 'BR',
        transactionCountry: 'BR',
      });
    }
  }

  return txns;
}

// ─── Attack 1: "Bot Russo" (~55 txns) ─────────────────────────────────────────
// 1 IP, 1 device, 12-15 EU cards, $1-4.99, 8 minutes, temp emails, mostly declined

function generateAttack1(): Transaction[] {
  const txns: Transaction[] = [];
  const ip = '203.45.67.89';
  const device = 'device_BOT_ALPHA';
  const numCards = randomInt(12, 15);
  const cards: { fp: string; bin: string; lf: string; country: string }[] = [];

  for (let i = 0; i < numCards; i++) {
    const country = randomItem(['DE', 'DE', 'DE', 'FR', 'FR', 'GB', 'GB']);
    cards.push({ fp: cardFp(), bin: randomBin(country), lf: lastFour(), country });
  }

  // 8 minutes: 10:32:00 to 10:40:00
  const attackStart = BASE + 4 * HOUR + 32 * MIN; // 10:32 UTC
  const attackEnd = attackStart + 8 * MIN;

  // Generate 55 transactions, cycling through cards
  const totalTxns = 55;
  const tempEmails = [
    'test1@tempmail.com', 'test2@tempmail.com', 'test3@tempmail.com',
    'test4@tempmail.com', 'test5@tempmail.com',
  ];

  // Track per-card: mostly declines, last few approved
  const perCard: Map<string, number> = new Map();
  for (const c of cards) perCard.set(c.fp, 0);

  for (let i = 0; i < totalTxns; i++) {
    const card = cards[i % cards.length];
    const count = (perCard.get(card.fp) || 0) + 1;
    perCard.set(card.fp, count);

    const ts = randomTimeInRange(attackStart, attackEnd);
    const amount = randomFloat(1.0, 4.99);

    // Mostly declined; last 3-4 transactions per card are approved
    const totalPerCard = Math.ceil(totalTxns / cards.length);
    const isLate = count > totalPerCard - 2;
    const status: Transaction['status'] = isLate && Math.random() > 0.3 ? 'approved' : 'declined';

    txns.push({
      id: txnId(),
      timestamp: ts,
      cardFingerprint: card.fp,
      bin: card.bin,
      lastFour: card.lf,
      amount,
      currency: 'USD',
      status,
      email: randomItem(tempEmails),
      ipAddress: ip,
      deviceFingerprint: device,
      shippingCountry: 'NG',
      shippingAddress: randomItem([
        '14 Admiralty Way, Lekki, Lagos',
        '27 Broad Street, Lagos Island, Lagos',
        '5 Ozumba Mbadiwe Ave, Victoria Island, Lagos',
      ]),
      cardIssuingCountry: card.country,
      transactionCountry: 'BR',
    });
  }

  return txns;
}

// ─── Attack 2: "Fraudador Sofisticado" (~45 txns) ────────────────────────────
// 3 IPs, SAME device, 8-10 US cards, escalating amounts, 25 min, 1 email

function generateAttack2(): Transaction[] {
  const txns: Transaction[] = [];
  const ips = ['45.33.128.17', '45.33.128.42', '45.33.128.91'];
  const device = 'device_SHADOW_9';
  const email = 'sarah.martinez.shop@gmail.com';
  const shippingAddr = 'Rua das Flores 123, São Paulo, SP';
  const numCards = randomInt(8, 10);
  const cards: { fp: string; bin: string; lf: string }[] = [];

  for (let i = 0; i < numCards; i++) {
    cards.push({ fp: cardFp(), bin: randomBin('US'), lf: lastFour() });
  }

  // 25 minutes: 14:15 to 14:40
  const attackStart = BASE + 8 * HOUR + 15 * MIN; // 14:15 UTC
  const attackEnd = attackStart + 25 * MIN;

  // Phase 1: small test amounts ($2-5), mostly declined (first ~30 txns)
  // Phase 2: larger amounts ($50-150), mostly approved (last ~15 txns)
  const phase1Count = 30;
  const phase2Count = 15;
  const phase1End = attackStart + 15 * MIN;

  // Phase 1
  for (let i = 0; i < phase1Count; i++) {
    const card = cards[i % cards.length];
    const ts = randomTimeInRange(attackStart, phase1End);
    const amount = randomFloat(2.0, 5.0);
    const roll = Math.random();
    const status: Transaction['status'] = roll < 0.75 ? 'declined' : roll < 0.90 ? 'approved' : 'pending';

    txns.push({
      id: txnId(),
      timestamp: ts,
      cardFingerprint: card.fp,
      bin: card.bin,
      lastFour: card.lf,
      amount,
      currency: 'USD',
      status,
      email,
      ipAddress: randomItem(ips),
      deviceFingerprint: device,
      shippingCountry: 'BR',
      shippingAddress: shippingAddr,
      cardIssuingCountry: 'US',
      transactionCountry: 'BR',
    });
  }

  // Phase 2: escalated amounts on cards that got approved in phase 1
  const approvedCards = new Set<string>();
  for (const t of txns) {
    if (t.status === 'approved') approvedCards.add(t.cardFingerprint);
  }
  const escalationCards = cards.filter((c) => approvedCards.has(c.fp));
  if (escalationCards.length === 0) escalationCards.push(cards[0]); // fallback

  for (let i = 0; i < phase2Count; i++) {
    const card = escalationCards[i % escalationCards.length];
    const ts = randomTimeInRange(phase1End, attackEnd);
    const amount = randomFloat(50, 150);
    const status: Transaction['status'] = Math.random() > 0.2 ? 'approved' : 'declined';

    txns.push({
      id: txnId(),
      timestamp: ts,
      cardFingerprint: card.fp,
      bin: card.bin,
      lastFour: card.lf,
      amount,
      currency: 'USD',
      status,
      email,
      ipAddress: randomItem(ips),
      deviceFingerprint: device,
      shippingCountry: 'BR',
      shippingAddress: shippingAddr,
      cardIssuingCountry: 'US',
      transactionCountry: 'BR',
    });
  }

  return txns;
}

// ─── Attack 3: "Rede Distribuída" (~40 txns) ─────────────────────────────────
// 5 emails, SAME shipping, similar IPs, 20+ cards, $15-45, spread over 2h

function generateAttack3(): Transaction[] {
  const txns: Transaction[] = [];
  const shippingAddr = 'Av Paulista 1000 Apt 42, São Paulo, SP';
  const emails = [
    'compras.online.rj@gmail.com',
    'marketplace.buyer99@hotmail.com',
    'loja.favorita.sp@yahoo.com.br',
    'ofertas.dia.br@outlook.com',
    'super.deals.2025@gmail.com',
  ];
  const numCards = randomInt(20, 25);
  const cards: { fp: string; bin: string; lf: string; country: string }[] = [];

  const countries = ['BR', 'BR', 'BR', 'US', 'US', 'DE', 'AR', 'MX', 'GB', 'JP'];
  for (let i = 0; i < numCards; i++) {
    const country = randomItem(countries);
    cards.push({ fp: cardFp(), bin: randomBin(country), lf: lastFour(), country });
  }

  // 2 hours: 15:00 to 17:00
  const attackStart = BASE + 9 * HOUR; // 15:00 UTC
  const attackEnd = attackStart + 2 * HOUR;

  const devices = [
    'device_NET_' + 'A1B2',
    'device_NET_' + 'C3D4',
    'device_NET_' + 'E5F6',
  ];

  for (let i = 0; i < 40; i++) {
    const card = cards[i % cards.length];
    const ts = randomTimeInRange(attackStart, attackEnd);
    const amount = randomFloat(15, 45);
    const roll = Math.random();
    const status: Transaction['status'] = roll < 0.65 ? 'approved' : roll < 0.90 ? 'declined' : 'pending';

    // IPs all in 192.168.50.x range
    const ip = `192.168.50.${randomInt(10, 50)}`;

    txns.push({
      id: txnId(),
      timestamp: ts,
      cardFingerprint: card.fp,
      bin: card.bin,
      lastFour: card.lf,
      amount,
      currency: 'BRL',
      status,
      email: randomItem(emails),
      ipAddress: ip,
      deviceFingerprint: randomItem(devices),
      shippingCountry: 'BR',
      shippingAddress: shippingAddr,
      cardIssuingCountry: card.country,
      transactionCountry: 'BR',
    });
  }

  return txns;
}

// ─── Edge Cases (~20 txns) ────────────────────────────────────────────────────

function generateEdgeCases(): Transaction[] {
  const txns: Transaction[] = [];

  // 1) Legitimate tourists: geo mismatch but normal behavior (8 txns)
  const tourists = [
    { first: 'Hans', last: 'Mueller', country: 'DE', email: 'hans.mueller42@gmail.com' },
    { first: 'Yuki', last: 'Tanaka', country: 'JP', email: 'yuki.tanaka.travel@gmail.com' },
    { first: 'Emily', last: 'Watson', country: 'GB', email: 'emily.watson88@outlook.com' },
    { first: 'Pierre', last: 'Dupont', country: 'FR', email: 'pierre.dupont@yahoo.fr' },
  ];

  for (const tourist of tourists) {
    const card = cardFp();
    const bin = randomBin(tourist.country);
    const lf = lastFour();
    const device = deviceFp();
    const ip = randomIpBR();

    // 2 transactions per tourist, hours apart
    for (let j = 0; j < 2; j++) {
      const hour = randomInt(1, 10) + j * 3;
      const ts = timeOffset(hour, randomInt(0, 59), randomInt(0, 59));

      txns.push({
        id: txnId(),
        timestamp: ts,
        cardFingerprint: card,
        bin,
        lastFour: lf,
        amount: randomFloat(80, 350),
        currency: 'BRL',
        status: 'approved',
        email: tourist.email,
        ipAddress: ip,
        deviceFingerprint: device,
        shippingCountry: 'BR',
        shippingAddress: brAddress(),
        cardIssuingCountry: tourist.country,
        transactionCountry: 'BR',
      });
    }
  }

  // 2) Legitimate high-value purchases (6 txns)
  const highValueBuyers = [
    'roberto.silva.premium@gmail.com',
    'carolina.costa.vip@hotmail.com',
    'marcos.teixeira.art@gmail.com',
  ];

  for (const email of highValueBuyers) {
    const card = cardFp();
    const bin = randomBin('BR');
    const lf = lastFour();
    const device = deviceFp();
    const ip = randomIpBR();

    for (let j = 0; j < 2; j++) {
      const hour = randomInt(0, 11);
      const ts = timeOffset(hour, randomInt(0, 59), randomInt(0, 59));

      txns.push({
        id: txnId(),
        timestamp: ts,
        cardFingerprint: card,
        bin,
        lastFour: lf,
        amount: randomFloat(800, 2500),
        currency: 'BRL',
        status: 'approved',
        email,
        ipAddress: ip,
        deviceFingerprint: device,
        shippingCountry: 'BR',
        shippingAddress: brAddress(),
        cardIssuingCountry: 'BR',
        transactionCountry: 'BR',
      });
    }
  }

  // 3) Disposable emails with normal behavior (6 txns)
  const disposableEmails = [
    'quickbuy_anon@protonmail.com',
    'throwaway_shop@tutanota.com',
    'temp_user_2025@guerrillamail.com',
  ];

  for (const email of disposableEmails) {
    const card = cardFp();
    const bin = randomBin('BR');
    const lf = lastFour();
    const device = deviceFp();
    const ip = randomIpBR();

    for (let j = 0; j < 2; j++) {
      const hour = randomInt(0, 11);
      const ts = timeOffset(hour, randomInt(0, 59), randomInt(0, 59));

      txns.push({
        id: txnId(),
        timestamp: ts,
        cardFingerprint: card,
        bin,
        lastFour: lf,
        amount: randomFloat(30, 200),
        currency: 'BRL',
        status: j === 0 ? 'approved' : randomItem(['approved', 'approved', 'declined']),
        email,
        ipAddress: ip,
        deviceFingerprint: device,
        shippingCountry: 'BR',
        shippingAddress: brAddress(),
        cardIssuingCountry: 'BR',
        transactionCountry: 'BR',
      });
    }
  }

  return txns;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function generate(): Transaction[] {
  const normal = generateNormal();
  const attack1 = generateAttack1();
  const attack2 = generateAttack2();
  const attack3 = generateAttack3();
  const edge = generateEdgeCases();

  const all = [...normal, ...attack1, ...attack2, ...attack3, ...edge];

  // Sort by timestamp
  all.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  // Re-assign sequential IDs after sorting
  all.forEach((t, i) => {
    t.id = `txn_${String(i + 1).padStart(5, '0')}`;
  });

  return all;
}

function toCSV(transactions: Transaction[]): string {
  const headers = [
    'id', 'timestamp', 'cardFingerprint', 'bin', 'lastFour',
    'amount', 'currency', 'status', 'email', 'ipAddress',
    'deviceFingerprint', 'shippingCountry', 'shippingAddress',
    'cardIssuingCountry', 'transactionCountry',
  ];

  const escapeCSV = (val: string | number): string => {
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = transactions.map((t) =>
    headers.map((h) => escapeCSV(t[h as keyof Transaction])).join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

// ─── Execute ──────────────────────────────────────────────────────────────────

const transactions = generate();

console.log(`Generated ${transactions.length} transactions`);
console.log(`  Normal:  ~${transactions.filter(t => t.currency === 'BRL' && !['device_BOT_ALPHA', 'device_SHADOW_9'].includes(t.deviceFingerprint) && !t.deviceFingerprint.startsWith('device_NET_')).length}`);
console.log(`  Attack1: ${transactions.filter(t => t.deviceFingerprint === 'device_BOT_ALPHA').length} (Bot Russo)`);
console.log(`  Attack2: ${transactions.filter(t => t.deviceFingerprint === 'device_SHADOW_9').length} (Fraudador Sofisticado)`);
console.log(`  Attack3: ${transactions.filter(t => t.deviceFingerprint.startsWith('device_NET_')).length} (Rede Distribuída)`);

const dateRange = {
  start: transactions[0].timestamp,
  end: transactions[transactions.length - 1].timestamp,
};
console.log(`  Date range: ${dateRange.start} → ${dateRange.end}`);

const uniqueCards = new Set(transactions.map(t => t.cardFingerprint)).size;
const uniqueEmails = new Set(transactions.map(t => t.email)).size;
const uniqueIPs = new Set(transactions.map(t => t.ipAddress)).size;
console.log(`  Unique cards: ${uniqueCards}, emails: ${uniqueEmails}, IPs: ${uniqueIPs}`);

const approved = transactions.filter(t => t.status === 'approved').length;
const declined = transactions.filter(t => t.status === 'declined').length;
const pending = transactions.filter(t => t.status === 'pending').length;
console.log(`  Approved: ${approved} (${((approved/transactions.length)*100).toFixed(1)}%), Declined: ${declined} (${((declined/transactions.length)*100).toFixed(1)}%), Pending: ${pending} (${((pending/transactions.length)*100).toFixed(1)}%)`);

// Write JSON
const jsonPath = join(__dirname, 'testTransactions.json');
writeFileSync(jsonPath, JSON.stringify(transactions, null, 2));
console.log(`\n✅ JSON written to: ${jsonPath}`);

// Write CSV to public/
const publicDir = join(__dirname, '..', '..', 'public');
if (!existsSync(publicDir)) mkdirSync(publicDir, { recursive: true });
const csvPath = join(publicDir, 'test_transactions.csv');
writeFileSync(csvPath, toCSV(transactions));
console.log(`✅ CSV written to: ${csvPath}`);
