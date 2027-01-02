import React from 'react';
import { Check, Clock } from 'lucide-react';
import { WakeSyncedTask } from '../../utils/calculations';
import { haptic } from '../../utils/haptics';

interface Props {
  task: WakeSyncedTask | undefined;
  hasActiveSession?: boolean;
  onQuickLog: (task: WakeSyncedTask) => void;
  onSnooze: () => void;
}

export const HeroActionCard: React.FC<Props> = ({ task, hasActiveSession, onQuickLog, onSnooze }) => {
  if (!task) {
    return (
      <div className="card-glass p-6 text-center space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-text)]">
          Session Complete
        </div>
        <div className="text-base font-bold">All training &amp; nutrition blocks logged today.</div>
      </div>
    );
  }

  const actionLabel =
    task.kind === 'meal'
      ? `Log ${task.mealSlot ?? 'Meal'}`
      : task.kind === 'workout'
      ? hasActiveSession
        ? 'Resume Lift'
        : 'Start Lift'
      : 'Mark Done';

  return (
    <div className="card-glass border-[var(--accent-border)] p-5 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-text)] tabular-nums">
            <span>Next Up</span>
            <span className="opacity-40">·</span>
            <span className="font-mono">{task.time}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight leading-snug">{task.title}</h2>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{task.subtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            haptic('success');
            onQuickLog(task);
          }}
          className="h-11 w-full rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all shadow-sm px-3"
        >
          <Check className="w-4 h-4 shrink-0" /> <span className="truncate">{actionLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onSnooze();
          }}
          className="h-11 w-full rounded-xl bg-[var(--surface-elevated)]/90 border border-[var(--border)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all hover:border-[var(--text-muted)]/40 px-3"
        >
          <Clock className="w-4 h-4 text-[#00F0FF] shrink-0" /> <span>+30m Shift</span>
        </button>
      </div>
    </div>
  );
};
