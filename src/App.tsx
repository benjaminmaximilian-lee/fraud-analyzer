import { useState, lazy, Suspense } from 'react';
import type { Transaction, TransactionWithFlags, FilterState, ThresholdConfig } from './types';
import { DEFAULT_THRESHOLDS } from './constants';
import { Layout } from './components/layout/Layout';
import { FileUpload } from './components/upload/FileUpload';
import { detectAnomalies } from './utils/anomalyEngine';
import { computeSummary } from './utils/dataParser';

// Lazy load heavy views
const SummaryOverview = lazy(() => import('./components/dashboard/SummaryOverview').then(m => ({ default: m.SummaryOverview })));
const CardVelocityView = lazy(() => import('./components/velocity/CardVelocityView').then(m => ({ default: m.CardVelocityView })));
const EntityLinkageView = lazy(() => import('./components/velocity/EntityLinkageView').then(m => ({ default: m.EntityLinkageView })));
const TimelineView = lazy(() => import('./components/velocity/TimelineView').then(m => ({ default: m.TimelineView })));
const NetworkGraph = lazy(() => import('./components/network/NetworkGraph').then(m => ({ default: m.NetworkGraph })));
const GeoMap = lazy(() => import('./components/map/GeoMap').then(m => ({ default: m.GeoMap })));
const ReplaySimulation = lazy(() => import('./components/simulation/ReplaySimulation').then(m => ({ default: m.ReplaySimulation })));
const ThresholdSettings = lazy(() => import('./components/settings/ThresholdSettings').then(m => ({ default: m.ThresholdSettings })));

type ActiveView = 'overview' | 'velocity' | 'entities' | 'timeline' | 'network' | 'map' | 'simulation' | 'settings';

function ViewLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="flex flex-col items-center gap-3">
        <div className="animate-spin h-8 w-8 border-4 border-primary-200 border-t-primary-600 rounded-full" />
        <p className="text-sm text-slate-400">Loading view...</p>
      </div>
    </div>
  );
}

function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [flaggedTransactions, setFlaggedTransactions] = useState<TransactionWithFlags[]>([]);
  const [thresholds, setThresholds] = useState<ThresholdConfig>(DEFAULT_THRESHOLDS);
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [filters, setFilters] = useState<FilterState>({
    timeRange: { start: null, end: null },
    status: ['approved', 'declined', 'pending'],
    flaggedOnly: false,
    searchEntity: '',
    anomalyTypes: [],
    countries: [],
    amountRange: { min: null, max: null },
  });

  const handleDataLoaded = (data: Transaction[]) => {
    setTransactions(data);
    const flagged = detectAnomalies(data, thresholds);
    setFlaggedTransactions(flagged);
    setActiveView('overview');
  };

  const handleThresholdsChange = (newThresholds: ThresholdConfig) => {
    setThresholds(newThresholds);
    if (transactions.length > 0) {
      const flagged = detectAnomalies(transactions, newThresholds);
      setFlaggedTransactions(flagged);
    }
  };

  const summary = transactions.length > 0 ? computeSummary(flaggedTransactions) : null;

  const hasData = transactions.length > 0;

  return (
    <Layout activeView={activeView} onViewChange={setActiveView} hasData={hasData} transactions={flaggedTransactions} filters={filters}>
      {!hasData ? (
        <FileUpload onDataLoaded={handleDataLoaded} />
      ) : (
        <Suspense fallback={<ViewLoader />}>
          {activeView === 'overview' && summary && (
            <SummaryOverview
              summary={summary}
              flaggedTransactions={flaggedTransactions}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeView === 'velocity' && (
            <CardVelocityView
              transactions={flaggedTransactions}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeView === 'entities' && (
            <EntityLinkageView
              transactions={flaggedTransactions}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeView === 'timeline' && (
            <TimelineView
              transactions={flaggedTransactions}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeView === 'network' && (
            <NetworkGraph
              transactions={flaggedTransactions}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeView === 'map' && (
            <GeoMap
              transactions={flaggedTransactions}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeView === 'simulation' && (
            <ReplaySimulation transactions={flaggedTransactions} />
          )}
          {activeView === 'settings' && (
            <ThresholdSettings
              thresholds={thresholds}
              onThresholdsChange={handleThresholdsChange}
              transactions={transactions}
            />
          )}
        </Suspense>
      )}
    </Layout>
  );
}

export default App;
