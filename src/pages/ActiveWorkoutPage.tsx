import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Exercise, LoggedExercise, LoggedSet, MuscleGroup, WorkoutSession } from '../types';
import { EXERCISES } from '../data/exercises';
import { calculateReadiness, elapsedSeconds, getProgressionSuggestion } from '../utils/calculations';
import { haptic } from '../utils/haptics';
import { playTimerChime } from '../utils/audioCue';
import { ExerciseVisualModal } from '../components/ExerciseVisualModal';
import { MinimalCelebration } from '../components/MinimalCelebration';
import { getTodayISO } from '../data/defaultData';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  MessageSquare,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  X,
  XCircle
} from 'lucide-react';

interface Props {
  state: AppState;
  onUpdateSession: (session: WorkoutSession | null) => void;
  onCompleteSession: (session: WorkoutSession) => void;
  onStartToday: () => void;
}

const SET_TYPE_CYCLE: LoggedSet['type'][] = ['working', 'warmup', 'drop'];

function nextSetType(current: LoggedSet['type']): LoggedSet['type'] {
  const idx = SET_TYPE_CYCLE.indexOf(current);
  return SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length];
}

function nextRir(current: number): number {
  // Cycle 2 -> 1 -> 0 -> 3 -> 4 -> 2 for fast one-tap gym logging
  const order = [2, 1, 0, 3, 4];
  const idx = order.indexOf(current);
  return idx === -1 ? 2 : order[(idx + 1) % order.length];
}

