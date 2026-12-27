import {
  UserProfile,
  BodyMetricLog,
  SleepRecoveryLog,
  WorkoutSession,
  DailyNutritionLog,
  RoutineBlock,
  LoggedExercise
} from '../types';

export interface NutritionTargets {
  bmr: number;
  estimatedTdee: number;
  calorieTarget: number;
  proteinGrams: number;
  fatGrams: number;
  carbGrams: number;
  fibreGrams: number;
  waterLiters: number;
  deficitKcal: number;
  formulaNote: string;
}

/**
 * Mifflin-St Jeor (1990) BMR + TDEE & proportional macro targets.
 * Scales protein and calories proportionally for any body size, with safety guards
 * for under-18 or underweight (BMI < 18.5) users.
 */
export function calculateNutritionTargets(profile: UserProfile): NutritionTargets {
  const age = Math.max(10, Math.min(100, profile.age || 25));
  const heightCm = Math.max(100, Math.min(240, profile.heightCm || 170));
  const weightKg = Math.max(30, Math.min(250, profile.weightKg || 70));
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);

  const sexOffset = profile.sex === 'male' ? 5 : -161;
  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset);

  const stepFactor = profile.dailyStepTarget >= 9500 ? 1.5 : profile.dailyStepTarget >= 7500 ? 1.45 : 1.38;
  const estimatedTdee = Math.round(bmr * stepFactor);

  const isUnder18OrUnderweight = age < 18 || bmi < 18.5;
  const factor = isUnder18OrUnderweight
    ? profile.goal === 'muscle_gain'
      ? 1.08
      : 1
    : profile.goal === 'fat_loss_recomp'
    ? 0.85
    : profile.goal === 'muscle_gain'
    ? 1.08
    : 1;

  const computedCalories = Math.max(bmr, Math.round(estimatedTdee * factor));
  const calorieTarget = profile.calorieOverride ?? computedCalories;

  const refWeight = Math.min(weightKg, profile.targetWeightKg > 0 ? profile.targetWeightKg : weightKg);
  const computedProtein = Math.round(refWeight * 1.6);
  const proteinGrams = profile.proteinOverride ?? computedProtein;

  // Fat: ~25% of calories (min 35g for hormonal health)
  const fatGrams = Math.max(35, Math.round((calorieTarget * 0.25) / 9));
  const remainingKcal = Math.max(120, calorieTarget - proteinGrams * 4 - fatGrams * 9);
  const carbGrams = Math.round(remainingKcal / 4);
  const fibreGrams = Math.round((calorieTarget / 1000) * 14);
  const waterLiters = Number(Math.max(2.0, Math.min(4.5, weightKg * 0.035)).toFixed(1));

  const formulaNote = isUnder18OrUnderweight
    ? 'Under-18 or underweight profile: deficit disabled. Consult a healthcare professional for personalized guidance.'
    : 'Mifflin-St Jeor (1990) ±10–15% individual variance. Calibrate using 14–21 day weight trends.';

  return {
    bmr,
    estimatedTdee,
    calorieTarget,
    proteinGrams,
    fatGrams,
    carbGrams,
    fibreGrams,
    waterLiters,
    deficitKcal: estimatedTdee - calorieTarget,
    formulaNote
  };
}

/**
 * Timestamp-accurate workout duration in seconds, excluding paused intervals.
 */
export function elapsedSeconds(s: WorkoutSession, now = Date.now()): number {
  const end = s.pausedAt ? Date.parse(s.pausedAt) : now;
  return Math.max(0, Math.floor((end - Date.parse(s.startedAt) - (s.pausedMs ?? 0)) / 1000));
}

/**
 * Computes 7-day moving average weights sorted chronologically.
 */
