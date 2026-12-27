import { describe, it, expect } from 'vitest';
import {
  calculateNutritionTargets,
  calculateReadiness,
  computeWeightSeries,
  detectScheduleConflicts,
  elapsedSeconds,
  generateDynamicScheduleForWakeTime,
  getProgressionSuggestion,
  getWakeSyncedSchedule,
  pickUpNextTask,
  toLogicalMinutes
} from './calculations';
import { getToday, getTodayIndex } from './date';
import { generateWorkoutPlanForProfile } from './planGenerator';
import { DEFAULT_PROFILE } from '../data/defaultData';
import { EXERCISES } from '../data/exercises';
import { WorkoutSession } from '../types';

describe('openPT Core Calculations', () => {
  it('calculates Mifflin-St Jeor BMR and sustainable fat-loss macros for baseline profile', () => {
    const res = calculateNutritionTargets(DEFAULT_PROFILE);
    // 10*110 + 6.25*183 - 5*23 + 5 = 1100 + 1143.75 - 115 + 5 = 2133.75 -> 2134
    expect(res.bmr).toBe(2134);
    expect(res.calorieTarget).toBeGreaterThanOrEqual(2200);
    expect(res.calorieTarget).toBeLessThanOrEqual(2700);
    expect(res.proteinGrams).toBe(136);
  });

  it('scales nutrition targets proportionally across 5 diverse profiles and guards under-18/underweight', () => {
    const cases = [
      {
        label: '30yo woman 50kg fat loss',
        profile: { ...DEFAULT_PROFILE, sex: 'female' as const, age: 30, heightCm: 158, weightKg: 50, targetWeightKg: 50, goal: 'fat_loss_recomp' as const },
        minKcal: 1400,
        maxKcal: 1500,
        expectedProtein: 80
      },
      {
        label: '25yo man 72kg muscle gain',
        profile: { ...DEFAULT_PROFILE, sex: 'male' as const, age: 25, heightCm: 175, weightKg: 72, targetWeightKg: 76, goal: 'muscle_gain' as const },
        minKcal: 2550,
        maxKcal: 2800,
        expectedProtein: 115
      },
      {
        label: '28yo woman 62kg maintenance',
        profile: { ...DEFAULT_PROFILE, sex: 'female' as const, age: 28, heightCm: 165, weightKg: 62, targetWeightKg: 62, goal: 'maintenance' as const },
        minKcal: 1900,
        maxKcal: 2050,
        expectedProtein: 99
      },
      {
        label: '16yo teen fat_loss goal disabled to maintenance',
        profile: { ...DEFAULT_PROFILE, age: 16, heightCm: 170, weightKg: 65, targetWeightKg: 60, goal: 'fat_loss_recomp' as const },
        minKcal: 2300,
        maxKcal: 2500,
        expectedProtein: 96
      },
      {
        label: 'underweight adult BMI < 18.5 deficit disabled',
        profile: { ...DEFAULT_PROFILE, sex: 'female' as const, age: 24, heightCm: 170, weightKg: 48, targetWeightKg: 52, goal: 'fat_loss_recomp' as const },
        minKcal: 1750,
        maxKcal: 1900,
        expectedProtein: 77
      }
    ];

    for (const c of cases) {
      const res = calculateNutritionTargets(c.profile);
      expect(res.calorieTarget, c.label).toBeGreaterThanOrEqual(c.minKcal);
      expect(res.calorieTarget, c.label).toBeLessThanOrEqual(c.maxKcal);
      expect(res.proteinGrams, c.label).toBe(c.expectedProtein);
    }
  });

  it('keeps 2 AM on the previous logical day and calculates timestamp-accurate elapsedSeconds', () => {
    const t = new Date(2026, 11, 28, 2, 0);
    expect(getToday(t)).toBe('2026-12-27');
    expect(getTodayIndex(t)).toBe(6);

    const start = Date.parse('2026-12-27T10:00:00.000Z');
    const session: WorkoutSession = {
      id: 's1',
      date: '2026-12-27',
      dayName: 'Sunday',
      title: 'Test',
      startedAt: new Date(start).toISOString(),
      completedAt: null,
      pausedAt: new Date(start + 120_000).toISOString(),
      pausedMs: 30_000,
      status: 'paused',
      durationSeconds: 0,
      exercises: [],
      totalVolumeKg: 0,
      prsAchieved: [],
      readinessAtStart: 80
    };
    expect(elapsedSeconds(session, start + 300_000)).toBe(90);
  });

  it('computes 7-day moving average weight accurately', () => {
    const series = computeWeightSeries({
      '2026-12-01': { date: '2026-12-01', weightKg: 110.0, steps: 8000 },
      '2026-12-02': { date: '2026-12-02', weightKg: 109.6, steps: 8500 },
      '2026-12-03': { date: '2026-12-03', weightKg: 109.2, steps: 9000 }
    });
    expect(series).toHaveLength(3);
    expect(series[2].avg7).toBe(109.6);
  });

  it('flags low recovery when split sleep is insufficient or joint pain is high', () => {
    const low = calculateReadiness({
      date: '2026-12-08',
      bedtime: '23:30',
      wakeTime: '03:00',
      nightSleepHours: 3.5,
      morningSecondSleepHours: 1.0,
      napHours: 0,
      sleepQuality: 2,
      energyOnWaking: 2,
      muscleSoreness: 4,
      caffeineCutoffMet: false,
      notes: ''
    });
    expect(low.totalSleepHours).toBe(4.5);
    expect(low.label).toBe('Low Recovery');
  });

  it('suggests weight increase only when top of rep range is met with good readiness', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 'w1',
        date: '2026-12-05',
        dayName: 'Tuesday',
        title: 'Lower',
        startedAt: '2026-12-05T16:00:00Z',
        completedAt: '2026-12-05T17:00:00Z',
        status: 'completed',
        durationSeconds: 3600,
        totalVolumeKg: 2880,
        prsAchieved: [],
        readinessAtStart: 80,
        exercises: [
          {
            exerciseId: 'leg-press',
            exerciseName: 'Leg Press',
            primaryMuscle: 'Quadriceps',
            notes: '',
            sets: [
              { id: '1', type: 'working', weightKg: 80, reps: 12, rir: 2, completed: true },
              { id: '2', type: 'working', weightKg: 80, reps: 12, rir: 2, completed: true },
              { id: '3', type: 'working', weightKg: 80, reps: 12, rir: 1, completed: true }
            ]
          }
        ]
      }
    ];

    const inc = getProgressionSuggestion('leg-press', [10, 12], sessions, 82);
    expect(inc?.action).toBe('increase_weight');
    expect(inc?.suggestedWeightKg).toBe(85);

    const deload = getProgressionSuggestion('leg-press', [10, 12], sessions, 45);
    expect(deload?.action).toBe('deload');
  });

  it('detects overlapping schedule blocks', () => {
    const conflicts = detectScheduleConflicts([
      { id: '1', title: 'Study', category: 'study', startTime: '15:00', endTime: '16:30', completed: false },
      { id: '2', title: 'Gym', category: 'gym', startTime: '16:00', endTime: '17:30', completed: false }
    ]);
    expect(conflicts).toHaveLength(1);
  });

  it('adapts full daily schedule dynamically for 03:00 vs 10:00 wake clock-in', () => {
    const early = generateDynamicScheduleForWakeTime('03:00', DEFAULT_PROFILE);
    expect(early.mealTimes.Breakfast).toBe('08:30');
    expect(early.gymStart).toBe('16:00');

    const late = generateDynamicScheduleForWakeTime('10:00', DEFAULT_PROFILE);
    expect(late.mealTimes.Breakfast).toBe('10:30');
    expect(late.gymStart).toBe('16:00');
    expect(late.mealTimes.Dinner).toBe('20:00');
  });

  it('calculates lower BMR for female profile and generates Gym, Home, and Mix plans', () => {
    const femaleTargets = calculateNutritionTargets({
      ...DEFAULT_PROFILE,
      sex: 'female',
      weightKg: 65,
      targetWeightKg: 58,
      heightCm: 165
    });
    expect(femaleTargets.bmr).toBeLessThan(1500);
    expect(femaleTargets.calorieTarget).toBeGreaterThanOrEqual(femaleTargets.bmr);
    expect(femaleTargets.calorieTarget).toBeLessThan(1800);

    const validIds = new Set(EXERCISES.map((e) => e.id));

    const homeBw = generateWorkoutPlanForProfile({
      ...DEFAULT_PROFILE,
      trainingMode: 'home',
      homeEquipment: ['bodyweight']
    });
    expect(homeBw).toHaveLength(7);
    expect(homeBw[0].title).toContain('Bodyweight');
    const bwIds = homeBw.flatMap((d) => d.blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId)));
    expect(bwIds).toContain('home-pike-pushup');
    expect(bwIds).toContain('home-reverse-lunge');
    expect(bwIds).toContain('home-superman-ytw');
    bwIds.forEach((id) => expect(validIds.has(id)).toBe(true));

    const homeFull = generateWorkoutPlanForProfile({
      ...DEFAULT_PROFILE,
      trainingMode: 'home',
      homeEquipment: ['bodyweight', 'chair_bench', 'bands', 'pullup_bar']
    });
    const fullIds = homeFull.flatMap((d) => d.blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId)));
    expect(fullIds).toContain('home-doorway-pullup');
    expect(fullIds).toContain('home-band-chest-press');
    expect(fullIds).toContain('home-decline-pushup');
    expect(fullIds).toContain('home-bulgarian-split-squat');
    fullIds.forEach((id) => expect(validIds.has(id)).toBe(true));

    const homeDb = generateWorkoutPlanForProfile({
      ...DEFAULT_PROFILE,
      trainingMode: 'home',
      homeEquipment: ['bodyweight', 'dumbbells']
    });
    expect(homeDb[0].title).toContain('Dumbbells');

    const mixPlan = generateWorkoutPlanForProfile({
      ...DEFAULT_PROFILE,
      trainingMode: 'mix'
    });
    expect(mixPlan[0].title).toContain('Gym Day 1');
    expect(mixPlan[4].title).toContain('Home Day 5');

    // Every Mon-Sat training day across Gym, Home, and Mix lasts 60-90 min and has Phase 1, Phase 2, and Phase 3
    [DEFAULT_PROFILE, { ...DEFAULT_PROFILE, trainingMode: 'home' as const }, { ...DEFAULT_PROFILE, trainingMode: 'mix' as const }].forEach(
      (prof) => {
        const plan = generateWorkoutPlanForProfile(prof);
        plan.slice(0, 6).forEach((day) => {
          expect(day.estimatedDurationMin).toBeGreaterThanOrEqual(60);
          expect(day.estimatedDurationMin).toBeLessThanOrEqual(90);
          expect(day.blocks).toHaveLength(3);
          expect(day.blocks[0].title).toContain('Phase 1:');
          expect(day.blocks[1].title).toContain('Phase 2:');
          expect(day.blocks[2].title).toContain('Phase 3:');
        });
      }
    );
  });

  it('syncs dashboard tasks with dynamic schedule and handles recovery days & logical midnight ordering', () => {
    expect(toLogicalMinutes('00:30')).toBeGreaterThan(toLogicalMinutes('22:00'));

    const trainingTasks = getWakeSyncedSchedule('07:00', 0, 'Push Day', {
      profile: DEFAULT_PROFILE,
      isRecoveryDay: false
    });
    const dyn = generateDynamicScheduleForWakeTime('07:00', DEFAULT_PROFILE);
    expect(trainingTasks.find((t) => t.id === 'ws-workout')?.time).toBe(dyn.gymStart);
    expect(trainingTasks.find((t) => t.id === 'ws-preworkout')?.time).toBe(dyn.mealTimes['Pre-Workout']);
    expect(trainingTasks.some((t) => t.id === 'ws-postworkout')).toBe(true);

    const recoveryTasks = getWakeSyncedSchedule('07:00', 0, 'Active Recovery', {
      profile: DEFAULT_PROFILE,
      isRecoveryDay: true
    });
    expect(recoveryTasks.some((t) => t.id === 'ws-preworkout')).toBe(false);
    expect(recoveryTasks.some((t) => t.id === 'ws-postworkout')).toBe(false);
    expect(recoveryTasks.find((t) => t.id === 'ws-workout')?.kind).toBe('recovery');

    // At 22:50 (past 22:00 bedtime), Next Up should pick bedtime instead of jumping back to 07:00 wake-up
    const latePick = pickUpNextTask(recoveryTasks, {}, toLogicalMinutes('22:50'), false);
    expect(latePick?.id).toBe('ws-bedtime');
  });
});
