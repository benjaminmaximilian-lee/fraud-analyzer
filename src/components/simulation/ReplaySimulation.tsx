import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Square,
  SkipForward,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  ShieldAlert,
  CreditCard,
} from 'lucide-react';
import type { TransactionWithFlags } from '../../types';
import { STATUS_COLORS, SEVERITY_COLORS } from '../../constants';

interface ReplaySimulationProps {
  transactions: TransactionWithFlags[];
}

interface LiveAlert {
  id: string;
  timestamp: string;
  message: string;
  severity: string;
  type: 'velocity' | 'multi_card' | 'geo_mismatch' | 'decline_then_approve' | 'amount_escalation';
}

type Speed = 1 | 2 | 5 | 10 | 50;

export function ReplaySimulation({ transactions }: ReplaySimulationProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [speed, setSpeed] = useState<Speed>(5);
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [velocityAlert, setVelocityAlert] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alertDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sorted = useMemo(
    () =>
      [...transactions].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ),
    [transactions]
  );

  const visible = sorted.slice(0, currentIndex);
  const approvedCount = visible.filter((t) => t.status === 'approved').length;
  const declinedCount = visible.filter((t) => t.status === 'declined').length;
  const pendingCount = visible.filter((t) => t.status === 'pending').length;
  const flaggedCount = visible.filter((t) => t.flags.length > 0).length;
  const currentTxn = currentIndex > 0 ? sorted[currentIndex - 1] : null;

  const progress = sorted.length > 0 ? (currentIndex / sorted.length) * 100 : 0;

  const checkForAlerts = useCallback(
    (idx: number) => {
      const txn = sorted[idx];
      if (!txn || txn.flags.length === 0) return;

      const seenDescriptions = new Set(alerts.map((a) => a.message));

      for (const flag of txn.flags) {
        if (seenDescriptions.has(flag.description)) continue;

        const newAlert: LiveAlert = {
          id: `${txn.id}-${flag.type}-${Date.now()}`,
          timestamp: txn.timestamp,
          message: flag.description,
          severity: flag.severity,
          type: flag.type,
        };

        setAlerts((prev) => [newAlert, ...prev].slice(0, 50));

        if (flag.type === 'velocity' || flag.type === 'multi_card') {
          setVelocityAlert(true);
          if (alertDismissRef.current) clearTimeout(alertDismissRef.current);
          alertDismissRef.current = setTimeout(() => setVelocityAlert(false), 3000);
        }
      }
    },
    [sorted, alerts]
  );

  const step = useCallback(() => {
    setCurrentIndex((prev) => {
      if (prev >= sorted.length) {
        setIsPlaying(false);
        return prev;
      }
      checkForAlerts(prev);
      return prev + 1;
    });
  }, [sorted.length, checkForAlerts]);

  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    // Calculate delay based on time difference between transactions
    const baseDelay = 200 / speed;

    const tick = () => {
      step();
      timerRef.current = setTimeout(tick, baseDelay);
    };

    timerRef.current = setTimeout(tick, baseDelay);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPlaying, speed, step]);

  const handlePlay = () => setIsPlaying(true);
  const handlePause = () => setIsPlaying(false);
  const handleStop = () => {
    setIsPlaying(false);
    setCurrentIndex(0);
    setAlerts([]);
    setVelocityAlert(false);
  };
  const handleSkip = () => {
    // Skip to next flagged transaction
    for (let i = currentIndex; i < sorted.length; i++) {
      if (sorted[i].flags.length > 0) {
        setCurrentIndex(i + 1);
        checkForAlerts(i);
        return;
      }
    }
    // No more flagged, go to end
    setCurrentIndex(sorted.length);
    setIsPlaying(false);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    const newIdx = Math.round(pct * sorted.length);
    setCurrentIndex(Math.max(0, Math.min(newIdx, sorted.length)));
  };

  // Recent transactions (last 15)
  const recentTxns = visible.slice(-15).reverse();

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Replay Simulation</h2>

      {/* Velocity Alert Banner */}
      <AnimatePresence>
        {velocityAlert && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-danger-600 text-white px-6 py-3 rounded-xl flex items-center gap-3 shadow-lg"
          >
            <AlertTriangle size={24} className="animate-pulse" />
            <div>
              <p className="font-bold text-lg">VELOCITY ALERT</p>
              <p className="text-sm opacity-90">Suspicious pattern detected — potential velocity attack in progress</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls + Progress */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        {/* Progress bar */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-slate-400 mb-1">
            <span>{currentIndex > 0 ? format(new Date(sorted[0].timestamp), 'HH:mm:ss') : '--:--:--'}</span>
            <span>
              {currentTxn ? format(new Date(currentTxn.timestamp), 'HH:mm:ss') : '--:--:--'}
            </span>
            <span>
              {sorted.length > 0
                ? format(new Date(sorted[sorted.length - 1].timestamp), 'HH:mm:ss')
                : '--:--:--'}
            </span>
          </div>
          <div
            className="w-full h-3 bg-slate-100 rounded-full cursor-pointer relative overflow-hidden"
            onClick={handleSeek}
          >
            <div
              className="h-full bg-primary-500 rounded-full transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
            {/* Mark flagged transactions on the bar */}
            {sorted.map((t, i) =>
              t.flags.length > 0 ? (
                <div
                  key={t.id}
                  className="absolute top-0 w-0.5 h-full bg-danger-500"
                  style={{ left: `${(i / sorted.length) * 100}%` }}
                />
              ) : null
            )}
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            {!isPlaying ? (
              <button
                onClick={handlePlay}
                disabled={currentIndex >= sorted.length}
                className="p-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 cursor-pointer"
              >
                <Play size={20} />
              </button>
            ) : (
              <button
                onClick={handlePause}
                className="p-2.5 bg-warning-500 text-white rounded-lg hover:bg-warning-600 cursor-pointer"
              >
                <Pause size={20} />
              </button>
            )}
            <button
              onClick={handleStop}
              className="p-2.5 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300 cursor-pointer"
            >
              <Square size={20} />
            </button>
            <button
              onClick={handleSkip}
              className="p-2.5 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300 cursor-pointer"
              title="Skip to next flagged"
            >
              <SkipForward size={20} />
            </button>
          </div>

          {/* Speed selector */}
          <div className="flex items-center gap-1 ml-2">
            {([1, 2, 5, 10, 50] as Speed[]).map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`px-2.5 py-1 text-xs rounded cursor-pointer ${
                  speed === s
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <span className="text-sm text-slate-500 ml-auto">
            {currentIndex} / {sorted.length} transactions
          </span>
        </div>

        {/* Live counters */}
        <div className="grid grid-cols-5 gap-3 mt-4">
          <Counter
            icon={<CreditCard size={16} />}
            label="Total"
            value={visible.length}
            color="text-slate-700"
          />
          <Counter
            icon={<CheckCircle size={16} />}
            label="Approved"
            value={approvedCount}
            color="text-success-600"
          />
          <Counter
            icon={<XCircle size={16} />}
            label="Declined"
            value={declinedCount}
            color="text-danger-600"
          />
          <Counter
            icon={<Clock size={16} />}
            label="Pending"
            value={pendingCount}
            color="text-warning-600"
          />
          <Counter
            icon={<ShieldAlert size={16} />}
            label="Flagged"
            value={flaggedCount}
            color="text-danger-700"
            highlight={flaggedCount > 0}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent transactions */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-700">Live Transaction Feed</h3>
          </div>
          <div className="max-h-[400px] overflow-y-auto">
            <AnimatePresence initial={false}>
              {recentTxns.map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`px-5 py-2.5 border-b border-slate-50 flex items-center gap-3 text-xs ${
                    t.flags.length > 0 ? 'bg-danger-50/50' : ''
                  }`}
                >
                  <span className="font-mono text-slate-400 w-16 shrink-0">
                    {format(new Date(t.timestamp), 'HH:mm:ss')}
                  </span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[t.status] }}
                  />
                  <span className="font-mono truncate w-20 shrink-0">
                    {t.cardFingerprint.slice(5, 13)}
                  </span>
                  <span className="text-slate-600 w-16 text-right shrink-0">
                    ${t.amount.toFixed(2)}
                  </span>
                  <span className="text-slate-400 truncate flex-1">{t.email}</span>
                  {t.flags.length > 0 && (
                    <div className="flex items-center gap-0.5">
                      {t.flags.map((f, i) => (
                        <span
                          key={i}
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: SEVERITY_COLORS[f.severity] }}
                        />
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            {recentTxns.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-400">
                Press Play to start replay
              </div>
            )}
          </div>
        </div>

        {/* Live Alerts */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
            <ShieldAlert size={16} className="text-danger-500" />
            <h3 className="text-sm font-semibold text-slate-700">Live Alerts</h3>
            {alerts.length > 0 && (
              <span className="text-xs bg-danger-100 text-danger-700 px-2 py-0.5 rounded-full ml-auto">
                {alerts.length}
              </span>
            )}
          </div>
          <div className="max-h-[400px] overflow-y-auto">
            <AnimatePresence initial={false}>
              {alerts.map((alert) => (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="px-5 py-3 border-b border-slate-50"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: SEVERITY_COLORS[alert.severity] || '#94a3b8' }}
                    />
                    <span className="text-xs font-semibold uppercase" style={{ color: SEVERITY_COLORS[alert.severity] }}>
                      {alert.severity}
                    </span>
                    <span className="text-[10px] text-slate-400 ml-auto">
                      {format(new Date(alert.timestamp), 'HH:mm:ss')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{alert.message}</p>
                </motion.div>
              ))}
            </AnimatePresence>
            {alerts.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-400">
                No alerts yet. Alerts trigger when anomalies are detected.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Counter({
  icon,
  label,
  value,
  color,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 ${
        highlight ? 'border-danger-200 bg-danger-50' : 'border-slate-200 bg-slate-50'
      }`}
    >
      <div className={`flex items-center gap-1.5 ${color}`}>
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  );
}
