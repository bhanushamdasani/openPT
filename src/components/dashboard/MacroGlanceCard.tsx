import React from 'react';
import { ArrowRight, Droplets } from 'lucide-react';
import { haptic } from '../../utils/haptics';

interface Props {
  proteinLogged: number;
  proteinTarget: number;
  kcalLogged: number;
  kcalTarget: number;
  waterLiters: number;
  waterTarget: number;
  onAddWater: (deltaLiters: number) => void;
  onOpenAnalytics: () => void;
}

export const MacroGlanceCard: React.FC<Props> = ({
  proteinLogged,
  proteinTarget,
  kcalLogged,
  kcalTarget,
  waterLiters,
  waterTarget,
  onAddWater,
  onOpenAnalytics
}) => {
  const proteinPct = Math.min(100, Math.round((proteinLogged / Math.max(1, proteinTarget)) * 100));
  const kcalPct = Math.min(100, Math.round((kcalLogged / Math.max(1, kcalTarget)) * 100));
  const proteinLeft = Math.max(0, Math.round(proteinTarget - proteinLogged));
  const kcalLeft = Math.max(0, Math.round(kcalTarget - kcalLogged));

  return (
    <div className="card p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between h-8">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
          Fuel &amp; Hydration
        </span>
        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onOpenAnalytics();
          }}
          className="h-8 px-2 -mr-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] active:scale-95 transition-all"
        >
          Analytics <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card-elevated p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)] font-medium">Protein</span>
            <span className="font-mono font-bold text-[var(--accent-text)] tabular-nums">{proteinPct}%</span>
          </div>
          <div className="text-lg font-mono font-bold tabular-nums tracking-tight">
            {Math.round(proteinLogged)}g <span className="text-xs font-medium text-[var(--text-muted)]">/ {proteinTarget}g</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{proteinLeft}g remaining</div>
          <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div className="h-full bg-[#C6FF00] transition-all duration-300" style={{ width: `${proteinPct}%` }} />
          </div>
        </div>

        <div className="card-elevated p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)] font-medium">Calories</span>
            <span className="font-mono font-bold text-[#00F0FF] tabular-nums">{kcalPct}%</span>
          </div>
          <div className="text-lg font-mono font-bold tabular-nums tracking-tight">
            {Math.round(kcalLogged)} <span className="text-xs font-medium text-[var(--text-muted)]">/ {kcalTarget}</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{kcalLeft} kcal remaining</div>
          <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div className="h-full bg-[#00F0FF] transition-all duration-300" style={{ width: `${kcalPct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-[var(--border)]">
        <div className="flex items-center gap-2 text-xs tabular-nums">
          <Droplets className="w-4 h-4 text-[#00F0FF] shrink-0" />
          <span className="font-mono font-bold">{waterLiters.toFixed(1)}L</span>
          <span className="text-[var(--text-muted)]">/ {waterTarget}L</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              haptic('tap');
              onAddWater(0.25);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-bold active:scale-95 transition-all"
          >
            +250ml
          </button>
          <button
            type="button"
            onClick={() => {
              haptic('tap');
              onAddWater(0.5);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-bold active:scale-95 transition-all"
          >
            +500ml
          </button>
        </div>
      </div>
    </div>
  );
};
