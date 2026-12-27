import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Exercise, MuscleGroup } from '../types';
import { EXERCISES } from '../data/exercises';
import { RESEARCH_SOURCES } from '../data/research';
import { ExerciseVisualModal } from '../components/ExerciseVisualModal';
import { generateDynamicScheduleForWakeTime } from '../utils/calculations';
import { switchDayToHome } from '../utils/planGenerator';
import { getToday, getTodayIndex } from '../utils/date';
import {
  Play,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Flame,
  BookMarked,
  ExternalLink,
  Clock,
  Search,
  Dumbbell,
  Library
} from 'lucide-react';

type MuscleFilter = 'All' | 'Chest' | 'Back' | 'Shoulders' | 'Biceps' | 'Triceps' | 'Legs' | 'Core' | 'Cardio';
const MUSCLE_FILTERS: MuscleFilter[] = ['All', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Core', 'Cardio'];
const LEG_MUSCLES: MuscleGroup[] = ['Quadriceps', 'Hamstrings', 'Glutes', 'Calves'];

function matchesMuscleFilter(ex: Exercise, filter: MuscleFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Legs') {
    return LEG_MUSCLES.includes(ex.primaryMuscle) || ex.secondaryMuscles.some((m) => LEG_MUSCLES.includes(m));
  }
  return ex.primaryMuscle === filter || ex.secondaryMuscles.includes(filter);
}

interface Props {
  state: AppState;
  onStartWorkout: (dayIndex: number) => void;
  onSwapExercise: (dayIndex: number, blockId: string, oldId: string, newId: string) => void;
  onResetToSciencePlan: () => void;
}

