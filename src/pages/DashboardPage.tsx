import React, { useEffect, useMemo, useState } from 'react';
import { AppState, PageId } from '../types';
import { PlannedMeal, WEEKLY_DIET_PLAN } from '../data/weeklyDietPlan';
import { INDIAN_VEG_FOODS } from '../data/foods';
import {
  calculateNutritionTargets,
  getWakeSyncedSchedule,
  MealTaskSummary,
  pickUpNextTask,
  sumNutritionDay,
  toLogicalMinutes,
  WakeSyncedTask
} from '../utils/calculations';
import {
  getScheduleOffsetForDate,
  getTaskOverridesForDate,
  setScheduleOffsetForDate,
  setTaskOverridesForDate
} from '../utils/storage';
import { getToday, getTodayIndex } from '../utils/date';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { HeroActionCard } from '../components/dashboard/HeroActionCard';
import { MacroGlanceCard } from '../components/dashboard/MacroGlanceCard';
import { TodayTodoList } from '../components/dashboard/TodayTodoList';

interface Props {
  state: AppState;
  onNavigate: (page: PageId) => void;
  onStartWorkout: (dayIndex: number) => void;
  onQuickLogWeight: (weightKg: number) => void;
  onQuickAddSteps: (delta: number) => void;
  onQuickAddWater: (deltaLiters: number) => void;
  onApplyPlannedMeal: (date: string, meal: PlannedMeal) => void;
  onClockInWake: (wakeHHMM: string) => void;
  onToggleBlock: (blockId: string) => void;
}

