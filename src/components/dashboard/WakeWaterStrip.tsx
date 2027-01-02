import React, { useEffect, useState } from 'react';
import { Droplets, Sunrise, X } from 'lucide-react';
import { haptic } from '../../utils/haptics';

interface Props {
  wakeTime: string;
  waterLiters: number;
  waterTarget: number;
  onClockInWake: (wakeHHMM: string) => void;
  onAddWater: (deltaLiters: number) => void;
}

export const WakeWaterStrip: React.FC<Props> = ({
  wakeTime,
  waterLiters,
  waterTarget,
  onClockInWake,
  onAddWater
}) => {
  const [wakeModalOpen, setWakeModalOpen] = useState(false);
  const [wakeInput, setWakeInput] = useState(wakeTime);

  useEffect(() => {
    if (!wakeModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWakeModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [wakeModalOpen]);

  const waterPct = Math.min(100, Math.round((waterLiters / Math.max(0.5, waterTarget)) * 100));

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
      <div className="grid grid-cols-2 gap-3">
        {/* Wake-Up Tile */}
        <button
          type="button"
          onClick={() => {
            haptic('tap');
            setWakeInput(wakeTime);
            setWakeModalOpen(true);
          }}
          className="card p-4 text-left flex flex-col justify-between min-h-[116px] hover:border-[#C6FF00]/40 active:scale-[0.98] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Wake-Up</span>
            <Sunrise className="w-4 h-4 text-[#00F0FF]" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-mono font-bold tracking-tight tabular-nums">
              {wakeTime}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">Tap to adjust</div>
          </div>
        </button>

        {/* Water Intake Tile with Smooth Animated Fill */}
        <div className="card relative overflow-hidden p-4 flex flex-col justify-between min-h-[116px]">
          <div
            className="absolute inset-x-0 bottom-0 bg-[#00F0FF]/12 dark:bg-[#00F0FF]/10 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
            style={{ height: `${waterPct}%` }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 h-0.5 bg-[#00F0FF]/50 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
            style={{ bottom: `${waterPct}%`, opacity: waterPct > 0 ? 0.6 : 0 }}
            aria-hidden="true"
          />

          <div className="relative flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Water</span>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-mono text-[#00F0FF] tabular-nums">{waterPct}%</span>
              <Droplets className="w-3.5 h-3.5 text-[#00F0FF]" />
            </div>
          </div>

          <div className="relative mt-1">
            <div className="text-lg font-mono font-bold tracking-tight tabular-nums">
              {waterLiters.toFixed(1)}L{' '}
              <span className="text-xs font-normal text-[var(--text-muted)]">/ {waterTarget}L</span>
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => {
                  haptic('tap');
                  onAddWater(0.25);
                }}
                className="flex-1 h-9 rounded-xl bg-[var(--surface-elevated)]/90 border border-[var(--border)] text-xs font-mono font-semibold hover:border-[#00F0FF]/50 active:scale-95 transition-all"
              >
                +250
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic('tap');
                  onAddWater(0.5);
                }}
                className="flex-1 h-9 rounded-xl bg-[var(--surface-elevated)]/90 border border-[var(--border)] text-xs font-mono font-semibold hover:border-[#00F0FF]/50 active:scale-95 transition-all"
              >
                +500
              </button>
            </div>
          </div>
        </div>
      </div>

      {wakeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:backdrop-blur-sm p-0 sm:p-4"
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
                className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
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
