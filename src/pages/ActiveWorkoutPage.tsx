import React, { useEffect, useState } from 'react';
import { AppState, Exercise, LoggedSet, WorkoutSession } from '../types';
import { EXERCISES } from '../data/exercises';
import { calculateReadiness, elapsedSeconds, getProgressionSuggestion } from '../utils/calculations';
import { haptic } from '../utils/haptics';
import { playTimerChime } from '../utils/audioCue';
import { ExerciseVisualModal } from '../components/ExerciseVisualModal';
import { MinimalCelebration } from '../components/MinimalCelebration';
import { getTodayISO } from '../data/defaultData';
import {
  Check,
  Clock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  XCircle,
  Sparkles,
  Eye,
  Sun,
  MoreHorizontal
} from 'lucide-react';

interface Props {
  state: AppState;
  onUpdateSession: (session: WorkoutSession | null) => void;
  onCompleteSession: (session: WorkoutSession) => void;
  onStartToday: () => void;
}

export const ActiveWorkoutPage: React.FC<Props> = ({
  state,
  onUpdateSession,
  onCompleteSession,
  onStartToday
}) => {
  const session = state.activeSession;
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [summarySession, setSummarySession] = useState<WorkoutSession | null>(null);
  const [visualEx, setVisualEx] = useState<Exercise | null>(null);
  const [celebration, setCelebration] = useState<{ title: string; subtitle: string } | null>(null);

  // Screen Wake Lock ("Keep Screen Awake" during workout)
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Built-in HIIT Interval Timer
  const [hiitOpen, setHiitOpen] = useState(false);
  const [hiitWorkSec, setHiitWorkSec] = useState(30);
  const [hiitRestSec, setHiitRestSec] = useState(60);
  const [hiitRounds, setHiitRounds] = useState(8);
  const [hiitCurrentRound, setHiitCurrentRound] = useState(1);
  const [hiitPhase, setHiitPhase] = useState<'work' | 'recover'>('work');
  const [hiitSecondsLeft, setHiitSecondsLeft] = useState(30);
  const [hiitRunning, setHiitRunning] = useState(false);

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

  // Timestamp-accurate elapsed workout timer (survives backgrounding / tab switches)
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

  // Timestamp-accurate rest countdown timer (immune to background throttling)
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
      <div className="max-w-2xl mx-auto rounded-2xl bg-[var(--surface)] border border-emerald-500/30 p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Workout Complete!</h2>
            <p className="text-sm text-[var(--text-muted)]">{summarySession.title}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 border border-[var(--border)]">
            <div className="text-xs text-[var(--text-muted)]">Duration</div>
            <div className="text-lg font-bold tabular-nums">{Math.round(summarySession.durationSeconds / 60)} min</div>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 border border-[var(--border)]">
            <div className="text-xs text-[var(--text-muted)]">Total Volume</div>
            <div className="text-lg font-bold tabular-nums">{summarySession.totalVolumeKg.toLocaleString()} kg</div>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 border border-[var(--border)]">
            <div className="text-xs text-[var(--text-muted)]">Completed Sets</div>
            <div className="text-lg font-bold tabular-nums">{totalSets}</div>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 border border-[var(--border)]">
            <div className="text-xs text-[var(--text-muted)]">Total Reps</div>
            <div className="text-lg font-bold tabular-nums">{totalReps}</div>
          </div>
        </div>

        {summarySession.prsAchieved.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-sm">
            <span className="font-semibold text-amber-400">Personal Records: </span>
            {summarySession.prsAchieved.join(', ')}
          </div>
        )}

        <button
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
          Start today’s scheduled workout or pick any session from Workouts. Your progress saves automatically.
        </p>
        <button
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

  const updateSet = (exIdx: number, setIdx: number, patch: Partial<LoggedSet>, autoRestSeconds = 60) => {
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const nextSets = ex.sets.map((st, j) => (j === setIdx ? { ...st, ...patch } : st));
      return { ...ex, sets: nextSets };
    });
    if (patch.completed === true) {
      haptic('tap');
      setRestEndAt(Date.now() + autoRestSeconds * 1000);

      // Check if all sets of this exercise are now completed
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

  const addSet = (exIdx: number) => {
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
    const nextExercises = session.exercises.map((ex, i) =>
      i === exIdx
        ? {
            ...ex,
            exerciseId: replacement.id,
            exerciseName: replacement.name,
            primaryMuscle: replacement.primaryMuscle
          }
        : ex
    );
    onUpdateSession({ ...session, exercises: nextExercises });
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

  const mins = Math.floor(liveElapsed / 60);
  const secs = liveElapsed % 60;

  return (
    <div className="space-y-5 pb-20">
      {/* Sticky Active Header */}
      <div className="sticky top-14 z-20 card-glass p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
            {session.dayName} · {session.status === 'paused' ? 'Paused' : 'Live'}
          </div>
          <h1 className="text-base sm:text-lg font-bold leading-tight truncate">{session.title}</h1>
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
            className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center"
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
            onClick={() => setMenuOpen((v) => !v)}
            className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
            aria-label="Workout options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 w-52 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-1.5 z-30 space-y-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setHiitOpen((v) => !v);
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-elevated)] flex items-center justify-between font-medium"
              >
                <span className="inline-flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-[#00F0FF]" /> Interval Timer</span>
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
                <span className="inline-flex items-center gap-2"><Sun className="w-3.5 h-3.5 text-amber-400" /> Keep Screen Awake</span>
                <span className="text-[10px] text-[var(--text-muted)]">{wakeLockActive ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onUpdateSession(null);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-500/10 text-rose-400 flex items-center gap-2 font-medium"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Workout
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interval / Cardio Timer */}
      {hiitOpen && (
        <div className="card p-4 space-y-3 border-[#00F0FF]/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#00F0FF]">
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
              <div className={`text-xs font-bold uppercase ${hiitPhase === 'work' ? 'text-[#C6FF00]' : 'text-[#00F0FF]'}`}>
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

      {/* Rest Timer Banner */}
      {restRemaining > 0 && (
        <div className="rounded-xl bg-blue-500/15 border border-blue-500/30 px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-300">
            <Clock className="w-4 h-4 animate-pulse" />
            Rest Timer: <span className="font-mono text-base tabular-nums">{restRemaining}s</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setRestEndAt((prev) => (prev ?? Date.now()) + 15000)}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300"
            >
              +15s
            </button>
            <button
              onClick={() => setRestEndAt(null)}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200"
            >
              Skip
            </button>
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
          const subId = def?.substitutions[0];
          const subDef = EXERCISES.find((e) => e.id === subId);

          return (
            <div
              key={`${ex.exerciseId}-${exIdx}`}
              className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => def && setVisualEx(def)}
                  className="flex items-center gap-3 text-left group"
                >
                  {def?.gifUrl && (
                    <img
                      src={def.gifUrl}
                      alt={ex.exerciseName}
                      className="w-12 h-12 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
                    />
                  )}
                  <div>
                    <h3 className="font-bold text-sm sm:text-base group-hover:text-[var(--accent-text)] transition-colors">{ex.exerciseName}</h3>
                    <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{ex.primaryMuscle}</span>
                      {def && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {def.repRange[0] === def.repRange[1] ? `${def.repRange[0]}s hold` : `${def.repRange[0]}–${def.repRange[1]} reps`}
                          </span>
                          <span>·</span>
                          <span className="font-mono">Tempo {def.tempo}</span>
                          <span>·</span>
                          <span className="font-mono">RIR {def.targetRIR}</span>
                          <span>·</span>
                          <span className="font-mono">{def.restSeconds}s rest</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5">
                  {def && (
                    <button
                      onClick={() => setVisualEx(def)}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] text-emerald-400"
                    >
                      <Eye className="w-3.5 h-3.5" /> Form
                    </button>
                  )}
                  {subDef && (
                    <button
                      onClick={() => swapExerciseInSession(exIdx, subDef.id)}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] hover:bg-[var(--surface-muted)]"
                    >
                      <RefreshCw className="w-3 h-3" /> Swap
                    </button>
                  )}
                </div>
              </div>

              {suggestion && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-300 flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{suggestion.message}</span>
                </div>
              )}

              {/* Set Table */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold uppercase text-[var(--text-muted)] px-1">
                  <div className="col-span-2">Set</div>
                  <div className="col-span-3">Kg</div>
                  <div className="col-span-3">Reps</div>
                  <div className="col-span-2">RIR</div>
                  <div className="col-span-2 text-right">Done</div>
                </div>

                {ex.sets.map((st, setIdx) => (
                  <div
                    key={st.id}
                    className={`grid grid-cols-12 gap-2 items-center rounded-xl px-2 py-1.5 transition-colors ${
                      st.completed ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-[var(--surface-elevated)]'
                    }`}
                  >
                    <div className="col-span-2 flex items-center gap-1">
                      <select
                        value={st.type}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, { type: e.target.value as LoggedSet['type'] })
                        }
                        className="bg-transparent text-xs font-semibold focus:outline-none"
                      >
                        <option value="warmup">W</option>
                        <option value="working">{setIdx + 1}</option>
                        <option value="drop">D</option>
                      </select>
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        value={st.weightKg}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, { weightKg: Number(e.target.value) })
                        }
                        className="w-full rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2 py-1 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={st.reps}
                        onChange={(e) => updateSet(exIdx, setIdx, { reps: Number(e.target.value) })}
                        className="w-full rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2 py-1 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={5}
                        value={st.rir}
                        onChange={(e) => updateSet(exIdx, setIdx, { rir: Number(e.target.value) })}
                        className="w-full rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2 py-1 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <button
                        onClick={() =>
                          updateSet(
                            exIdx,
                            setIdx,
                            { completed: !st.completed },
                            def?.restSeconds ?? 60
                          )
                        }
                        className={`p-1.5 rounded-lg transition-colors ${
                          st.completed
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]'
                        }`}
                        aria-label="Toggle set complete"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      {ex.sets.length > 1 && (
                        <button
                          onClick={() => removeSet(exIdx, setIdx)}
                          className="p-1 text-[var(--text-muted)] hover:text-rose-400"
                          aria-label="Delete set"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center pt-1">
                <button
                  onClick={() => addSet(exIdx)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Set
                </button>
              </div>
            </div>
          );
        })}
      </div>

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
