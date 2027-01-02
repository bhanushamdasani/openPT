import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  AppState,
  BodyMetricLog,
  LoggedFoodEntry,
  MealSlot,
  PageId,
  SleepRecoveryLog,
  UserProfile,
  WorkoutSession
} from './types';
import { clearAllAppData, loadAppState, saveAppState } from './utils/storage';
import { haptic } from './utils/haptics';
import { EXERCISES } from './data/exercises';
import { INDIAN_VEG_FOODS } from './data/foods';
import { PlannedMeal } from './data/weeklyDietPlan';
import { calculateReadiness, generateDynamicScheduleForWakeTime, timeToMinutes } from './utils/calculations';
import { generateWorkoutPlanForProfile } from './utils/planGenerator';
import { getTodayISO } from './data/defaultData';
import { WelcomeOnboarding } from './components/WelcomeOnboarding';
import { OpenPTLogo } from './components/OpenPTLogo';

import { DashboardPage } from './pages/DashboardPage';

const WorkoutPlannerPage = lazy(() =>
  import('./pages/WorkoutPlannerPage').then((m) => ({ default: m.WorkoutPlannerPage }))
);
const ActiveWorkoutPage = lazy(() =>
  import('./pages/ActiveWorkoutPage').then((m) => ({ default: m.ActiveWorkoutPage }))
);
const DietPlannerPage = lazy(() =>
  import('./pages/DietPlannerPage').then((m) => ({ default: m.DietPlannerPage }))
);
const SleepRecoveryPage = lazy(() =>
  import('./pages/SleepRecoveryPage').then((m) => ({ default: m.SleepRecoveryPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const ProfileSettingsPage = lazy(() =>
  import('./pages/ProfileSettingsPage').then((m) => ({ default: m.ProfileSettingsPage }))
);

import { useRegisterSW } from 'virtual:pwa-register/react';

import {
  Home,
  Dumbbell,
  Utensils,
  Moon,
  Scale,
  DownloadCloud,
  WifiOff,
  Settings,
  Sun,
  ArrowLeft
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CORE_TABS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Today', icon: Home },
  { id: 'workout-planner', label: 'Workout', icon: Dumbbell },
  { id: 'diet-planner', label: 'Diet', icon: Utensils },
  { id: 'sleep-recovery', label: 'Sleep', icon: Moon },
  { id: 'analytics', label: 'Weight', icon: Scale }
];

function getInitialTabFromUrl(): PageId {
  if (typeof window === 'undefined') return 'dashboard';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'workout') return 'workout-planner';
  if (tab === 'active-workout') return 'active-workout';
  if (tab === 'diet') return 'diet-planner';
  if (tab === 'sleep') return 'sleep-recovery';
  if (tab === 'weight') return 'analytics';
  if (tab === 'settings') return 'profile-settings';
  return 'dashboard';
}

function pageToUrl(pageId: PageId): string {
  switch (pageId) {
    case 'workout-planner':
      return '/?tab=workout';
    case 'active-workout':
      return '/?tab=active-workout';
    case 'diet-planner':
      return '/?tab=diet';
    case 'sleep-recovery':
      return '/?tab=sleep';
    case 'analytics':
      return '/?tab=weight';
    case 'profile-settings':
      return '/?tab=settings';
    default:
      return '/';
  }
}

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [page, setPage] = useState<PageId>(getInitialTabFromUrl);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker
  } = useRegisterSW();

  useEffect(() => {
    loadAppState().then((loaded) => setState(loaded));

    const initial = getInitialTabFromUrl();
    const existingDepth =
      typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
    window.history.replaceState(
      { page: initial, depth: existingDepth },
      '',
      pageToUrl(initial)
    );

    const onPopState = (e: PopStateEvent) => {
      const target = (e.state?.page as PageId | undefined) ?? getInitialTabFromUrl();
      setPage(target);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e: Event) => {
      if (window.matchMedia?.('(display-mode: standalone)').matches) return;
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => setInstallPrompt(null);

    window.addEventListener('popstate', onPopState);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    // Detect iOS Safari (not yet installed to Home Screen)
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isIos && !isStandalone && !localStorage.getItem('openpt_ios_install_dismissed')) {
      setShowIosInstall(true);
    }

    // Idle-prefetch lazy tab chunks so switching tabs is instant
    const prefetch = () => {
      import('./pages/WorkoutPlannerPage');
      import('./pages/DietPlannerPage');
      import('./pages/SleepRecoveryPage');
      import('./pages/ActiveWorkoutPage');
    };
    const idleTimer = window.setTimeout(prefetch, 1500);

    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onSystemThemeChange = (e: MediaQueryListEvent) => {
      if (localStorage.getItem('openpt_theme')) return;
      setState((prev) => (prev ? { ...prev, theme: e.matches ? 'dark' : 'light' } : prev));
    };
    media?.addEventListener?.('change', onSystemThemeChange);

    return () => {
      window.clearTimeout(idleTimer);
      media?.removeEventListener?.('change', onSystemThemeChange);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'dark' ? '#040407' : '#F4F5F7');
    }
    const timer = window.setTimeout(() => {
      saveAppState(state).then((ok) => setSaveError(!ok));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (!state) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bg)] text-[var(--text-muted)] text-sm">
        <OpenPTLogo size="md" showWordmark={false} />
        <span>Booting openPT...</span>
      </div>
    );
  }

  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => (prev ? updater(prev) : prev));
  };

  if (!state.profile.onboardingCompleted) {
    return (
      <WelcomeOnboarding
        initialProfile={state.profile}
        theme={state.theme}
        onToggleTheme={() =>
          updateState((prev) => {
            const next = prev.theme === 'dark' ? 'light' : 'dark';
            localStorage.setItem('openpt_theme', next);
            return { ...prev, theme: next };
          })
        }
        onComplete={(updated) => {
          const today = getTodayISO();
          const generatedPlan = generateWorkoutPlanForProfile(updated);
          const dyn = generateDynamicScheduleForWakeTime(updated.wakeTime, updated);
          updateState((prev) => ({
            ...prev,
            profile: updated,
            workoutPlan: generatedPlan,
            wakeClockInByDate: { ...prev.wakeClockInByDate, [today]: updated.wakeTime },
            routineBlocksByDate: { ...prev.routineBlocksByDate, [today]: dyn.blocks },
            bodyMetrics: {
              ...prev.bodyMetrics,
              [today]: {
                ...(prev.bodyMetrics[today] ?? { date: today, steps: 0 }),
                weightKg: updated.weightKg
              }
            }
          }));
        }}
      />
    );
  }

  const navigate = (nextPage: PageId) => {
    haptic('tap');
    if (nextPage === page) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const currentDepth =
      typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
    window.history.pushState(
      { page: nextPage, depth: currentDepth + 1 },
      '',
      pageToUrl(nextPage)
    );
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    haptic('tap');
    const currentDepth =
      typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
    if (currentDepth > 0) {
      window.history.back();
    } else {
      window.history.replaceState({ page: 'dashboard', depth: 0 }, '', '/');
      setPage('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartWorkout = (dayIndex: number) => {
    haptic('success');
    const plan = state.workoutPlan[dayIndex] ?? state.workoutPlan[0];
    const today = getTodayISO();
    const readiness = calculateReadiness(state.sleepLogs[today]);

    const exercises = plan.blocks.flatMap((b) =>
      b.exercises.map((item) => {
        const def = EXERCISES.find((e) => e.id === item.exerciseId);
        const prevSession = [...state.workoutSessions]
          .reverse()
          .find((s) => s.status === 'completed' && s.exercises.some((e) => e.exerciseId === item.exerciseId));
        const prevEx = prevSession?.exercises.find((e) => e.exerciseId === item.exerciseId);
        const defaultWeight =
          prevEx?.sets[0]?.weightKg ??
          (def?.equipment === 'Leg Press' ? 60 : def?.equipment === 'Bodyweight' ? 0 : 20);

        return {
          exerciseId: item.exerciseId,
          exerciseName: def?.name ?? item.exerciseId,
          primaryMuscle: def?.primaryMuscle ?? 'Chest',
          notes: '',
          sets: Array.from({ length: item.sets }, (_, idx) => ({
            id: `s-${Date.now()}-${item.exerciseId}-${idx}`,
            type: 'working' as const,
            weightKg: prevEx?.sets[idx]?.weightKg ?? defaultWeight,
            reps: item.repRange[0],
            rir: item.targetRIR,
            completed: false
          }))
        };
      })
    );

    const newSession: WorkoutSession = {
      id: `ws-${Date.now()}`,
      date: today,
      dayName: plan.dayName,
      title: plan.title,
      startedAt: new Date().toISOString(),
      completedAt: null,
      status: 'active',
      durationSeconds: 0,
      totalVolumeKg: 0,
      exercises,
      prsAchieved: [],
      readinessAtStart: readiness.score
    };

    updateState((prev) => ({ ...prev, activeSession: newSession }));
    navigate('active-workout');
  };

  const handleCompleteWorkout = (finished: WorkoutSession) => {
    updateState((prev) => ({
      ...prev,
      activeSession: null,
      workoutSessions: [...prev.workoutSessions, finished]
    }));
  };

  const handleSwapExercise = (dayIndex: number, blockId: string, oldId: string, newId: string) => {
    haptic('tap');
    updateState((prev) => ({
      ...prev,
      workoutPlan: prev.workoutPlan.map((d) =>
        d.dayIndex !== dayIndex
          ? d
          : {
              ...d,
              blocks: d.blocks.map((b) =>
                b.id !== blockId
                  ? b
                  : {
                      ...b,
                      exercises: b.exercises.map((ex) =>
                        ex.exerciseId === oldId ? { ...ex, exerciseId: newId } : ex
                      )
                    }
              )
            }
      )
    }));
  };

  const handleAddFoodToSlot = (date: string, slot: MealSlot, entry: LoggedFoodEntry) => {
    updateState((prev) => {
      const existing = prev.nutritionLogs[date] ?? {
        date,
        meals: { Breakfast: [], Lunch: [], 'Pre-Workout': [], 'Post-Workout': [], Dinner: [], Snacks: [] },
        waterLiters: 0
      };
      return {
        ...prev,
        nutritionLogs: {
          ...prev.nutritionLogs,
          [date]: {
            ...existing,
            meals: {
              ...existing.meals,
              [slot]: [...(existing.meals[slot] ?? []), entry]
            }
          }
        }
      };
    });
  };

  const handleRemoveFood = (date: string, slot: MealSlot, entryId: string) => {
    updateState((prev) => {
      const existing = prev.nutritionLogs[date];
      if (!existing) return prev;
      return {
        ...prev,
        nutritionLogs: {
          ...prev.nutritionLogs,
          [date]: {
            ...existing,
            meals: {
              ...existing.meals,
              [slot]: existing.meals[slot].filter((i) => i.id !== entryId)
            }
          }
        }
      };
    });
  };

  const handleApplyPlannedMeals = (date: string, mealsToApply: PlannedMeal[]) => {
    haptic('success');
    const allFoods = [...INDIAN_VEG_FOODS, ...state.customFoods];
    updateState((prev) => {
      const existing = prev.nutritionLogs[date] ?? {
        date,
        meals: { Breakfast: [], Lunch: [], 'Pre-Workout': [], 'Post-Workout': [], Dinner: [], Snacks: [] },
        waterLiters: 0
      };
      const updatedMeals = { ...existing.meals };
      mealsToApply.forEach((meal) => {
        const newEntries: LoggedFoodEntry[] = [];
        meal.items.forEach((item) => {
          const food = allFoods.find((f) => f.id === item.foodId);
          if (!food) return;
          const ratio = item.grams / food.servingSize;
          newEntries.push({
            id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            foodId: food.id,
            name: food.name,
            grams: item.grams,
            kcal: Math.round(food.kcal * ratio),
            protein: Number((food.protein * ratio).toFixed(1)),
            carbs: Number((food.carbs * ratio).toFixed(1)),
            fat: Number((food.fat * ratio).toFixed(1)),
            fibre: Number((food.fibre * ratio).toFixed(1)),
            costINR: Math.round(food.costINR * ratio)
          });
        });
        updatedMeals[meal.slot] = [...(updatedMeals[meal.slot] ?? []), ...newEntries];
      });
      return {
        ...prev,
        nutritionLogs: {
          ...prev.nutritionLogs,
          [date]: { ...existing, meals: updatedMeals }
        }
      };
    });
  };

  const handleAddWater = (date: string, deltaLiters: number) => {
    haptic('tap');
    updateState((prev) => {
      const existing = prev.nutritionLogs[date] ?? {
        date,
        meals: { Breakfast: [], Lunch: [], 'Pre-Workout': [], 'Post-Workout': [], Dinner: [], Snacks: [] },
        waterLiters: 0
      };
      return {
        ...prev,
        nutritionLogs: {
          ...prev.nutritionLogs,
          [date]: {
            ...existing,
            waterLiters: Number((existing.waterLiters + deltaLiters).toFixed(2))
          }
        }
      };
    });
  };

  const handleQuickWeight = (weightKg: number) => {
    haptic('success');
    const today = getTodayISO();
    updateState((prev) => {
      const curr = prev.bodyMetrics[today] ?? { date: today, weightKg, steps: 0 };
      return {
        ...prev,
        profile: { ...prev.profile, weightKg },
        bodyMetrics: { ...prev.bodyMetrics, [today]: { ...curr, weightKg } }
      };
    });
  };

  const handleQuickSteps = (delta: number) => {
    haptic('tap');
    const today = getTodayISO();
    updateState((prev) => {
      const curr = prev.bodyMetrics[today] ?? { date: today, weightKg: prev.profile.weightKg, steps: 0 };
      return {
        ...prev,
        bodyMetrics: { ...prev.bodyMetrics, [today]: { ...curr, steps: curr.steps + delta } }
      };
    });
  };

  const handleClockInWake = (wakeHHMM: string) => {
    haptic('success');
    const today = getTodayISO();
    const dyn = generateDynamicScheduleForWakeTime(wakeHHMM, state.profile);
    updateState((prev) => {
      const existingSleep = prev.sleepLogs[today];
      const bedStr = existingSleep?.bedtime ?? prev.profile.bedtimeTarget;
      const bedMin = timeToMinutes(bedStr);
      const wakeMin = timeToMinutes(wakeHHMM);
      const rawDiffMin = wakeMin >= bedMin ? wakeMin - bedMin : 1440 - bedMin + wakeMin;
      const computedNightSleep = Number(Math.min(11, Math.max(2, rawDiffMin / 60)).toFixed(2));
      const isEarly = wakeMin < 330;

      const updatedSleep: SleepRecoveryLog = {
        date: today,
        bedtime: bedStr,
        wakeTime: wakeHHMM,
        nightSleepHours: computedNightSleep,
        morningSecondSleepHours: isEarly ? (existingSleep?.morningSecondSleepHours ?? 1.5) : 0,
        napHours: existingSleep?.napHours ?? 0,
        sleepQuality: existingSleep?.sleepQuality ?? 4,
        energyOnWaking: existingSleep?.energyOnWaking ?? 4,
        muscleSoreness: existingSleep?.muscleSoreness ?? 2,
        caffeineCutoffMet: existingSleep?.caffeineCutoffMet ?? true,
        notes: `Synced from ${wakeHHMM} Wake Clock-In`
      };

      return {
        ...prev,
        profile: { ...prev.profile, wakeTime: wakeHHMM, gymTime: dyn.gymStart, bedtimeTarget: dyn.bedtime },
        wakeClockInByDate: { ...(prev.wakeClockInByDate ?? {}), [today]: wakeHHMM },
        routineBlocksByDate: { ...prev.routineBlocksByDate, [today]: dyn.blocks },
        sleepLogs: { ...prev.sleepLogs, [today]: updatedSleep }
      };
    });
  };

  const handleToggleRoutineBlock = (date: string, blockId: string) => {
    haptic('tap');
    updateState((prev) => {
      const blocks = prev.routineBlocksByDate[date] ?? [];
      return {
        ...prev,
        routineBlocksByDate: {
          ...prev.routineBlocksByDate,
          [date]: blocks.map((b) => (b.id === blockId ? { ...b, completed: !b.completed } : b))
        }
      };
    });
  };

  const isWorkoutTab = page === 'workout-planner' || page === 'active-workout';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[var(--bg)]/95 md:bg-[var(--bg)]/85 md:backdrop-blur-xl border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            {page !== 'dashboard' && (
              <button
                type="button"
                onClick={goBack}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--text)] hover:border-[var(--text-muted)]/50 active:scale-95 transition-all shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <button onClick={() => navigate('dashboard')} className="flex items-center text-left shrink-0">
              <OpenPTLogo size="sm" />
            </button>
          </div>

          {/* Desktop 5 Core Tabs */}
          <nav className="hidden md:flex items-center gap-1 rounded-full bg-[var(--surface)] border border-[var(--border)] p-1">
            {CORE_TABS.map((t) => {
              const Icon = t.icon;
              const active = t.id === 'workout-planner' ? isWorkoutTab : page === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => navigate(t.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#C6FF00] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                  {t.id === 'workout-planner' && state.activeSession && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        active ? 'bg-black animate-pulse' : 'bg-[#C6FF00] animate-pulse'
                      }`}
                      title="Active workout in progress"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {needRefresh && (
              <button
                type="button"
                onClick={() => updateServiceWorker(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C6FF00] text-black px-3 py-1 text-[11px] font-bold active:scale-95 transition-all"
              >
                Update Ready
              </button>
            )}
            {isOffline && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full">
                <WifiOff className="w-3 h-3" /> Offline
              </span>
            )}
            {installPrompt && (
              <button
                onClick={() => installPrompt.prompt()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] px-3 py-1.5 text-xs font-semibold"
              >
                <DownloadCloud className="w-3.5 h-3.5" /> Install
              </button>
            )}
            <button
              onClick={() =>
                updateState((prev) => {
                  const next = prev.theme === 'dark' ? 'light' : 'dark';
                  localStorage.setItem('openpt_theme', next);
                  return { ...prev, theme: next };
                })
              }
              className="p-2 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
              aria-label="Toggle theme"
            >
              {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => navigate('profile-settings')}
              className={`p-2 rounded-full border transition-colors ${
                page === 'profile-settings'
                  ? 'bg-[#C6FF00] text-black border-[#C6FF00]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
              aria-label="Profile & Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-12">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
          {showIosInstall && (
            <div className="mb-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                Install <strong className="text-[var(--text)]">openPT</strong>: tap <strong className="text-[var(--text)]">Share</strong> → <strong className="text-[var(--text)]">Add to Home Screen</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('openpt_ios_install_dismissed', '1');
                  setShowIosInstall(false);
                }}
                className="text-[var(--text-muted)] hover:text-[var(--text)] font-semibold shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          {saveError && (
            <div className="mb-4 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-2.5 text-xs text-rose-400">
              Could not save locally (storage may be full). Export a backup in Settings.
            </div>
          )}
          <Suspense fallback={<div className="py-12 text-center text-xs text-[var(--text-muted)]">Loading...</div>}>
          <div key={page} className="page-enter">
          {page === 'dashboard' && (
            <DashboardPage
              state={state}
              onNavigate={navigate}
              onStartWorkout={handleStartWorkout}
              onQuickLogWeight={handleQuickWeight}
              onQuickAddSteps={handleQuickSteps}
              onQuickAddWater={(d) => handleAddWater(getTodayISO(), d)}
              onApplyPlannedMeal={(date, meal) => handleApplyPlannedMeals(date, [meal])}
              onClockInWake={handleClockInWake}
              onToggleBlock={(blockId) => handleToggleRoutineBlock(getTodayISO(), blockId)}
            />
          )}
          {page === 'workout-planner' && (
            <WorkoutPlannerPage
              state={state}
              onStartWorkout={handleStartWorkout}
              onResumeActive={() => navigate('active-workout')}
              onSwapExercise={handleSwapExercise}
              onResetToSciencePlan={() =>
                updateState((prev) => ({
                  ...prev,
                  workoutPlan: generateWorkoutPlanForProfile(prev.profile)
                }))
              }
            />
          )}
          {page === 'active-workout' && (
            <ActiveWorkoutPage
              state={state}
              onUpdateSession={(s) => updateState((prev) => ({ ...prev, activeSession: s }))}
              onCompleteSession={handleCompleteWorkout}
              onStartToday={() => handleStartWorkout((new Date().getDay() + 6) % 7)}
              onDone={() => navigate('dashboard')}
            />
          )}
          {page === 'diet-planner' && (
            <DietPlannerPage
              state={state}
              onAddFoodToSlot={handleAddFoodToSlot}
              onRemoveFoodFromSlot={handleRemoveFood}
              onApplyPlannedMeal={(date, meal) => handleApplyPlannedMeals(date, [meal])}
              onApplyFullDayPlan={(date, meals) => handleApplyPlannedMeals(date, meals)}
              onAddWater={handleAddWater}
            />
          )}
          {page === 'sleep-recovery' && (
            <SleepRecoveryPage
              state={state}
              onSaveSleep={(log: SleepRecoveryLog) =>
                updateState((prev) => ({
                  ...prev,
                  sleepLogs: { ...prev.sleepLogs, [log.date]: log }
                }))
              }
            />
          )}
          {page === 'analytics' && (
            <AnalyticsPage
              state={state}
              onSaveMetric={(metric: BodyMetricLog) =>
                updateState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, weightKg: metric.weightKg },
                  bodyMetrics: { ...prev.bodyMetrics, [metric.date]: metric }
                }))
              }
            />
          )}
          {page === 'profile-settings' && (
            <ProfileSettingsPage
              state={state}
              onUpdateProfile={(profile: UserProfile) =>
                updateState((prev) => ({
                  ...prev,
                  profile,
                  workoutPlan: generateWorkoutPlanForProfile(profile)
                }))
              }
              onToggleTheme={() =>
                updateState((prev) => {
                  const next = prev.theme === 'dark' ? 'light' : 'dark';
                  localStorage.setItem('openpt_theme', next);
                  return { ...prev, theme: next };
                })
              }
              onImportState={(newState: AppState) => setState(newState)}
              onRerunOnboarding={async () => {
                const freshState = await clearAllAppData();
                setPage('dashboard');
                setState(freshState);
              }}
            />
          )}
          </div>
          </Suspense>
        </div>
      </main>

      {/* Mobile 5 Core Tabs */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface)] border-t border-[var(--border)] flex items-center justify-around pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] px-2">
        {CORE_TABS.map((t) => {
          const Icon = t.icon;
          const active = t.id === 'workout-planner' ? isWorkoutTab : page === t.id;
          return (
            <button
              key={t.id}
              onClick={() => navigate(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-0.5 text-[10px] leading-tight font-semibold transition-colors ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <span className={`relative px-3 py-0.5 rounded-full transition-colors ${active ? 'bg-[var(--accent-soft)]' : ''}`}>
                <Icon className="w-[18px] h-[18px]" />
                {t.id === 'workout-planner' && state.activeSession && (
                  <span className="absolute top-0 right-1.5 w-2 h-2 rounded-full bg-[#C6FF00] animate-pulse" />
                )}
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
