import React, { useState } from 'react';
import { Flame, Sunrise, X } from 'lucide-react';
import { haptic } from '../../utils/haptics';

interface Props {
  name: string;
  greeting: string;
  dateLabel: string;
  streakDays: number;
  wakeTime: string;
  onClockInWake: (wakeHHMM: string) => void;
  onOpenSleep: () => void;
  onOpenProfile?: () => void;
}

export const DashboardHeader: React.FC<Props> = ({
  name,
  greeting,
  dateLabel,
  streakDays,
  wakeTime,
  onClockInWake,
  onOpenSleep
}) => {
  const [wakeModalOpen, setWakeModalOpen] = useState(false);
  const [wakeInput, setWakeInput] = useState(wakeTime);

  const handleWokeNow = () => {
    haptic('success');
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    onClockInWake(hhmm);
    setWakeModalOpen(false);
  };

  const handleSaveWake = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{2}:\d{2}$/.test(wakeInput)) return;
    haptic('success');
    onClockInWake(wakeInput);
    setWakeModalOpen(false);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {dateLabel}
          </p>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] truncate mt-0.5">
            {greeting}, {name}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              haptic('tap');
              setWakeInput(wakeTime);
              setWakeModalOpen(true);
            }}
            className="h-10 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] px-3 text-xs font-mono font-semibold tabular-nums active:scale-95 transition-all shadow-sm"
            aria-label="Edit wake-up time"
            title="Edit today's wake-up time"
          >
            <Sunrise className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span>{wakeTime}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              haptic('tap');
              onOpenSleep();
            }}
            className="h-10 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] px-3 text-xs font-bold tabular-nums active:scale-95 transition-all shadow-sm"
            aria-label="Open Sleep and Recovery"
          >
            <Flame className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>{streakDays}d</span>
            <span className="text-[var(--text-muted)] font-medium hidden sm:inline">Streak</span>
          </button>
        </div>
      </div>

      {wakeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setWakeModalOpen(false)}
        >
          <form
            onSubmit={handleSaveWake}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-2xl rounded-b-none sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sunrise className="w-4 h-4 text-[#00F0FF]" />
                <h2 className="text-base font-bold">Wake-Up Time</h2>
              </div>
              <button
                type="button"
                onClick={() => setWakeModalOpen(false)}
                className="p-1.5 rounded-lg bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--text-muted)]">
              Updating your wake time re-syncs today’s meals, workout, and bedtime.
            </p>

            <input
              type="time"
              required
              value={wakeInput}
              onChange={(e) => setWakeInput(e.target.value)}
              className="w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3.5 py-2.5 text-base font-mono text-[var(--text)]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleWokeNow}
                className="h-11 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-semibold hover:border-[var(--text-muted)]/40 active:scale-95 transition-all"
              >
                Woke Up Now
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black text-xs font-bold active:scale-95 transition-all"
              >
                Save &amp; Sync
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
