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
  Library,
  MoreHorizontal,
  Sparkles,
  X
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
  onResumeActive?: () => void;
  onSwapExercise: (dayIndex: number, blockId: string, oldId: string, newId: string) => void;
  onResetToSciencePlan: () => void;
}

export const WorkoutPlannerPage: React.FC<Props> = ({
  state,
  onStartWorkout,
  onResumeActive,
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
  const [libraryLimit, setLibraryLimit] = useState(24);
  const [collapsedBlocks, setCollapsedBlocks] = useState<Record<string, boolean>>({});
  const [planMenuOpen, setPlanMenuOpen] = useState(false);
  const dayStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLibraryLimit(24);
  }, [muscleFilter, searchQuery]);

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
              ? 'Pick a day, review exercises, and start your lift.'
              : 'Browse exercises by muscle group and tap for form.'}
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

      {state.activeSession && onResumeActive && (
        <button
          type="button"
          onClick={onResumeActive}
          className="w-full card p-3.5 border-[var(--accent-border)] bg-[var(--accent-soft)] flex items-center justify-between gap-3 text-left hover:brightness-95 transition-all"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C6FF00] animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
                Workout in Progress
              </div>
              <div className="text-sm font-bold truncate text-[var(--text)]">
                {state.activeSession.title}
              </div>
            </div>
          </div>
          <span className="h-9 px-3.5 rounded-xl bg-[#C6FF00] text-black text-xs font-bold inline-flex items-center gap-1.5 shrink-0">
            <Play className="w-3.5 h-3.5 fill-current" /> Resume
          </span>
        </button>
      )}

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
            {filteredExercises.slice(0, libraryLimit).map((ex) => (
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
                    decoding="async"
                    className="w-12 h-12 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{ex.name}</div>
                  <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 truncate">
                    <span className="text-[var(--accent-text)] font-medium">{ex.primaryMuscle}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums text-[var(--text)]">
                      {ex.defaultSets} × {ex.repRange[0] === ex.repRange[1] ? `${ex.repRange[0]}s` : `${ex.repRange[0]}–${ex.repRange[1]}`}
                    </span>
                    <span>·</span>
                    <span className="truncate">{ex.equipment}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {filteredExercises.length > libraryLimit && (
            <button
              type="button"
              onClick={() => setLibraryLimit((n) => n + 24)}
              className="w-full h-10 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
            >
              Show more ({filteredExercises.length - libraryLimit} remaining)
            </button>
          )}

          {filteredExercises.length === 0 && (
            <div className="card p-8 text-center text-xs text-[var(--text-muted)]">
              No exercises matched “{searchQuery}”.
            </div>
          )}
        </div>
      )}

      {viewTab === 'plan' && (
        <>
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
                  onClick={() => {
                    setSelectedDay(d.dayIndex);
                    setPlanMenuOpen(false);
                  }}
                  className={`snap-start shrink-0 min-w-[104px] md:min-w-0 text-left rounded-xl px-3 py-2 border transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] border-[#C6FF00] text-[var(--text)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-slate-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold gap-1">
                    <span>{d.dayName.slice(0, 3)}</span>
                    <div className="flex items-center gap-1">
                      {isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C6FF00]" title="Today" />
                      )}
                      {hasHiit && <Flame className="w-3 h-3 text-amber-400" />}
                    </div>
                  </div>
                  <div className="text-[11px] font-medium truncate mt-0.5 text-[var(--text)]">
                    {shortFocus}
                  </div>
                  <div className="text-[10px] font-mono mt-0.5 opacity-75">{d.estimatedDurationMin}m</div>
                </button>
              );
            })}
          </div>

          {/* Selected Day Card */}
          <div className="card p-4 sm:p-5 space-y-4">
            <div className="space-y-3 pb-3.5 border-b border-[var(--border)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {plan.isRecoveryDay ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
                        Recovery · 9k+ Steps
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
                        <Clock className="w-3 h-3" /> {dynSchedule.gymStart}–{dynSchedule.gymEnd} · {plan.estimatedDurationMin}m
                      </span>
                    )}
                    {homeOverride && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)]">
                        Home Mode
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight">{plan.title}</h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                    {plan.warmUp}
                  </p>
                </div>

                {/* Secondary Actions Menu */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setPlanMenuOpen((v) => !v)}
                    aria-label="Plan options"
                    className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Clear Primary CTA + Google AI Mode */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => onStartWorkout(selectedDay)}
                    className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-5 text-sm transition-all active:scale-[0.99]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {plan.isRecoveryDay ? 'Start Recovery Session' : 'Start Lift'}
                  </button>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`${plan.title} workout form tips and video tutorials`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-3.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--accent-border)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    <span>Guide &amp; Videos</span>
                  </a>
                </div>
                {!plan.isRecoveryDay && (
                  <span className="hidden sm:inline text-xs font-mono text-[var(--text-muted)]">
                    Pre-workout meal at {dynSchedule.mealTimes['Pre-Workout']}
                  </span>
                )}
              </div>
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
                  className="w-full min-h-[40px] flex items-center justify-between text-xs px-1 py-1.5 text-left hover:text-[var(--accent-text)] transition-colors"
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
                                className="w-11 h-11 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">{ex.name}</div>
                              <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 truncate">
                                <span className="font-mono tabular-nums text-[var(--text)]">
                                  {item.sets} × {item.repRange[0] === item.repRange[1] ? `${item.repRange[0]}s` : `${item.repRange[0]}–${item.repRange[1]}`}
                                </span>
                                <span>·</span>
                                <span className="text-[var(--accent-text)] font-medium truncate">{ex.primaryMuscle}</span>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={`https://www.google.com/search?q=${encodeURIComponent(`${ex.name} proper form tutorial video and cues`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Google guide & videos for ${ex.name}`}
                              className="h-9 px-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent-border)] inline-flex items-center gap-1"
                            >
                              <Sparkles className="w-3 h-3 text-[var(--accent-text)]" />
                              <span>Guide</span>
                            </a>
                            {subEx && (
                              <button
                                type="button"
                                onClick={() => onSwapExercise(selectedDay, block.id, ex.id, subEx.id)}
                                title={`Swap to ${subEx.name}`}
                                className="h-9 inline-flex items-center gap-1 text-xs font-medium px-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span className="hidden sm:inline">Swap</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3 flex items-start gap-2.5 text-xs text-[var(--text-muted)]">
          <Flame className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[var(--text)]">Cardio: </span>
            {plan.cardioPrescription}
          </div>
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
                  className="card-elevated p-3 hover:border-[var(--accent-border)] transition-colors flex items-start justify-between gap-2 text-xs"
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

      {/* Plan Options Action Sheet */}
      {planMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setPlanMenuOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-4 shadow-2xl space-y-2 overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-1">
              <h3 className="font-bold text-sm">Plan Options</h3>
              <button
                type="button"
                onClick={() => setPlanMenuOpen(false)}
                className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
                aria-label="Close options"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {state.profile.trainingMode !== 'home' && !rawPlan.isRecoveryDay && (
              <button
                type="button"
                onClick={() => {
                  setHomeOverride((v) => !v);
                  setPlanMenuOpen(false);
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-left text-xs font-semibold text-[var(--text)]"
              >
                {homeOverride ? 'Switch to Gym Plan' : 'Switch to Home Mode'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onResetToSciencePlan();
                setSyncedToast(true);
                setTimeout(() => setSyncedToast(false), 2000);
                setPlanMenuOpen(false);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center gap-2.5 text-left text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{syncedToast ? 'Plan Synced' : 'Reset to Default Plan'}</span>
            </button>
          </div>
        </div>
      )}

      <ExerciseVisualModal exercise={visualEx} onClose={() => setVisualEx(null)} />
    </div>
  );
};