export function computeWeightSeries(metrics: Record<string, BodyMetricLog>) {
  const sorted = Object.values(metrics)
    .filter((m) => m.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  return sorted.map((entry, idx) => {
    const windowStart = Math.max(0, idx - 6);
    const slice = sorted.slice(windowStart, idx + 1);
    const avg7 = slice.reduce((acc, item) => acc + item.weightKg, 0) / slice.length;
    return {
      ...entry,
      avg7: Number(avg7.toFixed(2))
    };
  });
}

export interface ReadinessAssessment {
  score: number;
  label: 'Optimal' | 'Moderate' | 'Low Recovery';
  totalSleepHours: number;
  sleepDebtHours: number;
  recommendation: string;
  disclaimer: string;
}

/**
 * Calculates estimated readiness score from logged sleep, soreness, and joint discomfort.
 * Explicitly labeled as an estimate, not a medical/HRV measurement.
 */
export function calculateReadiness(sleep?: SleepRecoveryLog): ReadinessAssessment {
  if (!sleep) {
    return {
      score: 75,
      label: 'Moderate',
      totalSleepHours: 6.5,
      sleepDebtHours: 1.0,
      recommendation: 'Log last night’s sleep & joint check-in for a tailored training readiness guide.',
      disclaimer: 'Estimate based on self-reported sleep & soreness; does not measure HRV or CNS physiology.'
    };
  }

  const totalSleepHours = Number(
    (sleep.nightSleepHours + sleep.morningSecondSleepHours + sleep.napHours).toFixed(2)
  );
  const sleepDebtHours = Number(Math.max(0, 7.5 - totalSleepHours).toFixed(2));

  // Sleep component (0-55)
  const sleepRatio = Math.min(1, totalSleepHours / 7.5);
  const sleepPts = sleepRatio * 45 + (sleep.sleepQuality / 5) * 10;

  // Energy & Soreness component (0-45)
  const energyPts = (sleep.energyOnWaking / 5) * 22.5;
  const sorenessPts = ((6 - sleep.muscleSoreness) / 5) * 22.5;

  const score = Math.round(Math.min(100, Math.max(15, sleepPts + energyPts + sorenessPts)));

  let label: ReadinessAssessment['label'] = 'Optimal';
  let recommendation = 'Readiness is solid. Proceed with today’s planned sets and aim for controlled progression.';

  if (score < 55 || totalSleepHours < 5.5) {
    label = 'Low Recovery';
    recommendation = `Total sleep (${totalSleepHours}h) is low. Reduce working sets by 30%, cap RIR at 3, or switch to Zone 2 walk + mobility.`;
  } else if (score < 75) {
    label = 'Moderate';
    recommendation = 'Moderate readiness. Complete planned volume at 2–3 RIR without forcing heavy PRs today.';
  }

  return {
    score,
    label,
    totalSleepHours,
    sleepDebtHours,
    recommendation,
    disclaimer: 'Estimate derived from logged sleep, energy, and soreness; not a medical or HRV measurement.'
  };
}

export interface ProgressionSuggestion {
  action: 'increase_weight' | 'add_reps' | 'hold' | 'deload';
  suggestedWeightKg: number;
  message: string;
}

/**
 * Double-progression engine:
 * Checks last completed session for the same exercise and readiness.
 */
export function getProgressionSuggestion(
  exerciseId: string,
  repRange: [number, number],
  sessions: WorkoutSession[],
  readinessScore: number
): ProgressionSuggestion | null {
  const completed = sessions
    .filter((s) => s.status === 'completed')
    .sort((a, b) => b.date.localeCompare(a.date));

  let prevEx: LoggedExercise | undefined;
  for (const s of completed) {
    const found = s.exercises.find((e) => e.exerciseId === exerciseId);
    if (found && found.sets.some((st) => st.completed && st.type === 'working')) {
      prevEx = found;
      break;
    }
  }

  if (!prevEx) return null;

  const workingSets = prevEx.sets.filter((s) => s.completed && s.type === 'working');
  if (workingSets.length === 0) return null;

  const avgWeight = workingSets[0].weightKg;
  const minReps = Math.min(...workingSets.map((s) => s.reps));
  const avgRir = workingSets.reduce((a, b) => a + b.rir, 0) / workingSets.length;

  if (readinessScore < 55) {
    return {
      action: 'deload',
      suggestedWeightKg: Math.max(0, Number((avgWeight * 0.9).toFixed(1))),
      message: `Hold or reduce load ~10% (${Math.max(0, Number((avgWeight * 0.9).toFixed(1)))} kg) due to low readiness.`
    };
  }

  if (minReps >= repRange[1] && avgRir >= 1) {
    const step = avgWeight >= 50 ? 5 : 2.5;
    const nextWeight = Number((avgWeight + step).toFixed(1));
    return {
      action: 'increase_weight',
      suggestedWeightKg: nextWeight,
      message: `All sets hit ${repRange[1]}+ reps at ${avgRir.toFixed(1)} RIR. Try +${step} kg (${nextWeight} kg).`
    };
  }

  if (minReps < repRange[1]) {
    return {
      action: 'add_reps',
      suggestedWeightKg: avgWeight,
      message: `Keep ${avgWeight} kg and aim to add +1 rep per set toward ${repRange[1]} reps.`
    };
  }

  return {
    action: 'hold',
    suggestedWeightKg: avgWeight,
    message: `Stay at ${avgWeight} kg and refine 2-second eccentric control at 1–2 RIR.`
  };
}

export function sumNutritionDay(log?: DailyNutritionLog) {
  if (!log) {
    return { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, costINR: 0 };
  }
  const allEntries = Object.values(log.meals).flat();
  return allEntries.reduce(
    (acc, item) => ({
      kcal: Math.round(acc.kcal + item.kcal),
      protein: Number((acc.protein + item.protein).toFixed(1)),
      carbs: Number((acc.carbs + item.carbs).toFixed(1)),
      fat: Number((acc.fat + item.fat).toFixed(1)),
      fibre: Number((acc.fibre + item.fibre).toFixed(1)),
      costINR: Math.round(acc.costINR + item.costINR)
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, costINR: 0 }
  );
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Epley (1985) estimated 1-Rep Max formula: weight * (1 + reps / 30).
 */
export function estimate1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg);
  return Math.round(weightKg * (1 + reps / 30));
}

function minutesToHHMM(totalMin: number): string {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface DynamicDayPlan {
  wakeTime: string;
  mealTimes: Record<'Breakfast' | 'Lunch' | 'Pre-Workout' | 'Post-Workout' | 'Dinner' | 'Snacks', string>;
  gymStart: string;
  gymEnd: string;
  bedtime: string;
  caffeineCutoff: string;
  blocks: RoutineBlock[];
}

/**
 * Dynamically adapts the entire day's meals, gym window, caffeine cutoff, and bedtime
 * based on today's actual Wake Clock-In time (e.g. 03:00 AM vs 10:00 AM).
 */
export function generateDynamicScheduleForWakeTime(
  wakeHHMM: string,
  profile: UserProfile
): DynamicDayPlan {
  const wakeMin = timeToMinutes(wakeHHMM);
  const isEarlySpiritual = wakeMin < 330; // Before 5:30 AM (e.g. 3:00 AM routine)

  if (isEarlySpiritual) {
    const breakfastMin = wakeMin + 330; // ~08:30 AM if 03:00 wake
    const lunchMin = breakfastMin + 240; // ~12:30 PM
    const gymMin = Math.max(lunchMin + 180, timeToMinutes(profile.gymTime)); // ~16:00
    const preMin = gymMin - 45;
    const postMin = gymMin + 95;
    const dinnerMin = Math.max(postMin + 120, timeToMinutes(profile.fixedCommitmentEnd));
    const bedMin = Math.min(timeToMinutes(profile.bedtimeTarget), wakeMin + 1140); // ~22:00
    const cafCutoff = bedMin - 540; // 9h before bed

    const blocks: RoutineBlock[] = [
      { id: 'dyn-1', title: 'Wake, Hydrate (500 ml) & Prayer / Spiritual Routine', category: 'prayer', startTime: wakeHHMM, endTime: minutesToHHMM(wakeMin + 180), completed: true },
      { id: 'dyn-2', title: 'Second Sleep Block (90m full cycle)', category: 'sleep', startTime: minutesToHHMM(wakeMin + 180), endTime: minutesToHHMM(wakeMin + 270), completed: false },
      { id: 'dyn-3', title: 'Breakfast (High-Protein)', category: 'meal', startTime: minutesToHHMM(breakfastMin), endTime: minutesToHHMM(breakfastMin + 45), completed: false },
      { id: 'dyn-4', title: 'Lunch + 15-Min Walk', category: 'meal', startTime: minutesToHHMM(lunchMin), endTime: minutesToHHMM(lunchMin + 45), completed: false },
      { id: 'dyn-5', title: 'Pre-Workout Fuel (Caffeine-Free)', category: 'meal', startTime: minutesToHHMM(preMin), endTime: minutesToHHMM(gymMin), completed: false },
      { id: 'dyn-6', title: 'openPT Gym Session (Strength + HIIT)', category: 'gym', startTime: minutesToHHMM(gymMin), endTime: minutesToHHMM(gymMin + 75), completed: false },
      { id: 'dyn-7', title: 'Post-Workout Protein', category: 'meal', startTime: minutesToHHMM(postMin), endTime: minutesToHHMM(postMin + 30), completed: false },
      { id: 'dyn-8', title: 'Fixed Evening Commitment', category: 'commitment', startTime: profile.fixedCommitmentStart, endTime: profile.fixedCommitmentEnd, completed: false },
      { id: 'dyn-9', title: 'Dinner + Light Walk', category: 'meal', startTime: minutesToHHMM(dinnerMin), endTime: minutesToHHMM(dinnerMin + 30), completed: false }
    ];

    return {
      wakeTime: wakeHHMM,
      mealTimes: {
        Breakfast: minutesToHHMM(breakfastMin),
        Lunch: minutesToHHMM(lunchMin),
        'Pre-Workout': minutesToHHMM(preMin),
        'Post-Workout': minutesToHHMM(postMin),
        Dinner: minutesToHHMM(dinnerMin),
        Snacks: minutesToHHMM(preMin)
      },
      gymStart: minutesToHHMM(gymMin),
      gymEnd: minutesToHHMM(gymMin + 75),
      bedtime: minutesToHHMM(bedMin),
      caffeineCutoff: minutesToHHMM(cafCutoff),
      blocks
    };
  }

  // Late / Standard Wake-Up (e.g. 05:30 AM - 11:00 AM): shift meals & gym cleanly while respecting preferred gymTime
  const breakfastMin = wakeMin + 30;
  const lunchMin = wakeMin + 240; // +4h
  const preferredGymMin = timeToMinutes(profile.gymTime);
  const gymMin =
    preferredGymMin >= lunchMin + 120 && preferredGymMin <= wakeMin + 660
      ? preferredGymMin
      : Math.max(lunchMin + 150, wakeMin + 390);
  const preMin = gymMin - 45;
  const postMin = gymMin + 85;
  const dinnerMin = Math.max(postMin + 90, wakeMin + 600);
  const bedMin = Math.min(wakeMin + 960, Math.max(dinnerMin + 90, wakeMin + 930));
  const cafCutoff = bedMin - 540;

  const blocks: RoutineBlock[] = [
    { id: 'dyn-1', title: 'Wake Up & Hydrate (500 ml)', category: 'walk', startTime: wakeHHMM, endTime: minutesToHHMM(breakfastMin), completed: true },
    { id: 'dyn-2', title: 'Breakfast (High-Protein)', category: 'meal', startTime: minutesToHHMM(breakfastMin), endTime: minutesToHHMM(breakfastMin + 30), completed: false },
    { id: 'dyn-3', title: 'Lunch + 15-Min Walk', category: 'meal', startTime: minutesToHHMM(lunchMin), endTime: minutesToHHMM(lunchMin + 45), completed: false },
    { id: 'dyn-4', title: 'Pre-Workout Fuel', category: 'meal', startTime: minutesToHHMM(preMin), endTime: minutesToHHMM(gymMin), completed: false },
    { id: 'dyn-5', title: 'openPT Gym Session (Strength + HIIT)', category: 'gym', startTime: minutesToHHMM(gymMin), endTime: minutesToHHMM(gymMin + 75), completed: false },
    { id: 'dyn-6', title: 'Post-Workout Protein', category: 'meal', startTime: minutesToHHMM(postMin), endTime: minutesToHHMM(postMin + 30), completed: false },
    { id: 'dyn-7', title: 'Dinner + Light Walk', category: 'meal', startTime: minutesToHHMM(dinnerMin), endTime: minutesToHHMM(dinnerMin + 30), completed: false }
  ];

  return {
    wakeTime: wakeHHMM,
    mealTimes: {
      Breakfast: minutesToHHMM(breakfastMin),
      Lunch: minutesToHHMM(lunchMin),
      'Pre-Workout': minutesToHHMM(preMin),
      'Post-Workout': minutesToHHMM(postMin),
      Dinner: minutesToHHMM(dinnerMin),
      Snacks: minutesToHHMM(preMin)
    },
    gymStart: minutesToHHMM(gymMin),
    gymEnd: minutesToHHMM(gymMin + 75),
    bedtime: minutesToHHMM(bedMin),
    caffeineCutoff: minutesToHHMM(cafCutoff),
    blocks
  };
}

export function detectScheduleConflicts(blocks: RoutineBlock[]): string[] {
  const sorted = [...blocks].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const conflicts: string[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    if (timeToMinutes(curr.endTime) > timeToMinutes(next.startTime)) {
      conflicts.push(`Overlap: "${curr.title}" (${curr.endTime}) overlaps "${next.title}" (${next.startTime}).`);
    }
  }
  return conflicts;
}

/**
 * Generates an evidence-informed weekly review solely from actual logged data.
 */
export function generateWeeklyReview(
  metrics: Record<string, BodyMetricLog>,
  sessions: WorkoutSession[],
  nutritionLogs: Record<string, DailyNutritionLog>,
  sleepLogs: Record<string, SleepRecoveryLog>,
  targets: NutritionTargets
): string {
  const series = computeWeightSeries(metrics);
  const completedWorkouts = sessions.filter((s) => s.status === 'completed');
  const sleepEntries = Object.values(sleepLogs);
  const nutritionDays = Object.values(nutritionLogs);

  if (series.length < 3 && completedWorkouts.length === 0) {
    return 'Log at least 3 days of weight, meals, sleep, and workouts to unlock your data-driven weekly review.';
  }

  const parts: string[] = [];
  if (series.length >= 2) {
    const first = series[Math.max(0, series.length - 7)];
    const latest = series[series.length - 1];
    const diff = Number((latest.avg7 - first.avg7).toFixed(2));
    if (diff < -0.25) {
      parts.push(`Your 7-day average weight decreased by ${Math.abs(diff)} kg (${first.avg7} → ${latest.avg7} kg).`);
    } else if (diff > 0.25) {
      parts.push(`Your 7-day average weight increased by ${diff} kg — check sodium/water retention or calorie adherence before changing targets.`);
    } else {
      parts.push(`Your 7-day average weight is stable (${latest.avg7} kg).`);
    }
  }

  if (nutritionDays.length > 0) {
    const avgP =
      nutritionDays.reduce((acc, d) => acc + sumNutritionDay(d).protein, 0) / nutritionDays.length;
    parts.push(
      `Average logged protein is ${Math.round(avgP)} g/day vs your ${targets.proteinGrams} g target.`
    );
  }

  if (sleepEntries.length > 0) {
    const avgSleep =
      sleepEntries.reduce(
        (acc, s) => acc + s.nightSleepHours + s.morningSecondSleepHours + s.napHours,
        0
      ) / sleepEntries.length;
    parts.push(
      `Average total sleep is ${avgSleep.toFixed(1)} h/day${avgSleep < 6.5 ? ' (below 7h optimal threshold — prioritize earlier bedtime or full 90-min morning block)' : ''}.`
    );
  }

  parts.push(`Completed workouts logged: ${completedWorkouts.length}.`);
  return parts.join(' ');
}

export interface WakeSyncedTask {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  offsetMin: number;
  kind: 'wake' | 'hydration' | 'meal' | 'workout' | 'recovery' | 'bedtime';
  mealSlot?: 'Breakfast' | 'Lunch' | 'Pre-Workout' | 'Post-Workout' | 'Dinner';
  quickProtein?: number;
  quickKcal?: number;
}

/**
 * Converts HH:MM to minutes anchored on the 04:00 AM logical day,
 * so post-midnight times (e.g. 00:30) sort after 22:00.
 */
export function toLogicalMinutes(hhmm: string): number {
  const m = timeToMinutes(hhmm);
  return m < 240 ? m + 1440 : m;
}

export interface MealTaskSummary {
  title: string;
  protein: number;
  kcal: number;
}

export interface WakeSyncedScheduleOptions {
  profile?: UserProfile;
  isRecoveryDay?: boolean;
  mealSummaries?: Partial<Record<'Breakfast' | 'Lunch' | 'Pre-Workout' | 'Post-Workout' | 'Dinner', MealTaskSummary>>;
}

/**
 * Single source of truth for Dashboard tasks: derives times from
 * generateDynamicScheduleForWakeTime so Dashboard, Workout, Diet, and Sleep stay 100% synced.
 */
export function getWakeSyncedSchedule(
  wakeTimeStr: string,
  scheduleOffsetMinutes = 0,
  workoutLabel = 'Push Day (Chest/Shoulders)',
  options?: WakeSyncedScheduleOptions
): WakeSyncedTask[] {
  const wake = wakeTimeStr || '07:15';
  const baseMin = timeToMinutes(wake);
  const profile = options?.profile;
  const isRecoveryDay = options?.isRecoveryDay ?? false;
  const meals = options?.mealSummaries;

  const dyn = profile ? generateDynamicScheduleForWakeTime(wake, profile) : null;
  const shiftTime = (hhmm: string, allowShift = true) => {
    const m = timeToMinutes(hhmm) + (allowShift ? scheduleOffsetMinutes : 0);
    return minutesToHHMM(m);
  };
  const offsetFromBase = (hhmm: string) => {
    const diff = toLogicalMinutes(hhmm) - toLogicalMinutes(wake);
    return Math.max(0, diff);
  };

  const breakfastTime = shiftTime(dyn?.mealTimes.Breakfast ?? minutesToHHMM(baseMin + 60));
  const lunchTime = shiftTime(dyn?.mealTimes.Lunch ?? minutesToHHMM(baseMin + 240));
  const preTime = shiftTime(dyn?.mealTimes['Pre-Workout'] ?? minutesToHHMM(baseMin + 480));
  const gymTime = shiftTime(dyn?.gymStart ?? minutesToHHMM(baseMin + 540));
  const postTime = shiftTime(dyn?.mealTimes['Post-Workout'] ?? minutesToHHMM(baseMin + 625));
  const dinnerTime = shiftTime(dyn?.mealTimes.Dinner ?? minutesToHHMM(baseMin + 720));
  const bedtime = dyn?.bedtime ?? minutesToHHMM(baseMin + 930);

  const mealSubtitle = (slot: 'Breakfast' | 'Lunch' | 'Pre-Workout' | 'Post-Workout' | 'Dinner', fallback: string) => {
    const info = meals?.[slot];
    return info ? `${info.title} · ${Math.round(info.protein)}g P · ${info.kcal} kcal` : fallback;
  };

  const tasks: WakeSyncedTask[] = [
    {
      id: 'ws-wake',
      title: 'Wake & Morning Weigh-In',
      subtitle: 'Log fasted weight & wake time',
      time: minutesToHHMM(baseMin),
      offsetMin: 0,
      kind: 'wake'
    },
    {
      id: 'ws-hydration',
      title: 'Morning Hydration (500 ml)',
      subtitle: `Target ${profile ? Math.max(2.5, Number((profile.weightKg * 0.035).toFixed(1))) : 3.5}L today`,
      time: shiftTime(minutesToHHMM(baseMin + 15)),
      offsetMin: 15,
      kind: 'hydration'
    },
    {
      id: 'ws-breakfast',
      title: 'Meal 1 — Breakfast',
      subtitle: mealSubtitle('Breakfast', 'High-protein start'),
      time: breakfastTime,
      offsetMin: offsetFromBase(breakfastTime),
      kind: 'meal',
      mealSlot: 'Breakfast',
      quickProtein: meals?.Breakfast?.protein,
      quickKcal: meals?.Breakfast?.kcal
    },
    {
      id: 'ws-lunch',
      title: 'Meal 2 — Lunch',
      subtitle: mealSubtitle('Lunch', 'Balanced protein + fibre'),
      time: lunchTime,
      offsetMin: offsetFromBase(lunchTime),
      kind: 'meal',
      mealSlot: 'Lunch',
      quickProtein: meals?.Lunch?.protein,
      quickKcal: meals?.Lunch?.kcal
    }
  ];

  if (isRecoveryDay) {
    const stepTarget = profile?.dailyStepTarget ?? 8500;
    tasks.push({
      id: 'ws-workout',
      title: `Active Recovery (${stepTarget.toLocaleString()} steps)`,
      subtitle: workoutLabel,
      time: gymTime,
      offsetMin: offsetFromBase(gymTime),
      kind: 'recovery'
    });
  } else {
    tasks.push(
      {
        id: 'ws-preworkout',
        title: 'Pre-Workout Fuel',
        subtitle: mealSubtitle('Pre-Workout', '45 min before lifting'),
        time: preTime,
        offsetMin: offsetFromBase(preTime),
        kind: 'meal',
        mealSlot: 'Pre-Workout',
        quickProtein: meals?.['Pre-Workout']?.protein,
        quickKcal: meals?.['Pre-Workout']?.kcal
      },
      {
        id: 'ws-workout',
        title: workoutLabel,
        subtitle: 'Open live workout logger',
        time: gymTime,
        offsetMin: offsetFromBase(gymTime),
        kind: 'workout'
      },
      {
        id: 'ws-postworkout',
        title: 'Post-Workout Protein',
        subtitle: mealSubtitle('Post-Workout', 'Recovery protein + carbs'),
        time: postTime,
        offsetMin: offsetFromBase(postTime),
        kind: 'meal',
        mealSlot: 'Post-Workout',
        quickProtein: meals?.['Post-Workout']?.protein,
        quickKcal: meals?.['Post-Workout']?.kcal
      }
    );
  }

  tasks.push(
    {
      id: 'ws-dinner',
      title: 'Dinner',
      subtitle: mealSubtitle('Dinner', 'Lean protein + light walk'),
      time: dinnerTime,
      offsetMin: offsetFromBase(dinnerTime),
      kind: 'meal',
      mealSlot: 'Dinner',
      quickProtein: meals?.Dinner?.protein,
      quickKcal: meals?.Dinner?.kcal
    },
    {
      id: 'ws-bedtime',
      title: 'Wind-Down & Bedtime',
      subtitle: `Target ${bedtime} · 7.5h sleep`,
      time: bedtime,
      offsetMin: offsetFromBase(bedtime),
      kind: 'bedtime'
    }
  );

  return tasks.sort((a, b) => toLogicalMinutes(a.time) - toLogicalMinutes(b.time));
}

/**
 * Picks the single most relevant task for "Next Up":
 * 1. Active workout session if one is currently running.
 * 2. Earliest incomplete task within [-30m, +inf) of nowLogical.
 * 3. If past the day's last task (e.g. 10:50 PM after 10:00 PM bedtime),
 *    returns the latest incomplete task instead of jumping back to morning wake-up.
 */
export function pickUpNextTask(
  tasks: WakeSyncedTask[],
  completedIds: Record<string, boolean>,
  nowLogical: number,
  hasActiveSession = false
): WakeSyncedTask | undefined {
  if (hasActiveSession) {
    const active = tasks.find((t) => t.kind === 'workout');
    if (active) return active;
  }
  const pending = tasks.filter((t) => !completedIds[t.id]);
  if (pending.length === 0) return undefined;

  const upcoming = pending.find((t) => toLogicalMinutes(t.time) >= nowLogical - 30);
  return upcoming ?? pending[pending.length - 1];
}

export interface DailyInsight {
  headline: string;
  detail: string;
  tag: string;
}

/**
 * Computes a high-contrast coaching insight from today's protein pacing,
 * workout completion, and readiness.
 */
export function getDailyInsight(data: {
  proteinLogged: number;
  proteinTarget: number;
  kcalLogged: number;
  kcalTarget: number;
  workoutDone: boolean;
  readinessScore: number;
}): DailyInsight {
  const proteinGap = Math.max(0, Math.round(data.proteinTarget - data.proteinLogged));
  if (data.workoutDone && proteinGap <= 25) {
    return {
      tag: 'ON PACE',
      headline: 'Training complete & protein locked in.',
      detail: `${proteinGap}g protein remaining to hit your ${data.proteinTarget}g target.`
    };
  }
  if (!data.workoutDone && data.readinessScore >= 75) {
    return {
      tag: 'PROGRESSIVE OVERLOAD',
      headline: `Readiness ${data.readinessScore}/100 — push top sets today.`,
      detail: `Aim for +1 rep or +2.5 kg on compound lifts. ${proteinGap}g protein left.`
    };
  }
  if (proteinGap > 50) {
    return {
      tag: 'PROTEIN PACING',
      headline: `${proteinGap}g protein remaining today.`,
      detail: `Anchor your next meal around 40–50g protein to stay on your ${data.kcalTarget} kcal target.`
    };
  }
  return {
    tag: 'DAILY RHYTHM',
    headline: 'Stay steady on hydration & steps.',
    detail: `${data.kcalLogged} / ${data.kcalTarget} kcal logged so far.`
  };
}