export const ActiveWorkoutPage: React.FC<Props> = ({
  state,
  onUpdateSession,
  onCompleteSession,
  onStartToday
}) => {
  const session = state.activeSession;
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [restTotalSec, setRestTotalSec] = useState<number>(60);
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [summarySession, setSummarySession] = useState<WorkoutSession | null>(null);
  const [visualEx, setVisualEx] = useState<Exercise | null>(null);
  const [celebration, setCelebration] = useState<{ title: string; subtitle: string } | null>(null);

  // UI state
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [collapsedExercises, setCollapsedExercises] = useState<Record<number, boolean>>({});
  const [openNotes, setOpenNotes] = useState<Record<number, boolean>>({});
  const [swapPickerIdx, setSwapPickerIdx] = useState<number | null>(null);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<'All' | MuscleGroup>('All');

  // Built-in HIIT Interval Timer
  const [hiitOpen, setHiitOpen] = useState(false);
  const [hiitWorkSec, setHiitWorkSec] = useState(30);
  const [hiitRestSec, setHiitRestSec] = useState(60);
  const [hiitRounds, setHiitRounds] = useState(8);
  const [hiitCurrentRound, setHiitCurrentRound] = useState(1);
  const [hiitPhase, setHiitPhase] = useState<'work' | 'recover'>('work');
  const [hiitSecondsLeft, setHiitSecondsLeft] = useState(30);
  const [hiitRunning, setHiitRunning] = useState(false);

  const exerciseRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const todaySleep = state.sleepLogs[getTodayISO()];
  const readiness = calculateReadiness(todaySleep);

  // Screen Wake Lock lifecycle
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    const requestLock = async () => {
      if (!wakeLockActive || !('wakeLock' in navigator)) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
      } catch {
        // Ignore if battery saver blocks wake lock
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible' && wakeLockActive) requestLock();
    };
    if (wakeLockActive) {
      requestLock();
      document.addEventListener('visibilitychange', onVis);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      sentinel?.release().catch(() => {});
    };
  }, [wakeLockActive]);

  // HIIT interval tick
  useEffect(() => {
    if (!hiitRunning) return;
    const t = setInterval(() => {
      setHiitSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (hiitPhase === 'work') {
          haptic('tap');
          playTimerChime('hiit_rest');
          setHiitPhase('recover');
          return hiitRestSec;
        }
        if (hiitCurrentRound < hiitRounds) {
          haptic('success');
          playTimerChime('hiit_work');
          setHiitCurrentRound((r) => r + 1);
          setHiitPhase('work');
          return hiitWorkSec;
        }
        haptic('success');
        playTimerChime('rest_done');
        setHiitRunning(false);
        return 0;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [hiitRunning, hiitPhase, hiitCurrentRound, hiitRounds, hiitWorkSec, hiitRestSec]);

  const [liveElapsed, setLiveElapsed] = useState<number>(() =>
    session ? elapsedSeconds(session) : 0
  );

  // Timestamp-accurate elapsed workout timer
  useEffect(() => {
    if (!session) {
      setLiveElapsed(0);
      return;
    }
    const sync = () => setLiveElapsed(elapsedSeconds(session));
    sync();
    if (session.status !== 'active') return;
    const interval = setInterval(sync, 1000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [session?.id, session?.status, session?.startedAt, session?.pausedAt, session?.pausedMs]);

  // Timestamp-accurate rest countdown timer
  useEffect(() => {
    if (!restEndAt) {
      setRestRemaining(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000));
      setRestRemaining(left);
      if (left <= 0) {
        setRestEndAt(null);
        haptic('success');
        playTimerChime('rest_done');
      }
    };
    tick();
    const t = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [restEndAt]);

  // Map previous completed sets by exerciseId for quick "Prev" reference
  const previousSetsByExercise = useMemo(() => {
    const map: Record<string, LoggedSet[]> = {};
    const completed = [...state.workoutSessions].reverse().filter((s) => s.status === 'completed');
    for (const s of completed) {
      for (const ex of s.exercises) {
        if (!map[ex.exerciseId]) {
          const doneSets = ex.sets.filter((st) => st.completed);
          if (doneSets.length > 0) {
            map[ex.exerciseId] = doneSets;
          }
        }
      }
    }
    return map;
  }, [state.workoutSessions]);

  const filteredCatalog = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (muscleFilter !== 'All' && ex.primaryMuscle !== muscleFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [exerciseSearch, muscleFilter]);

  if (summarySession) {
    const totalSets = summarySession.exercises.reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
      0
    );
    const totalReps = summarySession.exercises.reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.completed).reduce((r, s) => r + s.reps, 0),
      0
    );

    return (
      <div className="max-w-2xl mx-auto card p-6 space-y-5 border-[var(--accent-border)]">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Workout Complete</h2>
            <p className="text-sm text-[var(--text-muted)]">{summarySession.title}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="card-elevated p-3">
            <div className="text-xs text-[var(--text-muted)]">Duration</div>
            <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
              {Math.max(1, Math.round(summarySession.durationSeconds / 60))} min
            </div>
          </div>
          <div className="card-elevated p-3">
            <div className="text-xs text-[var(--text-muted)]">Total Volume</div>
            <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
              {summarySession.totalVolumeKg.toLocaleString()} kg
            </div>
          </div>
          <div className="card-elevated p-3">
            <div className="text-xs text-[var(--text-muted)]">Completed Sets</div>
            <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{totalSets}</div>
          </div>
          <div className="card-elevated p-3">
            <div className="text-xs text-[var(--text-muted)]">Total Reps</div>
            <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{totalReps}</div>
          </div>
        </div>

        {summarySession.prsAchieved.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-sm">
            <span className="font-semibold text-amber-500 dark:text-amber-400">Personal Records: </span>
            <span>{summarySession.prsAchieved.join(', ')}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setSummarySession(null)}
          className="w-full h-11 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold text-sm active:scale-[0.98] transition-all"
        >
          Done
        </button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center space-y-4">
        <h2 className="text-xl font-bold">No Active Workout</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Start today’s scheduled workout or pick any day from Workouts. Your progress saves automatically.
        </p>
        <button
          type="button"
          onClick={onStartToday}
          className="h-11 inline-flex items-center gap-2 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-5 text-sm active:scale-[0.98] transition-all"
        >
          <Play className="w-4 h-4 fill-current" /> Start Today’s Workout
        </button>
      </div>
    );
  }

  const computeVolume = (exercises: WorkoutSession['exercises']) =>
    Math.round(
      exercises.reduce(
        (acc, ex) =>
          acc +
          ex.sets.reduce((sAcc, st) => (st.completed ? sAcc + st.weightKg * st.reps : sAcc), 0),
        0
      )
    );

  const startRest = (seconds: number) => {
    const safeSec = Math.max(15, seconds);
    setRestTotalSec(safeSec);
    setRestEndAt(Date.now() + safeSec * 1000);
  };

  const updateSet = (exIdx: number, setIdx: number, patch: Partial<LoggedSet>, autoRestSeconds = 60) => {
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const nextSets = ex.sets.map((st, j) => (j === setIdx ? { ...st, ...patch } : st));
      return { ...ex, sets: nextSets };
    });

    if (patch.completed === true) {
      haptic('tap');
      startRest(autoRestSeconds);

      const updatedEx = nextExercises[exIdx];
      if (updatedEx && updatedEx.sets.every((s) => s.completed)) {
        haptic('success');
        const nextEx = nextExercises[exIdx + 1];
        const nextDef = nextEx ? EXERCISES.find((e) => e.id === nextEx.exerciseId) : null;
        setCelebration(
          nextEx
            ? {
                title: `${updatedEx.exerciseName.split('(')[0].trim()} — Done`,
                subtitle: `Next: ${nextEx.exerciseName} — ${nextDef?.setup ?? 'Controlled form'}`
              }
            : {
                title: 'All Exercises Complete!',
                subtitle: 'Tap Finish at the top to save your session & PRs.'
              }
        );
      }
    }

    onUpdateSession({
      ...session,
      exercises: nextExercises,
      totalVolumeKg: computeVolume(nextExercises)
    });
  };

  const updateExerciseNotes = (exIdx: number, notes: string) => {
    const nextExercises = session.exercises.map((ex, i) =>
      i === exIdx ? { ...ex, notes } : ex
    );
    onUpdateSession({ ...session, exercises: nextExercises });
  };

  const addSet = (exIdx: number) => {
    haptic('tap');
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const last = ex.sets[ex.sets.length - 1];
      const newSet: LoggedSet = {
        id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'working',
        weightKg: last?.weightKg ?? 20,
        reps: last?.reps ?? 10,
        rir: last?.rir ?? 2,
        completed: false
      };
      return { ...ex, sets: [...ex.sets, newSet] };
    });
    onUpdateSession({ ...session, exercises: nextExercises });
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    haptic('tap');
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) };
    });
    onUpdateSession({
      ...session,
      exercises: nextExercises,
      totalVolumeKg: computeVolume(nextExercises)
    });
  };

  const swapExerciseInSession = (exIdx: number, newExId: string) => {
    const replacement = EXERCISES.find((e) => e.id === newExId);
    if (!replacement) return;
    haptic('tap');
    const prevSets = previousSetsByExercise[replacement.id];
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return {
        ...ex,
        exerciseId: replacement.id,
        exerciseName: replacement.name,
        primaryMuscle: replacement.primaryMuscle,
        sets: ex.sets.map((st, sIdx) => ({
          ...st,
          weightKg: prevSets?.[sIdx]?.weightKg ?? st.weightKg,
          reps: prevSets?.[sIdx]?.reps ?? replacement.repRange[0],
          completed: false
        }))
      };
    });
    setSwapPickerIdx(null);
    onUpdateSession({
      ...session,
      exercises: nextExercises,
      totalVolumeKg: computeVolume(nextExercises)
    });
  };

  const addExerciseToSession = (ex: Exercise) => {
    haptic('tap');
    const prevSets = previousSetsByExercise[ex.id];
    const defaultWeight =
      prevSets?.[0]?.weightKg ??
      (ex.equipment === 'Leg Press' ? 60 : ex.equipment === 'Bodyweight' ? 0 : 20);

    const newLogged: LoggedExercise = {
      exerciseId: ex.id,
      exerciseName: ex.name,
      primaryMuscle: ex.primaryMuscle,
      notes: '',
      sets: Array.from({ length: ex.defaultSets }, (_, idx) => ({
        id: `s-${Date.now()}-${ex.id}-${idx}`,
        type: 'working',
        weightKg: prevSets?.[idx]?.weightKg ?? defaultWeight,
        reps: prevSets?.[idx]?.reps ?? ex.repRange[0],
        rir: ex.targetRIR,
        completed: false
      }))
    };

    const nextExercises = [...session.exercises, newLogged];
    onUpdateSession({
      ...session,
      exercises: nextExercises,
      totalVolumeKg: computeVolume(nextExercises)
    });
    setAddExerciseOpen(false);
    setExerciseSearch('');
    setTimeout(() => {
      exerciseRefs.current[nextExercises.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleFinish = () => {
    haptic('success');
    const prs: string[] = [];
    session.exercises.forEach((ex) => {
      const maxThis = Math.max(0, ...ex.sets.filter((s) => s.completed).map((s) => s.weightKg));
      if (maxThis > 0) {
        const prevMax = Math.max(
          0,
          ...state.workoutSessions
            .filter((s) => s.status === 'completed')
            .flatMap((s) => s.exercises.filter((e) => e.exerciseId === ex.exerciseId))
            .flatMap((e) => e.sets.filter((st) => st.completed).map((st) => st.weightKg))
        );
        if (maxThis > prevMax && prevMax > 0) {
          prs.push(`${ex.exerciseName} (${maxThis} kg)`);
        }
      }
    });

    const finished: WorkoutSession = {
      ...session,
      status: 'completed',
      completedAt: new Date().toISOString(),
      durationSeconds: elapsedSeconds(session),
      totalVolumeKg: computeVolume(session.exercises),
      prsAchieved: prs
    };
    setSummarySession(finished);
    onCompleteSession(finished);
  };

  const totalSetsCount = session.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const completedSetsCount = session.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );
  const progressPct = totalSetsCount > 0 ? Math.round((completedSetsCount / totalSetsCount) * 100) : 0;

  const mins = Math.floor(liveElapsed / 60);
  const secs = liveElapsed % 60;
  const restPct = restTotalSec > 0 ? Math.min(100, Math.round((restRemaining / restTotalSec) * 100)) : 0;

  return (
    <div className="space-y-4 pb-24">
      {/* Sticky Active Header with Progress Bar */}
      <div className="sticky top-14 z-20 card-glass overflow-hidden">
        <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
              <span
                className={`w-2 h-2 rounded-full ${
                  session.status === 'paused' ? 'bg-amber-400' : 'bg-[#C6FF00] animate-pulse'
                }`}
              />
              <span>
                {session.dayName} · {session.status === 'paused' ? 'Paused' : 'Live'}
              </span>
              <span className="text-[var(--text-muted)] font-mono">
                · {completedSetsCount}/{totalSetsCount} sets
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold leading-tight truncate mt-0.5">{session.title}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <div className="text-right tabular-nums mr-1">
              <div className="text-[10px] text-[var(--text-muted)]">Time · Volume</div>
              <div className="text-xs sm:text-sm font-bold font-mono">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} · {session.totalVolumeKg.toLocaleString()} kg
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (session.status === 'active') {
                  onUpdateSession({
                    ...session,
                    status: 'paused',
                    pausedAt: new Date().toISOString()
                  });
                } else {
                  const addedMs = session.pausedAt ? Math.max(0, Date.now() - Date.parse(session.pausedAt)) : 0;
                  onUpdateSession({
                    ...session,
                    status: 'active',
                    pausedAt: null,
                    pausedMs: (session.pausedMs ?? 0) + addedMs
                  });
                }
              }}
              className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text)]"
              title={session.status === 'active' ? 'Pause' : 'Resume'}
              aria-label={session.status === 'active' ? 'Pause workout' : 'Resume workout'}
            >
              {session.status === 'active' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleFinish}
              className="h-9 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-3.5 text-xs sm:text-sm active:scale-95 transition-all"
            >
              Finish
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setConfirmCancel(false);
              }}
              className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
              aria-label="Workout options"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 w-56 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-1.5 z-30 space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setHiitOpen((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-elevated)] flex items-center justify-between font-medium"
                >
                  <span className="inline-flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent-text)]" /> Interval Timer
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{hiitOpen ? 'On' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWakeLockActive((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-elevated)] flex items-center justify-between font-medium"
                >
                  <span className="inline-flex items-center gap-2">
                    <Sun className="w-3.5 h-3.5 text-amber-400" /> Keep Screen Awake
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{wakeLockActive ? 'On' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddExerciseOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-elevated)] flex items-center gap-2 font-medium"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" /> Add Exercise
                </button>
                <div className="border-t border-[var(--border)] my-1" />
                {!confirmCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-500/10 text-rose-500 dark:text-rose-400 flex items-center gap-2 font-medium"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Discard Workout
                  </button>
                ) : (
                  <div className="p-2 rounded-lg bg-rose-500/10 space-y-2">
                    <div className="text-[11px] font-semibold text-rose-500 dark:text-rose-400">
                      Discard this session?
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirmCancel(false);
                          onUpdateSession(null);
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-rose-500 text-white font-semibold text-[11px]"
                      >
                        Discard
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        className="flex-1 py-1.5 rounded-lg bg-[var(--surface-elevated)] text-[var(--text)] font-medium text-[11px]"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Session Completion Progress Bar */}
        <div className="h-1 w-full bg-[var(--surface-elevated)]">
          <div
            className="h-full bg-[#C6FF00] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Quick Exercise Jump Strip */}
      {session.exercises.length > 1 && (
        <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5 -mx-1 px-1">
          {session.exercises.map((ex, idx) => {
            const doneCount = ex.sets.filter((s) => s.completed).length;
            const allDone = doneCount === ex.sets.length && ex.sets.length > 0;
            const shortName = ex.exerciseName.split('(')[0].trim();
            return (
              <button
                key={`${ex.exerciseId}-nav-${idx}`}
                type="button"
                onClick={() => {
                  setCollapsedExercises((prev) => ({ ...prev, [idx]: false }));
                  exerciseRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className={`shrink-0 h-8 px-3 rounded-full text-xs border transition-colors inline-flex items-center gap-1.5 ${
                  allDone
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-semibold'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] font-medium'
                }`}
              >
                {allDone && <Check className="w-3 h-3" />}
                <span className="truncate max-w-[130px]">{shortName}</span>
                <span className="font-mono text-[10px] opacity-75">
                  {doneCount}/{ex.sets.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Rest Timer Banner */}
      {restRemaining > 0 && (
        <div className="card overflow-hidden border-[var(--accent-border)]">
          <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-[var(--accent-soft)]">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--accent-text)]">
              <Clock className="w-4 h-4 animate-pulse shrink-0" />
              <span>Rest</span>
              <span className="font-mono text-base font-bold tabular-nums">{restRemaining}s</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = (restEndAt ?? Date.now()) - 15000;
                  if (next <= Date.now()) setRestEndAt(null);
                  else setRestEndAt(next);
                }}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestTotalSec((t) => t + 15);
                  setRestEndAt((prev) => (prev ?? Date.now()) + 15000);
                }}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setRestEndAt(null)}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#C6FF00] text-black"
              >
                Skip
              </button>
            </div>
          </div>
          <div className="h-1 w-full bg-[var(--surface-elevated)]">
            <div
              className="h-full bg-[#C6FF00] transition-all duration-300"
              style={{ width: `${restPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Interval / Cardio Timer */}
      {hiitOpen && (
        <div className="card p-4 space-y-3 border-[var(--accent-border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
              Interval Timer · Round {hiitCurrentRound}/{hiitRounds}
            </div>
            <div className="flex gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setHiitRunning(false);
                  setHiitWorkSec(30);
                  setHiitRestSec(60);
                  setHiitRounds(8);
                  setHiitCurrentRound(1);
                  setHiitPhase('work');
                  setHiitSecondsLeft(30);
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] font-medium"
              >
                30s / 60s
              </button>
              <button
                type="button"
                onClick={() => {
                  setHiitRunning(false);
                  setHiitWorkSec(60);
                  setHiitRestSec(60);
                  setHiitRounds(8);
                  setHiitCurrentRound(1);
                  setHiitPhase('work');
                  setHiitSecondsLeft(60);
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] font-medium"
              >
                60s / 60s
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className={`text-xs font-bold uppercase ${hiitPhase === 'work' ? 'text-[var(--accent-text)]' : 'text-sky-500 dark:text-sky-400'}`}>
                {hiitPhase === 'work' ? 'Work' : 'Rest'}
              </div>
              <div className="text-3xl font-bold font-mono tabular-nums">{hiitSecondsLeft}s</div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHiitRunning(!hiitRunning)}
                className="h-9 rounded-xl bg-[#C6FF00] text-black font-bold px-4 text-xs"
              >
                {hiitRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setHiitRunning(false);
                  setHiitCurrentRound(1);
                  setHiitPhase('work');
                  setHiitSecondsLeft(hiitWorkSec);
                }}
                className="h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 text-xs font-medium"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercises */}
      <div className="space-y-4">
        {session.exercises.map((ex, exIdx) => {
          const def = EXERCISES.find((e) => e.id === ex.exerciseId);
          const suggestion = def
            ? getProgressionSuggestion(
                ex.exerciseId,
                def.repRange,
                state.workoutSessions,
                readiness.score
              )
            : null;

          const prevSets = previousSetsByExercise[ex.exerciseId] ?? [];
          const doneSets = ex.sets.filter((s) => s.completed).length;
          const allDone = doneSets === ex.sets.length && ex.sets.length > 0;
          const isCollapsed = !!collapsedExercises[exIdx];
          const exVolume = Math.round(
            ex.sets.reduce((acc, s) => (s.completed ? acc + s.weightKg * s.reps : acc), 0)
          );

          // Alternative exercises for Swap picker (explicit substitutions first, then same primaryMuscle)
          const swapOptions: Exercise[] = def
            ? [
                ...def.substitutions
                  .map((id) => EXERCISES.find((e) => e.id === id))
                  .filter((e): e is Exercise => !!e),
                ...EXERCISES.filter(
                  (e) =>
                    e.id !== def.id &&
                    e.primaryMuscle === def.primaryMuscle &&
                    !def.substitutions.includes(e.id)
                ).slice(0, 6)
              ]
            : [];

          return (
            <div
              key={`${ex.exerciseId}-${exIdx}`}
              ref={(el) => {
                exerciseRefs.current[exIdx] = el;
              }}
              className={`card overflow-hidden transition-colors ${
                allDone ? 'border-[var(--accent-border)]' : ''
              }`}
            >
              {/* Exercise Header */}
              <div className="p-4 flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => def && setVisualEx(def)}
                  className="flex items-center gap-3 min-w-0 text-left group flex-1"
                >
                  {def?.gifUrl && (
                    <img
                      src={def.gifUrl}
                      alt={ex.exerciseName}
                      className="w-12 h-12 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm sm:text-base truncate group-hover:text-[var(--accent-text)] transition-colors">
                        {ex.exerciseName}
                      </h3>
                      {allDone && (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-[10px] font-bold">
                          <Check className="w-3 h-3" /> Done
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                      <span className="text-[var(--accent-text)] font-medium">{ex.primaryMuscle}</span>
                      {def && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {def.repRange[0] === def.repRange[1]
                              ? `${def.repRange[0]}s`
                              : `${def.repRange[0]}–${def.repRange[1]} reps`}
                          </span>
                          <span>·</span>
                          <span className="font-mono">{def.restSeconds}s rest</span>
                        </>
                      )}
                      {isCollapsed && exVolume > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-mono text-[var(--text)]">{exVolume.toLocaleString()} kg</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {def && (
                    <button
                      type="button"
                      onClick={() => setVisualEx(def)}
                      title="Form guide & muscle map"
                      className="h-8 px-2.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Form</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setOpenNotes((prev) => ({ ...prev, [exIdx]: !prev[exIdx] }))
                    }
                    title="Exercise notes"
                    className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
                      ex.notes || openNotes[exIdx]
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                    aria-label="Toggle notes"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                  {swapOptions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSwapPickerIdx(swapPickerIdx === exIdx ? null : exIdx)}
                      title="Swap exercise"
                      className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                        swapPickerIdx === exIdx
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span className="hidden sm:inline">Swap</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedExercises((prev) => ({ ...prev, [exIdx]: !prev[exIdx] }))
                    }
                    className="h-8 w-8 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
                    aria-label={isCollapsed ? 'Expand exercise' : 'Collapse exercise'}
                  >
                    {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {!isCollapsed && (
                <div className="px-4 pb-4 space-y-3">
                  {/* Inline Swap Picker */}
                  {swapPickerIdx === exIdx && swapOptions.length > 0 && (
                    <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                        <span>Choose a replacement for {ex.exerciseName}</span>
                        <button
                          type="button"
                          onClick={() => setSwapPickerIdx(null)}
                          className="text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                        {swapOptions.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => swapExerciseInSession(exIdx, opt.id)}
                            className="flex items-center gap-2.5 p-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent-border)] text-left transition-colors"
                          >
                            {opt.gifUrl && (
                              <img
                                src={opt.gifUrl}
                                alt={opt.name}
                                className="w-8 h-8 rounded-lg object-cover bg-[#F4F5F7] dark:bg-white/95 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{opt.name}</div>
                              <div className="text-[10px] text-[var(--text-muted)] truncate">{opt.equipment}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Optional Exercise Notes */}
                  {(openNotes[exIdx] || ex.notes) && (
                    <input
                      type="text"
                      value={ex.notes}
                      onChange={(e) => updateExerciseNotes(exIdx, e.target.value)}
                      placeholder="Add cue, seat pin, or grip note..."
                      className="w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[var(--accent-border)] focus:outline-none px-3 py-2 text-xs text-[var(--text)]"
                    />
                  )}

                  {/* Progression Hint */}
                  {suggestion && (
                    <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] px-3 py-2 text-xs text-[var(--accent-text)] flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{suggestion.message}</span>
                    </div>
                  )}

                  {/* Set Table */}
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-[40px_1fr_76px_68px_46px_44px] sm:grid-cols-[44px_1fr_88px_80px_52px_48px] gap-1.5 items-center text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
                      <div className="text-center">Set</div>
                      <div>Prev</div>
                      <div className="text-center">Kg</div>
                      <div className="text-center">Reps</div>
                      <div className="text-center">RIR</div>
                      <div className="text-center">Done</div>
                    </div>

                    {ex.sets.map((st, setIdx) => {
                      const prevSet = prevSets[setIdx];
                      const workingIdx =
                        ex.sets.slice(0, setIdx + 1).filter((s) => s.type === 'working').length;
                      const setBadgeLabel =
                        st.type === 'warmup' ? 'W' : st.type === 'drop' ? 'D' : String(workingIdx || setIdx + 1);
                      const setBadgeClass =
                        st.type === 'warmup'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          : st.type === 'drop'
                          ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30'
                          : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)]';

                      return (
                        <div
                          key={st.id}
                          className={`grid grid-cols-[40px_1fr_76px_68px_46px_44px] sm:grid-cols-[44px_1fr_88px_80px_52px_48px] gap-1.5 items-center rounded-xl px-1.5 py-1.5 transition-colors border ${
                            st.completed
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                              : 'bg-[var(--surface-elevated)] border-transparent'
                          }`}
                        >
                          {/* Set Type Badge (Tap to cycle Working / Warmup / Drop) */}
                          <button
                            type="button"
                            onClick={() => updateSet(exIdx, setIdx, { type: nextSetType(st.type) })}
                            title="Tap to switch set type (Working / Warmup / Drop)"
                            className={`h-9 w-9 mx-auto rounded-lg border text-xs font-bold font-mono flex items-center justify-center ${setBadgeClass}`}
                          >
                            {setBadgeLabel}
                          </button>

                          {/* Previous Session Reference (Tap to copy) */}
                          <button
                            type="button"
                            disabled={!prevSet}
                            onClick={() => {
                              if (!prevSet) return;
                              haptic('tap');
                              updateSet(exIdx, setIdx, {
                                weightKg: prevSet.weightKg,
                                reps: prevSet.reps
                              });
                            }}
                            title={prevSet ? 'Tap to copy previous set' : 'No previous set'}
                            className={`text-left text-xs font-mono tabular-nums truncate px-1 ${
                              prevSet
                                ? 'text-[var(--text-muted)] hover:text-[var(--accent-text)] cursor-pointer'
                                : 'text-[var(--text-muted)]/40 cursor-default'
                            }`}
                          >
                            {prevSet ? `${prevSet.weightKg}×${prevSet.reps}` : '—'}
                          </button>

                          {/* Weight (Kg) */}
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="0.5"
                            value={st.weightKg}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, {
                                weightKg: Math.max(0, Number(e.target.value) || 0)
                              })
                            }
                            aria-label={`Set ${setIdx + 1} weight in kg`}
                            className="w-full h-9 rounded-lg bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent-border)] focus:outline-none px-2 text-center text-sm font-semibold font-mono tabular-nums text-[var(--text)]"
                          />

                          {/* Reps */}
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={st.reps}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, {
                                reps: Math.max(0, Number(e.target.value) || 0)
                              })
                            }
                            aria-label={`Set ${setIdx + 1} reps`}
                            className="w-full h-9 rounded-lg bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent-border)] focus:outline-none px-2 text-center text-sm font-semibold font-mono tabular-nums text-[var(--text)]"
                          />

                          {/* RIR Tap-to-Cycle */}
                          <button
                            type="button"
                            onClick={() => updateSet(exIdx, setIdx, { rir: nextRir(st.rir) })}
                            title="Reps in Reserve — tap to cycle"
                            className="h-9 w-full rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-mono font-semibold tabular-nums text-[var(--text-muted)] hover:text-[var(--text)]"
                          >
                            {st.rir}
                          </button>

                          {/* Complete Check */}
                          <button
                            type="button"
                            onClick={() =>
                              updateSet(
                                exIdx,
                                setIdx,
                                { completed: !st.completed },
                                def?.restSeconds ?? 60
                              )
                            }
                            className={`h-9 w-10 mx-auto rounded-lg flex items-center justify-center transition-colors ${
                              st.completed
                                ? 'bg-[#C6FF00] text-black shadow-sm'
                                : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                            }`}
                            aria-label="Toggle set complete"
                          >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Card Footer: Add Set / Remove Last Set */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => addSet(exIdx)}
                      className="flex-1 h-9 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] border border-[var(--border)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--text)] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" /> Add Set
                    </button>
                    {ex.sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSet(exIdx, ex.sets.length - 1)}
                        title="Remove last set"
                        className="h-9 px-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs text-[var(--text-muted)] hover:text-rose-500 inline-flex items-center gap-1 transition-colors"
                        aria-label="Remove last set"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Exercise Mid-Workout CTA */}
      <button
        type="button"
        onClick={() => setAddExerciseOpen(true)}
        className="w-full h-11 rounded-2xl border border-dashed border-[var(--border)] hover:border-[var(--accent-border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center justify-center gap-2 transition-colors"
      >
        <Plus className="w-4 h-4 text-[var(--accent-text)]" /> Add Exercise to Session
      </button>

      {/* Add Exercise Modal */}
      {addExerciseOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setAddExerciseOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl space-y-3 max-h-[85dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Add Exercise</h3>
              <button
                type="button"
                onClick={() => setAddExerciseOpen(false)}
                className="p-1.5 rounded-lg bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={exerciseSearch}
                onChange={(e) => setExerciseSearch(e.target.value)}
                placeholder="Search exercise, muscle, or equipment..."
                autoFocus
                className="w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[var(--accent-border)] focus:outline-none pl-9 pr-3 py-2 text-sm text-[var(--text)]"
              />
            </div>

            <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1 shrink-0">
              {(['All', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quadriceps', 'Hamstrings', 'Core', 'Cardio'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMuscleFilter(m)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                    muscleFilter === m
                      ? 'bg-[#C6FF00] text-black border-[#C6FF00] font-semibold'
                      : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto space-y-1.5 flex-1 pr-1">
              {filteredCatalog.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => addExerciseToSession(ex)}
                  className="w-full p-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--accent-border)] flex items-center gap-3 text-left transition-colors"
                >
                  {ex.gifUrl && (
                    <img
                      src={ex.gifUrl}
                      alt={ex.name}
                      className="w-10 h-10 rounded-lg object-cover bg-[#F4F5F7] dark:bg-white/95 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{ex.name}</div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {ex.primaryMuscle} · {ex.equipment} · {ex.defaultSets}×{ex.repRange[0]}–{ex.repRange[1]}
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                </button>
              ))}
              {filteredCatalog.length === 0 && (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No matching exercises found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ExerciseVisualModal exercise={visualEx} onClose={() => setVisualEx(null)} />
      <MinimalCelebration
        visible={!!celebration}
        title={celebration?.title ?? ''}
        subtitle={celebration?.subtitle ?? ''}
        onDismiss={() => setCelebration(null)}
      />
    </div>
  );
};
