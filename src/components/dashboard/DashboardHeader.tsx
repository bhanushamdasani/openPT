import React from 'react';
import { Flame } from 'lucide-react';
import { haptic } from '../../utils/haptics';

interface Props {
  name: string;
  greeting: string;
  dateLabel: string;
  streakDays: number;
  hasNotification?: boolean;
  onOpenSleep: () => void;
  onOpenProfile?: () => void;
}

export const DashboardHeader: React.FC<Props> = ({
  name,
  greeting,
  dateLabel,
  streakDays,
  onOpenSleep
}) => {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-text)]">
          {dateLabel}
        </p>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight truncate mt-0.5">
          {greeting}, {name}
        </h1>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onOpenSleep();
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] px-3.5 text-xs font-bold tabular-nums active:scale-95 transition-all shadow-sm"
          aria-label="Open Sleep and Recovery"
        >
          <Flame className="w-4 h-4 text-[var(--accent-text)]" />
          <span>{streakDays}d</span>
          <span className="text-[var(--text-muted)] font-medium hidden sm:inline">Streak</span>
        </button>
      </div>
    </div>
  );
};
