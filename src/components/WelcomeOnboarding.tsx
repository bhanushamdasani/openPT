import React, { useMemo, useState } from 'react';
import { HomeEquipment, TrainingMode, UserProfile } from '../types';
import { calculateNutritionTargets } from '../utils/calculations';
import { haptic } from '../utils/haptics';
import { OpenPTLogo } from './OpenPTLogo';
import { ArrowLeft, ArrowRight, Check, Dumbbell, Home, Layers, Moon, Sun } from 'lucide-react';

interface Props {
  initialProfile: UserProfile;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onComplete: (profile: UserProfile) => void;
}

const HOME_EQUIP_OPTIONS: { id: HomeEquipment; label: string }[] = [
  { id: 'bodyweight', label: 'Bodyweight Only (Mat / Floor)' },
  { id: 'chair_bench', label: 'Sturdy Chair / Bench' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'bands', label: 'Resistance Bands' },
  { id: 'pullup_bar', label: 'Doorway Pull-Up Bar' }
];

export const WelcomeOnboarding: React.FC<Props> = ({
  initialProfile,
  theme,
  onToggleTheme,
  onComplete
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<UserProfile>(initialProfile);

  // Blank registration inputs with placeholder suggestions (no prefilled personal data)
  const [nameInput, setNameInput] = useState('');
  const [sexInput, setSexInput] = useState<'male' | 'female' | null>(null);
  const [ageInput, setAgeInput] = useState('');
  const [heightInput, setHeightInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [wakeInput, setWakeInput] = useState('');
  const [stepsInput, setStepsInput] = useState('');
  const [selectedGoals, setSelectedGoals] = useState<UserProfile['goal'][]>([]);
  const [stepError, setStepError] = useState<string | null>(null);

  const parsedAge = Number(ageInput);
  const parsedHeight = Number(heightInput);
  const parsedWeight = Number(weightInput);
  const parsedTargetWeight = Number(targetWeightInput);
  const parsedSteps = Number(stepsInput);

  const step1Valid =
    nameInput.trim().length > 0 &&
    sexInput !== null &&
    Number.isFinite(parsedAge) &&
    parsedAge >= 12 &&
    parsedAge <= 90 &&
    Number.isFinite(parsedHeight) &&
    parsedHeight >= 110 &&
    parsedHeight <= 240 &&
    Number.isFinite(parsedWeight) &&
    parsedWeight >= 30 &&
    parsedWeight <= 250 &&
    Number.isFinite(parsedTargetWeight) &&
    parsedTargetWeight >= 30 &&
    parsedTargetWeight <= 250;

  const step3Valid =
    selectedGoals.length > 0 &&
    /^\d{2}:\d{2}$/.test(wakeInput) &&
    Number.isFinite(parsedSteps) &&
    parsedSteps >= 1000 &&
    parsedSteps <= 50000;

  const toggleGoal = (id: UserProfile['goal']) => {
    haptic('tap');
    setStepError(null);
    const exists = selectedGoals.includes(id);
    const next = exists ? selectedGoals.filter((g) => g !== id) : [...selectedGoals, id];
    setSelectedGoals(next);
    if (next.length > 0) {
      const primaryGoal: UserProfile['goal'] = next.includes('fat_loss_recomp')
        ? 'fat_loss_recomp'
        : next.includes('muscle_gain')
        ? 'muscle_gain'
        : 'maintenance';
      setForm((prev) => ({ ...prev, goal: primaryGoal }));
    }
  };

  const bmi = useMemo(() => {
    if (!parsedHeight || !parsedWeight || parsedHeight < 110 || parsedWeight < 30) return null;
    const h = parsedHeight / 100;
    return Number((parsedWeight / (h * h)).toFixed(1));
  }, [parsedHeight, parsedWeight]);

  const weightDelta =
    parsedWeight > 0 && parsedTargetWeight > 0
      ? Number((parsedTargetWeight - parsedWeight).toFixed(1))
      : null;

  const previewProfile = useMemo<UserProfile>(
    () => ({
      ...form,
      name: nameInput.trim() || 'User',
      sex: sexInput ?? 'male',
      age: parsedAge || 25,
      heightCm: parsedHeight || 170,
      weightKg: parsedWeight || 70,
      targetWeightKg: parsedTargetWeight || 70,
      wakeTime: wakeInput || '07:00',
      dailyStepTarget: parsedSteps || 8000
    }),
    [form, nameInput, sexInput, parsedAge, parsedHeight, parsedWeight, parsedTargetWeight, wakeInput, parsedSteps]
  );

  const liveTargets = useMemo(() => calculateNutritionTargets(previewProfile), [previewProfile]);

  const toggleHomeEq = (id: HomeEquipment) => {
    haptic('tap');
    const exists = form.homeEquipment.includes(id);
    const next = exists ? form.homeEquipment.filter((x) => x !== id) : [...form.homeEquipment, id];
    setForm({ ...form, homeEquipment: next.length > 0 ? next : ['bodyweight'] });
  };

  const handleStep1Continue = () => {
    if (!step1Valid) {
      setStepError('Please fill in your name, sex, age, height, and weights to continue.');
      return;
    }
    setStepError(null);
    haptic('tap');
    setForm((prev) => ({
      ...prev,
      name: nameInput.trim(),
      sex: sexInput!,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      targetWeightKg: parsedTargetWeight
    }));
    setStep(2);
  };

  const finish = () => {
    if (!step3Valid) {
      setStepError('Select at least one goal, pick a wake-up time, and enter a daily step target.');
      return;
    }
    setStepError(null);
    haptic('success');
    onComplete({
      ...form,
      name: nameInput.trim(),
      sex: sexInput!,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      targetWeightKg: parsedTargetWeight,
      wakeTime: wakeInput,
      dailyStepTarget: parsedSteps,
      onboardingCompleted: true
    });
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-lg mx-auto px-4 sm:px-6 pt-[calc(1.25rem+env(safe-area-inset-top))] flex items-center justify-between">
        <OpenPTLogo size="sm" />
        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onToggleTheme();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
          aria-label="Toggle day or dark mode"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5" /> Day
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" /> Dark
            </>
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-6">
        <div className="w-full max-w-lg space-y-5 animate-[fadeIn_0.35s_ease-out]">
          {/* Clean Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-mono font-semibold">Step {step} of 3</span>
              <span>
                {step === 1 ? 'Your baseline' : step === 2 ? 'Training setup' : 'Goal & daily rhythm'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1 rounded-full transition-colors ${
                    step >= s ? 'bg-[#C6FF00]' : 'bg-[var(--surface-muted)]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Card */}
          <div className="card p-5 sm:p-6 space-y-5">
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <h1 className="text-xl font-bold tracking-tight">Tell us about yourself</h1>
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    BMI <strong className="text-[var(--text)]">{bmi ?? '—'}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="col-span-2 text-[var(--text-muted)] font-medium">
                    Name *
                    <input
                      type="text"
                      required
                      value={nameInput}
                      onChange={(e) => {
                        setStepError(null);
                        setNameInput(e.target.value);
                      }}
                      placeholder="e.g. Alex"
                      className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3.5 py-2.5 text-sm text-[var(--text)]"
                    />
                  </label>

                  <div className="col-span-2">
                    <span className="text-[var(--text-muted)] font-medium block mb-1.5">
                      Sex * (used for BMR &amp; calorie targets)
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['male', 'female'] as const).map((sx) => {
                        const active = sexInput === sx;
                        return (
                          <button
                            type="button"
                            key={sx}
                            onClick={() => {
                              haptic('tap');
                              setStepError(null);
                              setSexInput(sx);
                            }}
                            className={`py-2.5 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                              active
                                ? 'bg-[#C6FF00] text-black border-[#C6FF00]'
                                : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            {sx}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="text-[var(--text-muted)] font-medium">
                    Age *
                    <input
                      type="number"
                      inputMode="numeric"
                      required
                      min={12}
                      max={90}
                      value={ageInput}
                      placeholder="e.g. 25"
                      onChange={(e) => {
                        setStepError(null);
                        setAgeInput(e.target.value);
                      }}
                      className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3.5 py-2.5 text-sm text-[var(--text)] font-mono tabular-nums"
                    />
                  </label>

                  <label className="text-[var(--text-muted)] font-medium">
                    Height (cm) *
                    <input
                      type="number"
                      inputMode="numeric"
                      required
                      min={110}
                      max={240}
                      value={heightInput}
                      placeholder="e.g. 175"
                      onChange={(e) => {
                        setStepError(null);
                        setHeightInput(e.target.value);
                      }}
                      className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3.5 py-2.5 text-sm text-[var(--text)] font-mono tabular-nums"
                    />
                  </label>

                  <label className="text-[var(--text-muted)] font-medium">
                    Current Weight (kg) *
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      step="0.5"
                      min={30}
                      max={250}
                      value={weightInput}
                      placeholder="e.g. 72"
                      onChange={(e) => {
                        setStepError(null);
                        setWeightInput(e.target.value);
                      }}
                      className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3.5 py-2.5 text-sm text-[var(--text)] font-mono tabular-nums"
                    />
                  </label>

                  <label className="text-[var(--text-muted)] font-medium">
                    Target Weight (kg) *
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      step="0.5"
                      min={30}
                      max={250}
                      value={targetWeightInput}
                      placeholder="e.g. 68"
                      onChange={(e) => {
                        setStepError(null);
                        setTargetWeightInput(e.target.value);
                      }}
                      className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3.5 py-2.5 text-sm text-[var(--text)] font-mono tabular-nums"
                    />
                  </label>
                </div>

                {weightDelta !== null && (
                  <div className="flex items-center justify-between text-xs pt-1 text-[var(--text-muted)]">
                    <span>Weight goal</span>
                    <span className="font-mono font-semibold text-[var(--accent-text)]">
                      {weightDelta === 0
                        ? 'Maintain & recomposition'
                        : weightDelta < 0
                        ? `${weightDelta} kg`
                        : `+${weightDelta} kg`}
                    </span>
                  </div>
                )}

                {stepError && (
                  <p className="text-xs text-rose-400 font-medium">{stepError}</p>
                )}

                <button
                  type="button"
                  onClick={handleStep1Continue}
                  className="w-full rounded-xl bg-[#C6FF00] hover:opacity-90 text-black font-bold py-3 text-sm inline-flex items-center justify-center gap-2"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h1 className="text-xl font-bold tracking-tight">Where do you train?</h1>

                <div className="grid grid-cols-1 gap-2.5">
                  {[
                    {
                      id: 'gym' as TrainingMode,
                      title: 'Commercial Gym',
                      desc: 'Machines, cables, dumbbells & cardio',
                      icon: Dumbbell
                    },
                    {
                      id: 'home' as TrainingMode,
                      title: 'Home Workout',
                      desc: 'Bodyweight, dumbbells, bands or chair',
                      icon: Home
                    },
                    {
                      id: 'mix' as TrainingMode,
                      title: 'Gym + Home Mix',
                      desc: '3 Gym days + 3 Home conditioning days',
                      icon: Layers
                    }
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = form.trainingMode === m.id;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => {
                          haptic('tap');
                          setForm({ ...form, trainingMode: m.id });
                        }}
                        className={`text-left rounded-xl p-3.5 border flex items-center gap-3 transition-colors ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[#C6FF00] text-[var(--text)]'
                            : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            active ? 'bg-[#C6FF00] text-black' : 'bg-[var(--surface)]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--text)]">{m.title}</div>
                          <div className="text-xs text-[var(--text-muted)]">{m.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {(form.trainingMode === 'home' || form.trainingMode === 'mix') && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-muted)]">
                        Home equipment <span className="opacity-75">(select all that apply)</span>
                      </span>
                      <span className="font-mono font-semibold text-[var(--accent-text)]">
                        {form.homeEquipment.length} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {HOME_EQUIP_OPTIONS.map((eq) => {
                        const active = form.homeEquipment.includes(eq.id);
                        return (
                          <button
                            type="button"
                            key={eq.id}
                            onClick={() => toggleHomeEq(eq.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-[#C6FF00] border-[#C6FF00] text-black font-semibold'
                                : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]'
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                            {eq.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      haptic('tap');
                      setStep(1);
                    }}
                    className="px-4 py-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptic('tap');
                      setStep(3);
                    }}
                    className="flex-1 rounded-xl bg-[#C6FF00] hover:opacity-90 text-black font-bold py-3 text-sm inline-flex items-center justify-center gap-2"
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h1 className="text-xl font-bold tracking-tight">Goal &amp; daily schedule</h1>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-muted)]">
                      Goals <span className="opacity-75">(select all that apply)</span>
                    </span>
                    <span className="font-mono font-semibold text-[var(--accent-text)]">
                      {selectedGoals.length} selected
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'fat_loss_recomp' as const, label: 'Fat Loss' },
                      { id: 'muscle_gain' as const, label: 'Lean Gain' },
                      { id: 'maintenance' as const, label: 'Stamina' }
                    ].map((g) => {
                      const active = selectedGoals.includes(g.id);
                      return (
                        <button
                          type="button"
                          key={g.id}
                          onClick={() => toggleGoal(g.id)}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            active
                              ? 'bg-[#C6FF00] text-black border-[#C6FF00]'
                              : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 shrink-0" />}
                          {g.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <label className="text-[var(--text-muted)] font-medium block">
                      Wake-Up Time *
                      <input
                        type="time"
                        required
                        value={wakeInput}
                        onChange={(e) => {
                          setStepError(null);
                          setWakeInput(e.target.value);
                        }}
                        className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3 py-2 text-sm text-[var(--text)] font-mono"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {['05:30', '06:30', '07:30', '09:00'].map((wt) => (
                        <button
                          type="button"
                          key={wt}
                          onClick={() => {
                            haptic('tap');
                            setStepError(null);
                            setWakeInput(wt);
                          }}
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] border ${
                            wakeInput === wt
                              ? 'bg-[#C6FF00] text-black border-[#C6FF00] font-bold'
                              : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]'
                          }`}
                        >
                          {wt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[var(--text-muted)] font-medium block">
                      Daily Step Target *
                      <input
                        type="number"
                        inputMode="numeric"
                        required
                        step="500"
                        min={1000}
                        max={50000}
                        value={stepsInput}
                        placeholder="e.g. 8000"
                        onChange={(e) => {
                          setStepError(null);
                          setStepsInput(e.target.value);
                        }}
                        className="mt-1.5 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none px-3 py-2 text-sm text-[var(--text)] font-mono tabular-nums"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {[8000, 10000, 12000].map((st) => (
                        <button
                          type="button"
                          key={st}
                          onClick={() => {
                            haptic('tap');
                            setStepError(null);
                            setStepsInput(String(st));
                          }}
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] border ${
                            parsedSteps === st
                              ? 'bg-[#C6FF00] text-black border-[#C6FF00] font-bold'
                              : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]'
                          }`}
                        >
                          {(st / 1000).toFixed(0)}k
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {stepError && (
                  <p className="text-xs text-rose-400 font-medium">{stepError}</p>
                )}

                {/* Daily Targets Preview */}
                <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Calories</div>
                    <div className="text-sm font-mono font-bold text-[var(--accent-text)] tabular-nums">
                      {liveTargets.calorieTarget} kcal
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Protein</div>
                    <div className="text-sm font-mono font-bold tabular-nums">{liveTargets.proteinGrams}g</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Water</div>
                    <div className="text-sm font-mono font-bold tabular-nums">{liveTargets.waterLiters}L</div>
                  </div>
                </div>

                <p className="text-xs text-[var(--text-muted)]">
                  You can update your weight, equipment, Gym/Home/Mix mode, or schedule anytime in{' '}
                  <strong className="text-[var(--text)]">Settings</strong> — your plan updates automatically.
                </p>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      haptic('tap');
                      setStep(2);
                    }}
                    className="px-4 py-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={finish}
                    className="flex-1 rounded-xl bg-[#C6FF00] hover:opacity-90 text-black font-bold py-3 text-sm inline-flex items-center justify-center gap-2"
                  >
                    Start Plan <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
