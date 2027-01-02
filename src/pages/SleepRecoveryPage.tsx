import React, { useEffect, useState } from 'react';
import { AppState, SleepRecoveryLog } from '../types';
import { calculateReadiness, generateDynamicScheduleForWakeTime } from '../utils/calculations';
import { getTodayISO } from '../data/defaultData';
import { Moon, CheckCircle2, Coffee } from 'lucide-react';

interface Props {
  state: AppState;
  onSaveSleep: (log: SleepRecoveryLog) => void;
}

export const SleepRecoveryPage: React.FC<Props> = ({ state, onSaveSleep }) => {
  const today = getTodayISO();
  const initial: SleepRecoveryLog = state.sleepLogs[today] ?? {
    date: today,
    bedtime: '22:00',
    wakeTime: '03:00',
    nightSleepHours: 5.0,
    morningSecondSleepHours: 2.0,
    napHours: 0,
    sleepQuality: 4,
    energyOnWaking: 4,
    muscleSoreness: 2,
    caffeineCutoffMet: true,
    notes: ''
  };

  const [form, setForm] = useState<SleepRecoveryLog>(initial);
  const [savedToast, setSavedToast] = useState(false);

  const clockedWake = state.wakeClockInByDate?.[today];
  const dynSchedule = generateDynamicScheduleForWakeTime(clockedWake ?? state.profile.wakeTime, state.profile);

  useEffect(() => {
    if (state.sleepLogs[today]) {
      setForm(state.sleepLogs[today]);
    }
  }, [state.sleepLogs[today]]);

  const readiness = calculateReadiness(form);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSleep(form);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sleep &amp; Recovery</h1>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
          Track sleep duration, caffeine cutoff, and recovery readiness.
        </p>
      </div>

      {/* Readiness Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="text-xs text-[var(--text-muted)]">Total 24h Sleep</div>
          <div className="text-3xl font-bold tabular-nums mt-1 text-violet-400">
            {readiness.totalSleepHours}h
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            Est. Sleep Debt: <span className="font-semibold">{readiness.sleepDebtHours}h</span> (vs 7.5h target)
          </div>
        </div>

        <div className="card p-5">
          <div className="text-xs text-[var(--text-muted)]">Estimated Readiness</div>
          <div className="text-3xl font-bold tabular-nums mt-1 text-[var(--accent-text)]">
            {readiness.score}/100
          </div>
          <div className="text-xs font-semibold mt-1">{readiness.label}</div>
        </div>

        <div className="card p-5 flex flex-col justify-between">
          <div className="text-xs text-[var(--text-muted)]">Training Guidance</div>
          <p className="text-xs mt-1 leading-relaxed">{readiness.recommendation}</p>
          <p className="text-[10px] text-[var(--text-muted)] italic mt-2">{readiness.disclaimer}</p>
        </div>
      </div>

      {/* Split Sleep Form */}
      <form onSubmit={handleSave} className="card p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <Moon className="w-4 h-4 text-violet-400" /> Sleep Log
          </h2>
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)]">
              <CheckCircle2 className="w-4 h-4" /> Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="text-xs font-medium text-[var(--text-muted)]">
            Primary Sleep (hrs)
            <input
              type="number"
              step="0.25"
              min={0}
              max={12}
              value={form.nightSleepHours}
              onChange={(e) => setForm({ ...form, nightSleepHours: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm tabular-nums text-[var(--text)]"
            />
          </label>
          <label className="text-xs font-medium text-[var(--text-muted)]">
            Second Sleep Block (hrs, optional)
            <input
              type="number"
              step="0.25"
              min={0}
              max={6}
              value={form.morningSecondSleepHours}
              onChange={(e) => setForm({ ...form, morningSecondSleepHours: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm tabular-nums text-[var(--text)]"
            />
          </label>
          <label className="text-xs font-medium text-[var(--text-muted)]">
            Afternoon Nap (hrs)
            <input
              type="number"
              step="0.25"
              min={0}
              max={4}
              value={form.napHours}
              onChange={(e) => setForm({ ...form, napHours: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm tabular-nums text-[var(--text)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Sleep Quality: <strong className="text-[var(--text)]">{form.sleepQuality}/5</strong>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm({ ...form, sleepQuality: n })}
                  className={`h-9 rounded-lg text-xs font-bold font-mono transition-colors ${
                    form.sleepQuality === n
                      ? 'bg-[#C6FF00] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Energy on Waking: <strong className="text-[var(--text)]">{form.energyOnWaking}/5</strong>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm({ ...form, energyOnWaking: n })}
                  className={`h-9 rounded-lg text-xs font-bold font-mono transition-colors ${
                    form.energyOnWaking === n
                      ? 'bg-[#C6FF00] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Soreness (1=Fresh): <strong className="text-[var(--text)]">{form.muscleSoreness}/5</strong>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm({ ...form, muscleSoreness: n })}
                  className={`h-9 rounded-lg text-xs font-bold font-mono transition-colors ${
                    form.muscleSoreness === n
                      ? 'bg-[#C6FF00] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setForm({ ...form, caffeineCutoffMet: !form.caffeineCutoffMet })}
          role="switch"
          aria-checked={form.caffeineCutoffMet}
          className="w-full flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3.5 py-2.5 text-left text-xs font-medium"
        >
          <span className="flex items-center gap-2 text-[var(--text)]">
            <Coffee className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
            <span>Avoided caffeine after {dynSchedule.caffeineCutoff} (Bedtime: {dynSchedule.bedtime})</span>
          </span>
          <span
            className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              form.caffeineCutoffMet ? 'bg-[#C6FF00]' : 'bg-[var(--surface-muted)]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-black/85 dark:bg-black transition-transform ${
                form.caffeineCutoffMet ? 'translate-x-4' : 'translate-x-0 bg-white'
              }`}
            />
          </span>
        </button>

        <button type="submit" className="w-full sm:w-auto h-11 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-6 text-sm active:scale-[0.98] transition-all">
          Save Sleep Log
        </button>
      </form>
    </div>
  );
};
