import React, { useState } from 'react';
import { AppState, EquipmentType, HomeEquipment, TrainingMode, UserProfile } from '../types';
import { calculateNutritionTargets } from '../utils/calculations';
import { exportStateAsJson } from '../utils/storage';
import { CheckCircle2, ChevronDown, ChevronUp, Download, Moon, RotateCcw, Star, Sun } from 'lucide-react';
import { OpenPTLogo } from '../components/OpenPTLogo';

interface Props {
  state: AppState;
  onUpdateProfile: (profile: UserProfile) => void;
  onToggleTheme: () => void;
  onImportState: (newState: AppState) => void;
  onRerunOnboarding: () => void;
}

const ALL_EQUIPMENT: EquipmentType[] = [
  'Leg Press',
  'Chest Press Machine',
  'Lat Pulldown',
  'Seated Cable Row',
  'Leg Extension',
  'Seated Leg Curl',
  'Cable Machine',
  'Dumbbells',
  'Bench',
  'Shoulder Press Machine',
  'Treadmill',
  'Stationary Cycle',
  'Smith Machine',
  'Ab Coaster',
  'Assisted Pull-up Machine',
  'Bodyweight'
];

export const ProfileSettingsPage: React.FC<Props> = ({
  state,
  onUpdateProfile,
  onToggleTheme,
  onImportState,
  onRerunOnboarding
}) => {
  const [form, setForm] = useState<UserProfile>(state.profile);
  const [saved, setSaved] = useState(false);
  const [showEquipment, setShowEquipment] = useState(false);

  const targets = calculateNutritionTargets(form);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const toggleEquip = (eq: EquipmentType) => {
    const exists = form.availableEquipment.includes(eq);
    setForm({
      ...form,
      availableEquipment: exists
        ? form.availableEquipment.filter((item) => item !== eq)
        : [...form.availableEquipment, eq]
    });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed && parsed.profile) {
          onImportState(parsed);
        }
      } catch {
        alert('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <OpenPTLogo size="sm" className="mb-2" />
          <h1 className="text-2xl font-bold tracking-tight">Profile &amp; Settings</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Targets, schedule, and gym equipment.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset / Setup
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 p-1">
              <button
                type="button"
                onClick={onRerunOnboarding}
                className="h-8 px-3 rounded-lg bg-rose-500 text-white text-xs font-bold"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-8 px-2.5 rounded-lg bg-[var(--surface)] text-xs font-medium text-[var(--text)]"
              >
                Cancel
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="h-10 inline-flex items-center gap-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-4 text-xs sm:text-sm font-medium"
          >
            {state.theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-500" />}
            {state.theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="card p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <label className="text-[var(--text-muted)]">
            Name
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]" />
          </label>
          <label className="text-[var(--text-muted)]">
            Age
            <input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
          <label className="text-[var(--text-muted)]">
            Height (cm)
            <input type="number" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
          <label className="text-[var(--text-muted)]">
            Current Weight (kg)
            <input type="number" step="0.1" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
          <label className="text-[var(--text-muted)]">
            Target Weight (kg)
            <input type="number" step="0.5" value={form.targetWeightKg} onChange={(e) => setForm({ ...form, targetWeightKg: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
          <label className="text-[var(--text-muted)]">
            Daily Step Target
            <input type="number" step="500" value={form.dailyStepTarget} onChange={(e) => setForm({ ...form, dailyStepTarget: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
          <label className="text-[var(--text-muted)]">
            Study Target (hrs/day)
            <input type="number" step="0.5" value={form.studyTargetHours} onChange={(e) => setForm({ ...form, studyTargetHours: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
          <label className="text-[var(--text-muted)]">
            Food Budget (₹/day)
            <input type="number" step="10" value={form.foodBudgetINRPerDay} onChange={(e) => setForm({ ...form, foodBudgetINRPerDay: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] tabular-nums" />
          </label>
        </div>

        {/* Sex & Training Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <div className="text-[var(--text-muted)] font-medium">Sex (BMR &amp; Nutrition)</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
              {(['male', 'female'] as const).map((sx) => (
                <button
                  key={sx}
                  type="button"
                  onClick={() => setForm({ ...form, sex: sx })}
                  className={`h-9 rounded-lg text-xs font-bold capitalize transition-colors ${
                    form.sex === sx
                      ? 'bg-[#C6FF00] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {sx}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[var(--text-muted)] font-medium">Training Mode (Auto-Updates Plan)</div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
              {([
                { id: 'gym', label: 'Gym' },
                { id: 'home', label: 'Home' },
                { id: 'mix', label: 'Hybrid' }
              ] as const).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setForm({ ...form, trainingMode: mode.id as TrainingMode })}
                  className={`h-9 rounded-lg text-xs font-bold transition-colors ${
                    form.trainingMode === mode.id
                      ? 'bg-[#C6FF00] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {(form.trainingMode === 'home' || form.trainingMode === 'mix') && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-muted)]">Available Home Equipment</div>
            <div className="flex flex-wrap gap-2">
              {(['bodyweight', 'chair_bench', 'dumbbells', 'bands', 'pullup_bar'] as HomeEquipment[]).map((heq) => {
                const active = form.homeEquipment.includes(heq);
                return (
                  <button
                    type="button"
                    key={heq}
                    onClick={() => {
                      const next = active ? form.homeEquipment.filter((x) => x !== heq) : [...form.homeEquipment, heq];
                      setForm({ ...form, homeEquipment: next.length ? next : ['bodyweight'] });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      active ? 'bg-[var(--accent-soft)] border-[#C6FF00] text-[var(--accent-text)]' : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    {heq.replace('_', ' / ')}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Calorie & Protein Overrides */}
        <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-4 space-y-3">
          <div className="text-xs font-semibold">
            Calculated Targets: {targets.calorieTarget} kcal · {targets.proteinGrams}g Protein · {targets.carbGrams}g Carbs · {targets.fatGrams}g Fat
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="text-[var(--text-muted)]">
              Manual Calorie Override (leave blank for auto)
              <input
                type="number"
                value={form.calorieOverride ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  setForm({ ...form, calorieOverride: e.target.value ? Number(e.target.value) : null })
                }
                className="mt-1 w-full rounded-lg bg-[var(--surface)] border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)]"
              />
            </label>
            <label className="text-[var(--text-muted)]">
              Manual Protein Override (g, leave blank for auto)
              <input
                type="number"
                value={form.proteinOverride ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  setForm({ ...form, proteinOverride: e.target.value ? Number(e.target.value) : null })
                }
                className="mt-1 w-full rounded-lg bg-[var(--surface)] border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)]"
              />
            </label>
          </div>
        </div>

        {/* Available Gym Equipment (Collapsible) */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setShowEquipment((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] py-1"
          >
            <span>Gym Equipment ({form.availableEquipment.length}/{ALL_EQUIPMENT.length})</span>
            {showEquipment ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showEquipment && (
            <div className="flex flex-wrap gap-2">
            {ALL_EQUIPMENT.map((eq) => {
              const active = form.availableEquipment.includes(eq);
              return (
                <button
                  type="button"
                  key={eq}
                  onClick={() => toggleEquip(eq)}
                  className={`h-9 px-3 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-semibold'
                      : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {eq}
                </button>
              );
            })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button type="submit" className="h-11 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-5 text-sm active:scale-[0.98] transition-all">
            Save Profile
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)]">
              <CheckCircle2 className="w-4 h-4" /> Saved
            </span>
          )}
        </div>
      </form>

      {/* Data Backup & Recovery */}
      <div className="card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-base">Data &amp; Backup</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Stored locally on your device in IndexedDB. Export or restore a JSON snapshot anytime.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => exportStateAsJson(state)}
            className="h-10 inline-flex items-center gap-2 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text)] font-semibold px-4 text-xs"
          >
            <Download className="w-4 h-4 text-[var(--accent-text)]" /> Export JSON
          </button>
          <label className="h-10 inline-flex items-center cursor-pointer rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] border border-[var(--border)] px-4 text-xs font-semibold">
            Import JSON
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>
      </div>

      {/* Open-Source Sign-Off */}
      <div className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-[var(--text)]">
            Made for daily training. Open-source &amp; stays on your device.
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Exercise GIFs via{' '}
            <a
              href="https://github.com/hasaneyldrm/exercises-dataset"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[var(--border)] hover:text-[var(--text)]"
            >
              exercises-dataset
            </a>
          </p>
        </div>

        <a
          href="https://github.com/bhanushamdasani/openPT"
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 inline-flex items-center gap-2 rounded-full bg-[var(--surface-elevated)] hover:border-[#C6FF00]/60 border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--text)] transition-all active:scale-95 self-start sm:self-auto shrink-0"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
          </svg>
          <span>Star on GitHub</span>
          <Star className="w-3 h-3 text-[#C6FF00] fill-[#C6FF00]" />
        </a>
      </div>
    </div>
  );
};
