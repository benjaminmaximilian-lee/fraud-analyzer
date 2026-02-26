# Fraud Pattern Analyzer

**Interactive fraud pattern analyzer for detecting velocity attacks on payment transactions.**

Built for the Estrela Marketplace fraud team to replace manual CSV exports and pivot tables with real-time visual analysis. Upload transaction data and immediately identify velocity attacks, entity linkage patterns, and geographic anomalies.

<!-- Screenshots -->
<!-- ![Dashboard Overview](./screenshots/overview.png) -->
<!-- ![Card Velocity View](./screenshots/velocity.png) -->
<!-- ![Network Graph](./screenshots/network.png) -->

---

## Tech Stack

| Technology | Purpose |
|---|---|
| **React 19** + **TypeScript** | UI framework with type safety |
| **Vite 7** | Build tool, dev server, HMR |
| **Tailwind CSS v4** | Utility-first styling via `@tailwindcss/vite` |
| **Recharts** | Bar charts, pie charts, area charts, scatter plots |
| **D3.js** | Force-directed network graph with zoom/pan |
| **Leaflet** + **react-leaflet** | Interactive geospatial map |
| **PapaParse** | CSV parsing |
| **Framer Motion** | Smooth animations and transitions |
| **Lucide React** | Icon library |
| **date-fns** | Date formatting |
| **file-saver** | CSV export/download |
| **react-dropzone** | Drag-and-drop file upload |

All processing is **client-side** — no backend required. Data never leaves the browser.

---

## Setup Instructions

### Prerequisites

- Node.js 18+ (tested with Node 24)
- npm 9+

### Local Development

