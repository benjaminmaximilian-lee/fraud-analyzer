import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Settings,
  RotateCcw,
  Check,
  ShieldAlert,
  Zap,
  CreditCard,
  Globe,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type { Transaction, ThresholdConfig } from '../../types';
import { DEFAULT_THRESHOLDS, ANOMALY_LABELS } from '../../constants';
import { detectAnomalies } from '../../utils/anomalyEngine';

interface ThresholdSettingsProps {
  thresholds: ThresholdConfig;
  onThresholdsChange: (t: ThresholdConfig) => void;
  transactions: Transaction[];
}

export function ThresholdSettings({
  thresholds,
  onThresholdsChange,
  transactions,
}: ThresholdSettingsProps) {
  const [draft, setDraft] = useState<ThresholdConfig>({ ...thresholds });
  const [hasChanges, setHasChanges] = useState(false);

  const update = (partial: Partial<ThresholdConfig>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
    setHasChanges(true);
  };

  // Live preview of flag counts with draft settings
  const preview = useMemo(() => {
    if (transactions.length === 0) return null;
    const flagged = detectAnomalies(transactions, draft);
    const totalFlagged = flagged.filter((t) => t.flags.length > 0).length;
    const byType: Record<string, number> = {};
    for (const t of flagged) {
      for (const f of t.flags) {
        byType[f.type] = (byType[f.type] || 0) + 1;
      }
    }
    return { totalFlagged, byType, total: flagged.length };
  }, [transactions, draft]);

  // Current config flag counts for comparison
  const currentCounts = useMemo(() => {
    if (transactions.length === 0) return null;
    const flagged = detectAnomalies(transactions, thresholds);
    return flagged.filter((t) => t.flags.length > 0).length;
  }, [transactions, thresholds]);

  const handleApply = () => {
    onThresholdsChange(draft);
    setHasChanges(false);
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_THRESHOLDS });
    setHasChanges(true);
  };

  const diff = preview && currentCounts !== null ? preview.totalFlagged - currentCounts : 0;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3">
        <Settings size={24} className="text-slate-500" />
        <div>
          <h2 className="text-xl font-bold text-slate-900">Detection Thresholds</h2>
          <p className="text-sm text-slate-500">
            Adjust anomaly detection sensitivity. Changes preview in real-time.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings panel */}
        <div className="lg:col-span-2 space-y-4">
          {/* Card Velocity */}
          <SettingsCard
            icon={<Zap size={18} className="text-warning-500" />}
            title="Card Velocity Detection"
            description="Flag cards used multiple times in a short window"
          >
            <SliderField
              label="Minimum transactions"
              value={draft.cardVelocityCount}
              min={1}
              max={20}
              onChange={(v) => update({ cardVelocityCount: v })}
              suffix=" txns"
            />
            <SliderField
              label="Time window"
              value={draft.cardVelocityWindowMinutes}
              min={1}
              max={60}
              onChange={(v) => update({ cardVelocityWindowMinutes: v })}
              suffix=" min"
            />
          </SettingsCard>

          {/* Multi-Card */}
          <SettingsCard
            icon={<CreditCard size={18} className="text-primary-500" />}
            title="Multi-Card Detection"
            description="Flag entities (IP/email/device) linked to many different cards"
          >
            <SliderField
              label="Minimum unique cards"
              value={draft.multiCardCount}
              min={1}
              max={30}
              onChange={(v) => update({ multiCardCount: v })}
              suffix=" cards"
            />
            <SliderField
              label="Time window"
              value={draft.multiCardWindowMinutes}
              min={1}
              max={120}
              onChange={(v) => update({ multiCardWindowMinutes: v })}
              suffix=" min"
            />
          </SettingsCard>

          {/* Toggles */}
          <SettingsCard
            icon={<Globe size={18} className="text-success-500" />}
            title="Geographic Mismatch"
            description="Flag when card issuing country differs from transaction or shipping country"
          >
            <ToggleField
              label="Enable geo mismatch detection"
              checked={draft.enableGeoMismatch}
              onChange={(v) => update({ enableGeoMismatch: v })}
            />
          </SettingsCard>

          <SettingsCard
            icon={<XCircle size={18} className="text-danger-500" />}
            title="Decline → Approve Pattern"
            description="Flag cards with rapid declines followed by an approval (card testing)"
          >
            <ToggleField
              label="Enable decline-then-approve detection"
              checked={draft.enableDeclineThenApprove}
              onChange={(v) => update({ enableDeclineThenApprove: v })}
            />
          </SettingsCard>

          <SettingsCard
            icon={<TrendingUp size={18} className="text-purple-500" />}
            title="Amount Escalation"
            description="Flag cards with small test amounts followed by large purchases"
          >
            <ToggleField
              label="Enable amount escalation detection"
              checked={draft.enableAmountEscalation}
              onChange={(v) => update({ enableAmountEscalation: v })}
            />
            {draft.enableAmountEscalation && (
              <SliderField
                label="Escalation multiplier"
                value={draft.amountEscalationMultiplier}
                min={2}
                max={100}
                onChange={(v) => update({ amountEscalationMultiplier: v })}
                suffix="x"
              />
            )}
          </SettingsCard>
        </div>

        {/* Preview panel */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sticky top-6">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
              <ShieldAlert size={16} className="text-danger-500" />
              Live Preview
            </h3>

            {preview && (
              <div className="space-y-4">
                <div className="text-center">
                  <motion.p
                    key={preview.totalFlagged}
                    initial={{ scale: 1.2, color: '#dc2626' }}
                    animate={{ scale: 1, color: '#0f172a' }}
                    className="text-4xl font-bold"
                  >
                    {preview.totalFlagged}
                  </motion.p>
                  <p className="text-sm text-slate-500">
                    of {preview.total} transactions flagged
                    <span className="text-xs ml-1">
                      ({((preview.totalFlagged / preview.total) * 100).toFixed(1)}%)
                    </span>
                  </p>
                  {hasChanges && diff !== 0 && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={`text-sm font-medium mt-1 ${
                        diff > 0 ? 'text-danger-600' : 'text-success-600'
                      }`}
                    >
                      {diff > 0 ? `+${diff} more` : `${diff} fewer`} than current
                    </motion.p>
                  )}
                </div>

                <div className="space-y-2">
                  {Object.entries(preview.byType).map(([type, count]) => (
                    <div key={type} className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        {ANOMALY_LABELS[type] || type}
                      </span>
                      <span className="font-bold text-slate-900">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="mt-6 flex gap-2">
              <button
                onClick={handleApply}
                disabled={!hasChanges}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg
                           hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm font-medium"
              >
                <Check size={16} />
                Apply
              </button>
              <button
                onClick={handleReset}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-600 rounded-lg
                           hover:bg-slate-200 cursor-pointer text-sm"
              >
                <RotateCcw size={16} />
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsCard({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      </div>
      <p className="text-xs text-slate-400 mb-4">{description}</p>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  onChange,
  suffix = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs text-slate-600">{label}</label>
        <span className="text-sm font-bold text-slate-900">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer
                   accent-primary-600"
      />
      <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
        <span>{min}{suffix}</span>
        <span>{max}{suffix}</span>
      </div>
    </div>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between cursor-pointer">
      <span className="text-xs text-slate-600">{label}</span>
      <div
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5 rounded-full transition-colors ${
          checked ? 'bg-primary-600' : 'bg-slate-300'
        }`}
      >
        <div
          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </div>
    </label>
  );
}