export const DashboardPage: React.FC<Props> = ({
  state,
  onNavigate,
  onStartWorkout,
  onQuickAddWater,
  onApplyPlannedMeal,
  onClockInWake
}) => {
  const today = getToday();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const hour = now.getHours();
  const greeting =
    hour < 5 ? 'Early Hours' : hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const dayOfWeek = getTodayIndex(now);
  const todayPlan = state.workoutPlan[dayOfWeek] ?? state.workoutPlan[0];
  const todayDiet = WEEKLY_DIET_PLAN[dayOfWeek] ?? WEEKLY_DIET_PLAN[0];
  const todayWorkoutDone = state.workoutSessions.some(
    (s) => s.date === today && s.status === 'completed'
  );

  const targets = calculateNutritionTargets(state.profile);
  const todayNutrition = sumNutritionDay(state.nutritionLogs[today]);
  const todayWater = state.nutritionLogs[today]?.waterLiters ?? 0;

  const clockedWake = state.wakeClockInByDate?.[today];
  const activeWake = clockedWake ?? state.profile.wakeTime ?? '07:15';
  const [offsetMinutes, setOffsetMinutes] = useState<number>(() => getScheduleOffsetForDate(today));
  const [manualOverrides, setManualOverrides] = useState<Record<string, boolean>>(() =>
    getTaskOverridesForDate(today)
  );

  const mealSummaries = useMemo(() => {
    const allFoods = [...INDIAN_VEG_FOODS, ...state.customFoods];
    const map: Partial<Record<'Breakfast' | 'Lunch' | 'Pre-Workout' | 'Post-Workout' | 'Dinner', MealTaskSummary>> = {};
    todayDiet.meals.forEach((m) => {
      if (m.slot === 'Snacks') return;
      const totals = m.items.reduce(
        (acc, item) => {
          const f = allFoods.find((x) => x.id === item.foodId);
          if (!f) return acc;
          const r = item.grams / f.servingSize;
          return {
            kcal: Math.round(acc.kcal + f.kcal * r),
            protein: acc.protein + f.protein * r
          };
        },
        { kcal: 0, protein: 0 }
      );
      map[m.slot] = { title: m.title, protein: totals.protein, kcal: totals.kcal };
    });
    return map;
  }, [todayDiet, state.customFoods]);

  const tasks = useMemo(
    () =>
      getWakeSyncedSchedule(activeWake, offsetMinutes, todayPlan.title, {
        profile: state.profile,
        isRecoveryDay: todayPlan.isRecoveryDay,
        mealSummaries
      }),
    [activeWake, offsetMinutes, todayPlan.title, todayPlan.isRecoveryDay, state.profile, mealSummaries]
  );

  const completedIds = useMemo(() => {
    const auto: Record<string, boolean> = {};
    if (clockedWake || state.bodyMetrics[today]?.weightKg) auto['ws-wake'] = true;
    if (todayWater >= 0.5) auto['ws-hydration'] = true;
    if ((state.nutritionLogs[today]?.meals.Breakfast?.length ?? 0) > 0) auto['ws-breakfast'] = true;
    if ((state.nutritionLogs[today]?.meals.Lunch?.length ?? 0) > 0) auto['ws-lunch'] = true;
    if ((state.nutritionLogs[today]?.meals['Pre-Workout']?.length ?? 0) > 0) auto['ws-preworkout'] = true;
    if (todayWorkoutDone) auto['ws-workout'] = true;
    if ((state.nutritionLogs[today]?.meals['Post-Workout']?.length ?? 0) > 0) auto['ws-postworkout'] = true;
    if ((state.nutritionLogs[today]?.meals.Dinner?.length ?? 0) > 0) auto['ws-dinner'] = true;

    const merged: Record<string, boolean> = { ...auto };
    Object.entries(manualOverrides).forEach(([k, v]) => {
      merged[k] = v;
    });
    return merged;
  }, [manualOverrides, clockedWake, state.bodyMetrics, state.nutritionLogs, today, todayWater, todayWorkoutDone]);

  const nowLogical = toLogicalMinutes(
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  );
  const upNextTask = pickUpNextTask(tasks, completedIds, nowLogical, !!state.activeSession);

  const setTaskDone = (taskId: string, done: boolean) => {
    setManualOverrides((prev) => {
      const next = { ...prev, [taskId]: done };
      setTaskOverridesForDate(today, next);
      return next;
    });
  };

  const handleToggleTask = (taskId: string) => {
    const nextDone = !completedIds[taskId];
    setTaskDone(taskId, nextDone);
    if (taskId === 'ws-wake' && nextDone && !clockedWake) {
      onClockInWake(activeWake);
    }
  };

  const handleSnooze = () => {
    const next = offsetMinutes + 30;
    setOffsetMinutes(next);
    setScheduleOffsetForDate(today, next);
  };

  const handleQuickLog = (task: WakeSyncedTask) => {
    if (task.kind === 'wake') {
      if (!clockedWake) onClockInWake(activeWake);
      setTaskDone(task.id, true);
      return;
    }
    if (task.kind === 'meal' && task.mealSlot) {
      const match = todayDiet.meals.find((m) => m.slot === task.mealSlot);
      if (match) {
        onApplyPlannedMeal(today, match);
      }
      setTaskDone(task.id, true);
      return;
    }
    if (task.kind === 'workout') {
      if (state.activeSession) {
        onNavigate('active-workout');
      } else {
        onStartWorkout(dayOfWeek);
      }
      return;
    }
    if (task.kind === 'hydration') {
      onQuickAddWater(0.5);
      setTaskDone(task.id, true);
      return;
    }
    setTaskDone(task.id, true);
  };

  const handleOpenTask = (task: WakeSyncedTask) => {
    if (task.kind === 'meal') {
      onNavigate('diet-planner');
    } else if (task.kind === 'workout') {
      if (state.activeSession) {
        onNavigate('active-workout');
      } else {
        onStartWorkout(dayOfWeek);
      }
    } else if (task.kind === 'recovery') {
      onNavigate('analytics');
    } else if (task.kind === 'hydration') {
      onQuickAddWater(0.5);
      setTaskDone(task.id, true);
    } else if (task.kind === 'bedtime') {
      onNavigate('sleep-recovery');
    } else {
      handleToggleTask(task.id);
    }
  };

  const streakDays = Math.max(1, Object.keys(state.wakeClockInByDate ?? {}).length);

  return (
    <div className="space-y-4 sm:space-y-6">
      <DashboardHeader
        name={state.profile.name}
        greeting={greeting}
        dateLabel={now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
        streakDays={streakDays}
        wakeTime={activeWake}
        onClockInWake={onClockInWake}
        onOpenSleep={() => onNavigate('sleep-recovery')}
        onOpenProfile={() => onNavigate('profile-settings')}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-5 space-y-4 sm:space-y-5">
          <HeroActionCard
            task={upNextTask}
            onQuickLog={handleQuickLog}
            onSnooze={handleSnooze}
          />
          <MacroGlanceCard
            proteinLogged={todayNutrition.protein}
            proteinTarget={targets.proteinGrams}
            kcalLogged={todayNutrition.kcal}
            kcalTarget={targets.calorieTarget}
            waterLiters={todayWater}
            waterTarget={targets.waterLiters}
            onAddWater={onQuickAddWater}
            onOpenAnalytics={() => onNavigate('analytics')}
          />
        </div>

        <div className="lg:col-span-7">
          <TodayTodoList
            tasks={tasks}
            completedIds={completedIds}
            currentTaskId={upNextTask?.id}
            nowLogical={nowLogical}
            onToggleTask={handleToggleTask}
            onQuickAction={handleQuickLog}
            onOpenTask={handleOpenTask}
          />
        </div>
      </div>
    </div>
  );
};