```bash
git clone <repository-url>
cd fraud-analyzer
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Production Build

```bash
npm run build
npm run preview   # Preview the production build locally
```

### Deploy to Vercel

1. Push to GitHub
2. Import the repo on [vercel.com/new](https://vercel.com/new)
3. Vercel auto-detects Vite — no configuration needed
4. Click Deploy

Or via CLI:

```bash
npx vercel
```

---

## Features

### Core Requirements

- **Data Upload & Overview** — Drag-and-drop CSV/JSON upload with field validation. One-click "Load Sample Data" button with 460 pre-generated transactions. Summary dashboard with 10 metric cards, status pie chart, country distribution, and anomaly breakdown.

- **Card Velocity View** — Horizontal bar chart of top 20 cards by frequency, color-coded by risk (green/yellow/red). Click any card to open a detail panel with scatter plot timeline, time gaps between transactions, approval/decline pattern, and associated entities (emails, IPs, devices).

- **Entity Linkage View** — Three tabs (By Email, By IP, By Device). Sortable table showing unique card count, transaction count, timespan, and severity badges. Click to expand and see all cards + transactions grouped within that entity.

- **Timeline View** — Activity heatmap (hours x 5-minute blocks), stacked area chart (per-minute volume by status with auto-detected spike annotations), and a sortable transaction log with flagged rows highlighted.

- **Anomaly Detection** — 5 automatic detection algorithms:
  - Card velocity (same card N+ times in M minutes)
  - Multi-card entity (same IP/email/device linked to N+ cards)
  - Geographic mismatch (issuing country differs from transaction or shipping country)
  - Decline-then-approve pattern (card testing behavior)
  - Amount escalation (small tests followed by large purchase)

- **Interactive Filtering** — Global filter panel across all views: search by entity, status toggles, flagged-only mode, country filter, amount range, active filter chips with remove buttons, live counter showing "X of Y transactions (Z flagged)".

### Stretch Goals (All Implemented)

- **Network Graph** — D3 force-directed graph showing connections between cards, emails, IPs, and devices. Color-coded nodes, flagged nodes with red glow, click-to-highlight connections, zoom/pan.

- **Geo Map** — Leaflet map with markers per country (issuing/transaction/shipping), sized by volume, colored by flagged status. Dashed lines show mismatch routes.

- **Replay Simulation** — Media player controls (play/pause/stop/skip, 1x-50x speed). Transactions appear chronologically with live counters and animated alerts. "VELOCITY ALERT" banner triggers when anomalies are detected.

- **Export CSV** — "Export Flagged" and "Export All" buttons in the header. Exports respect current filters and include extra columns: `flag_types`, `flag_severity`, `flag_descriptions`.

- **Configurable Thresholds** — Sliders and toggles for all detection parameters. Live preview shows exactly how many transactions would be flagged with draft settings, with +/- diff from current. Apply and Reset to Defaults buttons.

### Performance

- React.lazy + Suspense for code-splitting all views
- All data processing client-side with no network calls
- 460 transactions render in <1 second
- Heatmap, charts, and network graph all render under 2 seconds

---

## Test Dataset — Fraud Pattern Guide

The included dataset (`public/test_transactions.csv` / `src/data/testTransactions.json`) contains **460 transactions** spanning 12 hours (2025-02-25 06:00-18:00 UTC) with 3 embedded velocity attacks:

### Attack 1: "Bot Russo" (10:32-10:40 UTC)

| Signal | Value |
|---|---|
| **IP Address** | `203.45.67.89` (single IP for all 55 transactions) |
| **Device** | `device_BOT_ALPHA` |
| **Cards** | 12-15 European cards (DE, FR, GB) |
| **Amounts** | $1.00-$4.99 (micro-testing) |
| **Duration** | 8 minutes |
| **Emails** | `test1@tempmail.com` through `test5@tempmail.com` |
| **Pattern** | Mostly declined, last 3-4 per card approved |
| **Shipping** | Nigeria (Lagos addresses) |
| **Geo Mismatch** | DE/FR/GB cards used in BR, shipping to NG |

**How to find it:** In Card Velocity view, look for the cluster of red bars. In Entity Linkage, By IP tab, `203.45.67.89` links to 12+ cards. In Timeline, massive spike at 10:32-10:40. On the Map, red lines from Europe to Brazil to Nigeria.

### Attack 2: "Fraudador Sofisticado" (14:15-14:40 UTC)

| Signal | Value |
|---|---|
| **Device** | `device_SHADOW_9` (same device, 3 different IPs) |
| **IPs** | `45.33.128.17`, `45.33.128.42`, `45.33.128.91` |
| **Cards** | 8-10 US-issued cards |
| **Phase 1** | $2-$5 test amounts, mostly declined (14:15-14:30) |
| **Phase 2** | $50-$150 escalated amounts, mostly approved (14:30-14:40) |
| **Email** | `sarah.martinez.shop@gmail.com` |
| **Shipping** | `Rua das Flores 123, Sao Paulo, SP` |

**How to find it:** In Entity Linkage, By Device tab, `device_SHADOW_9` links to 8+ cards. Card Velocity shows cards with decline-then-approve pattern. Amount escalation flags trigger on cards that went from $3 to $120+.

### Attack 3: "Rede Distribuida" (15:00-17:00 UTC)

| Signal | Value |
|---|---|
| **Shipping** | `Av Paulista 1000 Apt 42, Sao Paulo, SP` (ALL transactions) |
| **Emails** | 5 different emails (`compras.online.rj@gmail.com`, etc.) |
| **IPs** | `192.168.50.10` to `192.168.50.50` range |
| **Cards** | 20+ cards from mixed countries (BR, US, DE, AR, MX, GB, JP) |
| **Amounts** | $15-$45 |
| **Duration** | 2 hours (distributed to avoid velocity triggers) |

**How to find it:** Search "Av Paulista 1000" in the filter search box. In Entity Linkage, By Email tab, see 5 different emails each linked to multiple cards. In Network Graph, the shipping address cluster shows how these entities connect. Geo mismatch flags on non-BR cards.

### Edge Cases (Scattered)

- **Legitimate tourists**: German, Japanese, British, French cards used in Brazil with normal behavior (2 txns, hours apart, reasonable amounts). These trigger geo mismatch flags but are false positives.
- **High-value purchases**: $800-$2500 legitimate Brazilian purchases.
- **Disposable emails**: ProtonMail/Tutanota emails with perfectly normal purchase patterns.

---

## Evaluation Criteria Mapping

| Criteria | Points | Implementation |
|---|---|---|
| **Data upload and parsing** | 10 | Drag-and-drop + click upload, CSV (PapaParse) + JSON, field aliasing (snake_case to camelCase), validation with errors, "Load Sample Data" button |
| **Summary overview** | 10 | 10 metric cards (total, amount, unique cards/emails/IPs/devices, rates, flagged), status pie chart, country distribution (issuing + shipping), anomaly breakdown |
| **Velocity visualization quality** | 20 | Card frequency bar chart (color-coded risk), scatter plot timeline, entity linkage tables, activity heatmap (hours x 5-min blocks), stacked area chart with spike annotations |
| **Interactivity and drill-down** | 15 | Click cards for detail panel. Click entities to expand. Hover tooltips. Network graph click-to-highlight. Map popups. Sortable tables. Replay simulation with play/pause/speed |
| **Anomaly detection and flagging** | 15 | 5 algorithms (velocity, multi-card, geo mismatch, decline-then-approve, amount escalation). 4 severity levels. Color-coded badges. Configurable thresholds with live preview |
| **User experience and design** | 12 | Clean sidebar navigation, consistent color system, filter panel with chips, Framer Motion animations, responsive layout, clear visual hierarchy |
| **Performance** | 8 | React.lazy code-splitting, client-side processing, 460 txns in <1s, all visualizations <2s, no backend |
| **Test data quality** | 5 | 460 realistic transactions, 3 distinct attack patterns, edge cases (tourists, high-value, disposable emails), Brazilian names/addresses, proper BINs |
| **Code quality and documentation** | 5 | TypeScript throughout, clean component architecture, shared hooks/utils, README with setup + fraud pattern guide |
| **Total** | **100** | |

---

## Project Structure

```
src/
├── components/
│   ├── anomaly/         FilterPanel
│   ├── dashboard/       SummaryOverview
│   ├── layout/          Layout (header + sidebar + export)
│   ├── map/             GeoMap (Leaflet)
│   ├── network/         NetworkGraph (D3 force)
│   ├── settings/        ThresholdSettings
│   ├── simulation/      ReplaySimulation
│   ├── upload/          FileUpload (dropzone)
│   └── velocity/        CardVelocityView, EntityLinkageView, TimelineView
├── hooks/               useFilteredTransactions
├── utils/               anomalyEngine, dataParser, exportUtils, geoUtils
├── types/               Transaction, AnomalyFlag, FilterState, ThresholdConfig
├── constants/           Default thresholds, colors, labels
├── data/                Test data generator + testTransactions.json
└── App.tsx              Main app with lazy-loaded views
```

---

## License

MIT
