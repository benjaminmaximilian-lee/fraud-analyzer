import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Zap,
  Users,
  Clock,
  Network,
  Globe,
  Play,
  Settings,
  ShieldAlert,
  Download,
} from 'lucide-react';
import type { TransactionWithFlags, FilterState } from '../../types';
import { exportTransactionsCSV } from '../../utils/exportUtils';
import { useFilteredTransactions } from '../../hooks/useFilteredTransactions';

type ActiveView = 'overview' | 'velocity' | 'entities' | 'timeline' | 'network' | 'map' | 'simulation' | 'settings';

interface NavItem {
  id: ActiveView;
  label: string;
  icon: ReactNode;
}

const navItems: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={20} /> },
  { id: 'velocity', label: 'Card Velocity', icon: <Zap size={20} /> },
  { id: 'entities', label: 'Entity Linkage', icon: <Users size={20} /> },
  { id: 'timeline', label: 'Timeline', icon: <Clock size={20} /> },
  { id: 'network', label: 'Network Graph', icon: <Network size={20} /> },
  { id: 'map', label: 'Geo Map', icon: <Globe size={20} /> },
  { id: 'simulation', label: 'Replay', icon: <Play size={20} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={20} /> },
];

interface LayoutProps {
  children: ReactNode;
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  hasData: boolean;
  transactions?: TransactionWithFlags[];
  filters?: FilterState;
}

export function Layout({ children, activeView, onViewChange, hasData, transactions, filters }: LayoutProps) {
  const defaultFilters: FilterState = {
    timeRange: { start: null, end: null },
    status: ['approved', 'declined', 'pending'],
    flaggedOnly: false,
    searchEntity: '',
    anomalyTypes: [],
    countries: [],
    amountRange: { min: null, max: null },
  };

  const { filtered } = useFilteredTransactions(transactions || [], filters || defaultFilters);

  const handleExportFlagged = () => {
    if (!transactions) return;
    const flagged = filtered.filter((t) => t.flags.length > 0);
    exportTransactionsCSV(flagged, `flagged_transactions_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleExportAll = () => {
    if (!filtered.length) return;
    exportTransactionsCSV(filtered, `all_transactions_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-slate-900 text-white px-6 py-3 flex items-center gap-3 shadow-lg">
        <ShieldAlert size={28} className="text-danger-400" />
        <div className="flex-1">
          <h1 className="text-lg font-bold tracking-tight">Fraud Pattern Analyzer</h1>
          <p className="text-xs text-slate-400">Estrela Marketplace — Velocity Attack Detection</p>
        </div>
        {hasData && transactions && transactions.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportFlagged}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-danger-600 hover:bg-danger-700
                         rounded-lg cursor-pointer transition-colors"
            >
              <Download size={14} />
              Export Flagged
            </button>
            <button
              onClick={handleExportAll}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600
                         rounded-lg cursor-pointer transition-colors"
            >
              <Download size={14} />
              Export All
            </button>
          </div>
        )}
      </header>

      <div className="flex flex-1">
        {/* Sidebar */}
        {hasData && (
          <nav className="w-56 bg-slate-800 text-slate-300 flex flex-col py-4 shrink-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={`flex items-center gap-3 px-5 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                  activeView === item.id
                    ? 'bg-primary-600/20 text-white border-r-2 border-primary-400'
                    : 'hover:bg-slate-700/50 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        )}

        {/* Main content */}
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