export const WorkoutPlannerPage: React.FC<Props> = ({
  state,
  onStartWorkout,
  onSwapExercise,
  onResetToSciencePlan
}) => {
  const todayIdx = getTodayIndex();
  const [selectedDay, setSelectedDay] = useState<number>(todayIdx);
  const [visualEx, setVisualEx] = useState<Exercise | null>(null);
  const [showScience, setShowScience] = useState(false);
  const [syncedToast, setSyncedToast] = useState(false);
  const [homeOverride, setHomeOverride] = useState(false);
  const [viewTab, setViewTab] = useState<'plan' | 'library'>('plan');
  const [muscleFilter, setMuscleFilter] = useState<MuscleFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedBlocks, setCollapsedBlocks] = useState<Record<string, boolean>>({});
  const dayStripRef = useRef<HTMLDivElement>(null);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (!matchesMuscleFilter(ex, muscleFilter)) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q)
      );
    });
  }, [muscleFilter, searchQuery]);

  useEffect(() => {
    const activeBtn = dayStripRef.current?.querySelector(`[data-day="${selectedDay}"]`);
    activeBtn?.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
  }, [selectedDay]);

  const rawPlan = state.workoutPlan[selectedDay] ?? state.workoutPlan[0];
  const plan = homeOverride ? switchDayToHome(rawPlan, state.profile) : rawPlan;
  const today = getToday();
  const clockedWake = state.wakeClockInByDate?.[today];
  const dynSchedule = generateDynamicScheduleForWakeTime(clockedWake ?? state.profile.wakeTime, state.profile);

  const weeklyVolume: Partial<Record<MuscleGroup, number>> = {};
  state.workoutPlan.forEach((day) => {
    day.blocks.forEach((block) => {
      block.exercises.forEach((item) => {
        const ex = EXERCISES.find((e) => e.id === item.exerciseId);
        if (ex && ex.category !== 'Cardio' && ex.category !== 'Mobility') {
          weeklyVolume[ex.primaryMuscle] = (weeklyVolume[ex.primaryMuscle] ?? 0) + item.sets;
        }
      });
    });
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Segmented View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workouts</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            {viewTab === 'plan'
              ? 'Tap any exercise for form & muscles, then start your lift.'
              : 'Browse exercises by muscle group and tap for form & cues.'}
          </p>
        </div>

        <div className="inline-flex rounded-full bg-[var(--surface)] border border-[var(--border)] p-1 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setViewTab('plan')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              viewTab === 'plan' ? 'bg-[#C6FF00] text-black font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" /> My Plan
          </button>
          <button
            type="button"
            onClick={() => setViewTab('library')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              viewTab === 'library' ? 'bg-[#C6FF00] text-black font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Library className="w-3.5 h-3.5" /> Library ({EXERCISES.length})
          </button>
        </div>
      </div>

      {viewTab === 'library' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercise, muscle, or equipment..."
              className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border)] focus:border-[#C6FF00] focus:outline-none pl-10 pr-4 py-2.5 text-sm text-[var(--text)]"
            />
          </div>

          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5 -mx-1 px-1">
            {MUSCLE_FILTERS.map((m) => {
              const count = EXERCISES.filter((ex) => matchesMuscleFilter(ex, m)).length;
              const active = muscleFilter === m;
              return (
                <button
                  type="button"
                  key={m}
                  onClick={() => setMuscleFilter(m)}
                  className={`shrink-0 h-8 px-3 rounded-full text-xs border transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#C6FF00] text-black border-[#C6FF00] font-semibold'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] font-medium'
                  }`}
                >
                  <span>{m}</span>
                  <span className="opacity-65 font-mono text-[11px]">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {filteredExercises.map((ex) => (
              <button
                type="button"
                key={ex.id}
                onClick={() => setVisualEx(ex)}
                className="card-elevated p-3.5 flex items-center gap-3.5 text-left hover:border-[#C6FF00]/45 transition-colors active:scale-[0.99]"
              >
                {ex.gifUrl && (
                  <img
                    src={ex.gifUrl}
                    alt={ex.name}
                    loading="lazy"
                    className="w-12 h-12 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{ex.name}</div>
                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                    <span className="text-[var(--accent-text)] font-medium">{ex.primaryMuscle}</span>
                    <span>·</span>
                    <span>{ex.equipment}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {ex.defaultSets} × {ex.repRange[0] === ex.repRange[1] ? `${ex.repRange[0]}s` : `${ex.repRange[0]}–${ex.repRange[1]}`} · Tempo {ex.tempo} · RIR {ex.targetRIR}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {filteredExercises.length === 0 && (
            <div className="card p-8 text-center text-xs text-[var(--text-muted)]">
              No exercises matched “{searchQuery}”.
            </div>
          )}
        </div>
      )}

      {viewTab === 'plan' && (
        <>
          {/* Plan Actions Toolbar */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {state.profile.trainingMode !== 'home' && !rawPlan.isRecoveryDay && (
              <button
                type="button"
                onClick={() => setHomeOverride((v) => !v)}
                className={`h-9 inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold active:scale-95 transition-all ${
                  homeOverride
                    ? 'bg-[var(--accent-soft)] border-[#C6FF00] text-[var(--accent-text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {homeOverride ? 'Home Mode' : 'Switch to Home'}
              </button>
            )}
            <button
              onClick={() => {
                onResetToSciencePlan();
                setSyncedToast(true);
                setTimeout(() => setSyncedToast(false), 2000);
              }}
              className="h-9 inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-muted)]"
              title="Reset to default plan"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {syncedToast ? 'Synced' : 'Sync Plan'}
            </button>
            <button
              onClick={() => onStartWorkout(selectedDay)}
              className="h-9 inline-flex items-center gap-2 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-4 text-xs sm:text-sm transition-all active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Start Lift
            </button>
          </div>

      {/* Swipeable Mon-Sun Slider on Mobile, 7-Col Grid on Desktop */}
      <div
        ref={dayStripRef}
        className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2 pb-0.5 -mx-1 px-1 md:grid md:grid-cols-7 md:overflow-visible"
      >
        {state.workoutPlan.map((d) => {
          const active = selectedDay === d.dayIndex;
          const isToday = d.dayIndex === todayIdx;
          const hasHiit = d.blocks.some((b) => b.exercises.some((e) => e.exerciseId.startsWith('hiit-')));
          const shortFocus = d.isRecoveryDay ? 'Recovery' : d.focus.split(',')[0].replace(' Endurance', '');
          return (
            <button
              key={d.dayIndex}
              data-day={d.dayIndex}
              onClick={() => setSelectedDay(d.dayIndex)}
              className={`snap-start shrink-0 min-w-[116px] md:min-w-0 text-left rounded-xl px-3 py-2.5 border transition-colors ${
                active
                  ? 'bg-[var(--accent-soft)] border-[#C6FF00] text-[var(--text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-slate-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold gap-1">
                <span>{d.dayName.slice(0, 3)}</span>
                <div className="flex items-center gap-1">
                  {isToday && (
                    <span className="text-[9px] font-bold text-[var(--accent-text)] uppercase">Today</span>
                  )}
                  {hasHiit && <Flame className="w-3.5 h-3.5 text-amber-400" />}
                </div>
              </div>
              <div className="text-[11px] truncate mt-0.5 text-[var(--text)]">
                {shortFocus}
              </div>
              <div className="text-[10px] font-mono mt-0.5">{d.estimatedDurationMin} min</div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Prepare-to-Train View */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {plan.isRecoveryDay ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  Recovery Day · 9k+ NEAT Steps
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)]">
                    <Clock className="w-3 h-3" /> Gym {dynSchedule.gymStart}–{dynSchedule.gymEnd}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Pre-Workout Meal: {dynSchedule.mealTimes['Pre-Workout']}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-lg font-bold">{plan.title}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {plan.warmUp}
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 shrink-0">
            ~{plan.estimatedDurationMin} min
          </span>
        </div>

        {/* Clean Exercise Cards with Live GIF Previews */}
        <div className="space-y-4">
          {plan.blocks.map((block) => {
            const isCollapsed = !!collapsedBlocks[block.id];
            return (
              <div key={block.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedBlocks((prev) => ({ ...prev, [block.id]: !prev[block.id] }))
                  }
                  className="w-full flex items-center justify-between text-xs px-1 py-1 text-left hover:text-[var(--accent-text)] transition-colors"
                >
                  <span className="font-semibold text-[var(--text)]">{block.title}</span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] font-mono">
                    <span>{block.exercises.length} exercises · {block.restSeconds}s rest</span>
                    {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                  </span>
                </button>

                {!isCollapsed && (
                  <div className="space-y-2">
                    {block.exercises.map((item) => {
                      const ex = EXERCISES.find((e) => e.id === item.exerciseId);
                      if (!ex) return null;
                      const subId = ex.substitutions[0];
                      const subEx = EXERCISES.find((e) => e.id === subId);

                      return (
                        <div
                          key={ex.id}
                          className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3 flex items-center justify-between gap-3 hover:border-[#C6FF00]/40 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => setVisualEx(ex)}
                            className="flex items-center gap-3 min-w-0 text-left flex-1"
                          >
                            {ex.gifUrl && (
                              <img
                                src={ex.gifUrl}
                                alt={ex.name}
                                loading="lazy"
                                className="w-12 h-12 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">{ex.name}</div>
                              <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                <span className="text-[var(--accent-text)] font-medium">{ex.primaryMuscle}</span>
                                <span>·</span>
                                <span className="font-mono tabular-nums text-[var(--text)]">
                                  {item.sets} × {item.repRange[0] === item.repRange[1] ? `${item.repRange[0]}s` : `${item.repRange[0]}–${item.repRange[1]}`}
                                </span>
                                <span>·</span>
                                <span className="font-mono text-[11px]">Tempo {ex.tempo}</span>
                                <span>·</span>
                                <span className="font-mono text-[11px]">RIR {ex.targetRIR}</span>
                              </div>
                            </div>
                          </button>

                          {subEx && (
                            <button
                              onClick={() => onSwapExercise(selectedDay, block.id, ex.id, subEx.id)}
                              title={`Swap to ${subEx.name}`}
                              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] shrink-0"
                            >
                              <RefreshCw className="w-3 h-3" /> Swap
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-[var(--text-muted)]">
          <strong className="text-amber-300">Post-Lifting HIIT / Cardio: </strong>
          {plan.cardioPrescription}
        </div>
      </div>

      {/* Collapsible Science & References (Keeps UI Minimalistic) */}
      <div className="card">
        <button
          onClick={() => setShowScience(!showScience)}
          className="w-full p-4 flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <span className="inline-flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-[var(--accent-text)]" />
            Weekly Sets per Muscle &amp; Sources
          </span>
          {showScience ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showScience && (
          <div className="px-4 pb-4 space-y-4 border-t border-[var(--border)] pt-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {Object.entries(weeklyVolume).map(([m, sets]) => (
                <div key={m} className="card-elevated p-2.5 text-xs">
                  <div className="text-[var(--text-muted)]">{m}</div>
                  <div className="font-bold tabular-nums">{sets} sets/wk</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {RESEARCH_SOURCES.filter((s) =>
                ['SRC-05', 'SRC-06', 'SRC-08', 'SRC-11', 'SRC-22', 'SRC-23', 'SRC-24', 'SRC-25'].includes(s.id)
              ).map((src) => (
                <a
                  key={src.id}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="card-elevated p-3 hover:border-emerald-500/40 transition-colors flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{src.authors.split(',')[0]} ({src.year}) — {src.id}</div>
                    <div className="text-[var(--text-muted)] line-clamp-1">{src.title}</div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
        </>
      )}

      <ExerciseVisualModal exercise={visualEx} onClose={() => setVisualEx(null)} />
    </div>
  );
};
