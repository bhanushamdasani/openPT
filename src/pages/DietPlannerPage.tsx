import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FoodItem, LoggedFoodEntry, MealSlot } from '../types';
import { INDIAN_VEG_FOODS } from '../data/foods';
import { WEEKLY_DIET_PLAN, PlannedMeal } from '../data/weeklyDietPlan';
import { calculateNutritionTargets, generateDynamicScheduleForWakeTime, sumNutritionDay } from '../utils/calculations';
import { haptic } from '../utils/haptics';
import { GroceryModal } from '../components/GroceryModal';
import { getToday, getTodayIndex } from '../utils/date';
import {
  Plus,
  Trash2,
  Droplets,
  Search,
  Clock,
  CheckCircle2,
  CalendarDays,
  ListChecks,
  Database,
  Sparkles,
  ExternalLink,
  Utensils,
  Share2,
  ShoppingCart,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface Props {
  state: AppState;
  onAddFoodToSlot: (date: string, slot: MealSlot, entry: LoggedFoodEntry) => void;
  onRemoveFoodFromSlot: (date: string, slot: MealSlot, entryId: string) => void;
  onApplyPlannedMeal: (date: string, meal: PlannedMeal) => void;
  onApplyFullDayPlan: (date: string, meals: PlannedMeal[]) => void;
  onAddWater: (date: string, deltaLiters: number) => void;
}

const SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Pre-Workout', 'Post-Workout', 'Dinner', 'Snacks'];

function openRecipeAndCalorieSearch(query: string) {
  haptic('tap');
  const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export const DietPlannerPage: React.FC<Props> = ({
  state,
  onAddFoodToSlot,
  onRemoveFoodFromSlot,
  onApplyPlannedMeal,
  onApplyFullDayPlan,
  onAddWater
}) => {
  const today = getToday();
  const todayIdx = getTodayIndex();

  const [tab, setTab] = useState<'weekly' | 'log' | 'db'>('weekly');
  const [selectedDay, setSelectedDay] = useState<number>(todayIdx);
  const [toast, setToast] = useState<string | null>(null);
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [expandedMeals, setExpandedMeals] = useState<Record<string, boolean>>({});
  const dayStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab !== 'weekly') return;
    const activeBtn = dayStripRef.current?.querySelector(`[data-day="${selectedDay}"]`);
    activeBtn?.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
  }, [selectedDay, tab]);

  const targets = calculateNutritionTargets(state.profile);
  const dynSchedule = generateDynamicScheduleForWakeTime(
    state.wakeClockInByDate?.[today] ?? state.profile.wakeTime,
    state.profile
  );
  const dayLog = state.nutritionLogs[today] ?? {
    date: today,
    meals: { Breakfast: [], Lunch: [], 'Pre-Workout': [], 'Post-Workout': [], Dinner: [], Snacks: [] },
    waterLiters: 0
  };
  const totals = sumNutritionDay(dayLog);

  const allFoods = useMemo(() => [...INDIAN_VEG_FOODS, ...state.customFoods], [state.customFoods]);
  const [activeSlot, setActiveSlot] = useState<MealSlot>('Breakfast');
  const [search, setSearch] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem>(allFoods[0]);
  const [grams, setGrams] = useState<number>(allFoods[0].servingSize);

  const filteredFoods = useMemo(() => {
    if (!search.trim()) return allFoods;
    const q = search.toLowerCase();
    return allFoods.filter((f) => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q));
  }, [allFoods, search]);

  const showToast = (msg: string) => {
    haptic('success');
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const computeMealMacros = (meal: PlannedMeal) => {
    return meal.items.reduce(
      (acc, item) => {
        const f = allFoods.find((x) => x.id === item.foodId);
        if (!f) return acc;
        const r = item.grams / f.servingSize;
        return {
          kcal: Math.round(acc.kcal + f.kcal * r),
          protein: Number((acc.protein + f.protein * r).toFixed(1)),
          carbs: Number((acc.carbs + f.carbs * r).toFixed(1)),
          fat: Number((acc.fat + f.fat * r).toFixed(1)),
          fibre: Number((acc.fibre + f.fibre * r).toFixed(1)),
          costINR: Math.round(acc.costINR + f.costINR * r)
        };
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, costINR: 0 }
    );
  };

  const activeDayPlan = WEEKLY_DIET_PLAN[selectedDay] ?? WEEKLY_DIET_PLAN[0];
  const dayPlanTotals = useMemo(() => {
    return activeDayPlan.meals.reduce(
      (acc, meal) => {
        const m = computeMealMacros(meal);
        return {
          kcal: acc.kcal + m.kcal,
          protein: Number((acc.protein + m.protein).toFixed(1)),
          carbs: Number((acc.carbs + m.carbs).toFixed(1)),
          fat: Number((acc.fat + m.fat).toFixed(1)),
          fibre: Number((acc.fibre + m.fibre).toFixed(1)),
          costINR: acc.costINR + m.costINR
        };
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, costINR: 0 }
    );
  }, [activeDayPlan, allFoods]);

  const handleAddSingleFood = () => {
    const ratio = grams / selectedFood.servingSize;
    onAddFoodToSlot(today, activeSlot, {
      id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      foodId: selectedFood.id,
      name: selectedFood.name,
      grams,
      kcal: Math.round(selectedFood.kcal * ratio),
      protein: Number((selectedFood.protein * ratio).toFixed(1)),
      carbs: Number((selectedFood.carbs * ratio).toFixed(1)),
      fat: Number((selectedFood.fat * ratio).toFixed(1)),
      fibre: Number((selectedFood.fibre * ratio).toFixed(1)),
      costINR: Math.round(selectedFood.costINR * ratio)
    });
    showToast(`Added ${selectedFood.name} to ${activeSlot}`);
  };

  const format12h = (hhmm: string) => {
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr) || 0;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${mStr ?? '00'} ${suffix}`;
  };

  const handleShareDayPlan = async () => {
    haptic('tap');
    const lines: string[] = [`*${activeDayPlan.dayName} Meal Plan* · 1 Serving`, ''];
    activeDayPlan.meals.forEach((meal) => {
      const mealTime = format12h(dynSchedule.mealTimes[meal.slot] ?? meal.time);
      const cleanSlot =
        meal.slot === 'Pre-Workout'
          ? 'Evening Snack'
          : meal.slot === 'Post-Workout'
          ? 'After Gym'
          : meal.slot;
      lines.push(`*${mealTime} — ${cleanSlot}*`);
      lines.push(meal.title);
      meal.items.forEach((item) => {
        const food = allFoods.find((f) => f.id === item.foodId);
        if (food) {
          const cleanName = food.name.replace(/\s*\([^)]*\)/g, '').trim();
          const isLiquid = /milk|buttermilk|curd|water/i.test(food.name);
          const qty =
            item.grams >= 1000
              ? `${Number((item.grams / 1000).toFixed(2))} ${isLiquid ? 'L' : 'kg'}`
              : `${item.grams}${isLiquid ? ' ml' : 'g'}`;
          const tag = food.state === 'raw_dry' ? ' (dry)' : '';
          lines.push(`• ${cleanName}: ${qty}${tag}`);
        }
      });
      if (meal.prepNote) {
        lines.push(`_Prep: ${meal.prepNote}_`);
      }
      lines.push('');
    });

    const text = lines.join('\n');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${activeDayPlan.dayName} Diet Plan`,
          text
        });
        showToast(`Shared ${activeDayPlan.dayName} diet plan!`);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        // Share unsupported; fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${activeDayPlan.dayName} diet plan! Paste directly in WhatsApp.`);
    } catch {
      window.location.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
    }
  };

  const pct = (val: number, max: number) => Math.min(100, Math.round((val / Math.max(1, max)) * 100));

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header + 3-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nutrition &amp; Diet</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Target: <strong className="text-[var(--text)]">{targets.calorieTarget} kcal</strong> ·{' '}
            <strong className="text-[var(--accent-text)]">{targets.proteinGrams}g protein</strong>
          </p>
        </div>

        <div className="inline-flex rounded-full bg-[var(--surface)] border border-[var(--border)] p-1 self-start">
          <button
            onClick={() => setTab('weekly')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${tab === 'weekly' ? 'bg-[#C6FF00] text-black' : 'text-[var(--text-muted)]'
              }`}
          >
            <CalendarDays className="w-3.5 h-3.5" /> 7-Day Menu
          </button>
          <button
            onClick={() => setTab('log')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${tab === 'log' ? 'bg-[#C6FF00] text-black' : 'text-[var(--text-muted)]'
              }`}
          >
            <ListChecks className="w-3.5 h-3.5" /> Log ({totals.kcal})
          </button>
          <button
            onClick={() => setTab('db')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${tab === 'db' ? 'bg-[#C6FF00] text-black' : 'text-[var(--text-muted)]'
              }`}
          >
            <Database className="w-3.5 h-3.5" /> Foods ({allFoods.length})
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-text)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
        </div>
      )}

      {/* TAB 1: ZERO-REPEAT 7-DAY INDIAN VEGETARIAN MENU */}
      {tab === 'weekly' && (
        <div className="space-y-4">
          <div
            ref={dayStripRef}
            className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2 pb-0.5 -mx-1 px-1 md:grid md:grid-cols-7 md:overflow-visible"
          >
            {WEEKLY_DIET_PLAN.map((d) => {
              const active = selectedDay === d.dayIndex;
              return (
                <button
                  key={d.dayIndex}
                  data-day={d.dayIndex}
                  onClick={() => setSelectedDay(d.dayIndex)}
                  className={`snap-start shrink-0 min-w-[116px] md:min-w-0 text-left rounded-xl px-3 py-2.5 border transition-colors ${active
                    ? 'bg-[var(--accent-soft)] border-[#C6FF00] text-[var(--text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-slate-500/40'
                    }`}
                >
                  <div className="text-xs font-bold flex items-center justify-between gap-1">
                    <span>{d.dayName.slice(0, 3)}</span>
                    {d.dayIndex === todayIdx && (
                      <span className="text-[9px] text-[var(--accent-text)] font-bold uppercase">Today</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {d.theme.split('·')[0].trim()}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[var(--accent-text)] uppercase tracking-wider">
                {activeDayPlan.dayName} · Unique Daily Menu
              </div>
              <h2 className="text-base font-bold mt-0.5">{activeDayPlan.theme}</h2>
              <div className="flex flex-wrap gap-2 mt-2.5 text-xs tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-elevated)] font-semibold">
                  {dayPlanTotals.kcal} kcal
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold">
                  {dayPlanTotals.protein}g Protein
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-elevated)] text-[var(--text-muted)]">
                  {dayPlanTotals.carbs}g C · {dayPlanTotals.fat}g F · {dayPlanTotals.fibre}g Fibre
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-elevated)] text-amber-600 dark:text-amber-400 font-semibold">
                  ~₹{dayPlanTotals.costINR}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  haptic('tap');
                  setGroceryOpen(true);
                }}
                className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text)] font-semibold px-3 text-xs"
                title="Generate 3-day or 7-day shopping list"
              >
                <ShoppingCart className="w-4 h-4 text-[var(--accent-text)]" /> Grocery
              </button>
              <button
                onClick={handleShareDayPlan}
                className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text)] font-semibold px-3.5 text-xs"
                title="Share meal list & quantities"
              >
                <Share2 className="w-4 h-4 text-[var(--accent-text)]" /> Share Plan
              </button>
              <button
                onClick={() => {
                  onApplyFullDayPlan(today, activeDayPlan.meals);
                  showToast(`Logged all ${activeDayPlan.dayName} meals to Today!`);
                }}
                className="h-10 inline-flex items-center gap-2 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold px-4 text-xs sm:text-sm active:scale-95 transition-all"
              >
                <Utensils className="w-4 h-4" /> Log Full Day
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {activeDayPlan.meals.map((meal) => {
              const macros = computeMealMacros(meal);
              const aiPrompt = `${meal.title} healthy Indian vegetarian recipe calories protein macros`;
              const mealKey = `${activeDayPlan.dayIndex}-${meal.slot}`;
              const isExpanded = !!expandedMeals[mealKey];

              return (
                <div key={mealKey} className="card p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMeals((prev) => ({ ...prev, [mealKey]: !prev[mealKey] }))
                      }
                      className="flex-1 min-w-0 text-left space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[var(--surface-elevated)] text-[var(--text)]">
                          <Clock className="w-3 h-3 text-[var(--accent-text)]" /> {dynSchedule.mealTimes[meal.slot] ?? meal.time}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          {meal.slot}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          {macros.kcal} kcal · <strong className="text-[var(--accent-text)]">{macros.protein}g P</strong>
                        </span>
                      </div>
                      <h3 className="font-bold text-sm sm:text-base leading-snug">{meal.title}</h3>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onApplyPlannedMeal(today, meal);
                          showToast(`Logged ${meal.slot} (${macros.protein}g P)`);
                        }}
                        className="h-9 inline-flex items-center gap-1 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black text-xs font-bold px-3"
                      >
                        <Plus className="w-3.5 h-3.5" /> Log
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedMeals((prev) => ({ ...prev, [mealKey]: !prev[mealKey] }))
                        }
                        className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
                        aria-label={isExpanded ? 'Collapse meal details' : 'Expand meal details'}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-[var(--border)] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-[var(--text-muted)]">{meal.prepNote}</p>
                        <button
                          type="button"
                          onClick={() => openRecipeAndCalorieSearch(aiPrompt)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text)] text-xs font-semibold px-2.5 py-1.5 shrink-0"
                        >
                          <Sparkles className="w-3 h-3 text-[var(--accent-text)]" /> Recipe &amp; Info <ExternalLink className="w-3 h-3 text-[var(--text-muted)]" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {meal.items.map((item, idx) => {
                          const food = allFoods.find((f) => f.id === item.foodId);
                          if (!food) return null;
                          const r = item.grams / food.servingSize;
                          return (
                            <div
                              key={`${item.foodId}-${idx}`}
                              className="card-elevated px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-medium truncate">{food.name}</div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {food.state === 'raw_dry' ? 'Weigh Raw/Dry' : 'Cooked/Ready'}
                                </div>
                              </div>
                              <div className="text-right shrink-0 font-mono tabular-nums">
                                <div className="font-semibold text-[var(--text)]">{item.grams}g/ml</div>
                                <div className="text-[11px] text-[var(--accent-text)] font-medium">{(food.protein * r).toFixed(1)}g P</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: TODAY'S LOG */}
      {tab === 'log' && (
        <div className="space-y-5">
          <div className="card p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {[
                { label: 'Calories', val: totals.kcal, max: targets.calorieTarget, unit: 'kcal', color: 'bg-amber-500' },
                { label: 'Protein', val: totals.protein, max: targets.proteinGrams, unit: 'g', color: 'bg-[#84CC16] dark:bg-[#C6FF00]' },
                { label: 'Carbs', val: totals.carbs, max: targets.carbGrams, unit: 'g', color: 'bg-blue-500' },
                { label: 'Fat', val: totals.fat, max: targets.fatGrams, unit: 'g', color: 'bg-violet-500' },
                { label: 'Fibre', val: totals.fibre, max: targets.fibreGrams, unit: 'g', color: 'bg-teal-500' }
              ].map((m) => (
                <div key={m.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-muted)] font-medium">{m.label}</span>
                    <span className="font-semibold tabular-nums">{m.val}/{m.max}{m.unit}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div className={`h-full ${m.color} transition-all`} style={{ width: `${pct(m.val, m.max)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)] text-xs">
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-400" />
                <span>Water: <strong className="tabular-nums">{dayLog.waterLiters.toFixed(2)} L</strong> / {targets.waterLiters} L</span>
                <button type="button" onClick={() => onAddWater(today, 0.25)} className="h-8 px-3 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-semibold">
                  +250ml
                </button>
              </div>
              <span className="text-[var(--text-muted)]">Today’s Spend: ₹{totals.costINR}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 card p-4 space-y-3">
              <h2 className="text-sm font-semibold">Quick Add Food</h2>
              <div className="flex gap-1.5 flex-wrap">
                {SLOTS.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setActiveSlot(s)}
                    className={`h-9 px-3 rounded-xl text-xs font-medium transition-colors ${activeSlot === s ? 'bg-[#C6FF00] text-black font-bold' : 'bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  placeholder="Search makhana, poha, paneer, dal..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredFoods.map((food) => (
                  <button
                    key={food.id}
                    onClick={() => {
                      setSelectedFood(food);
                      setGrams(food.servingSize);
                    }}
                    className={`w-full text-left rounded-xl px-3 py-2 text-xs border transition-colors ${selectedFood.id === food.id
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                      : 'bg-[var(--surface-elevated)] border-transparent hover:border-[var(--border)]'
                      }`}
                  >
                    <div className="font-semibold">{food.name}</div>
                    <div className="text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {food.servingSize}{food.servingUnit} · {food.kcal} kcal · {food.protein}g P
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2.5 pt-2 border-t border-[var(--border)]">
                <label className="text-xs text-[var(--text-muted)]">Grams:</label>
                <input
                  type="number"
                  min={1}
                  value={grams}
                  onChange={(e) => setGrams(Math.max(1, Number(e.target.value)))}
                  className="w-24 h-10 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] px-3 text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddSingleFood}
                  className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold text-sm active:scale-[0.98] transition-all"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {SLOTS.map((slot) => {
                const entries = dayLog.meals[slot] ?? [];
                const slotKcal = entries.reduce((a, b) => a + b.kcal, 0);
                const slotProt = entries.reduce((a, b) => a + b.protein, 0);
                return (
                  <div key={slot} className="card p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-sm">{slot}</h3>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {slotKcal} kcal · {slotProt.toFixed(1)}g P
                      </span>
                    </div>
                    {entries.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">No foods logged yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {entries.map((item) => (
                          <div key={item.id} className="flex items-center justify-between text-xs rounded-lg bg-[var(--surface-elevated)] px-3 py-2">
                            <div>
                              <div className="font-medium">{item.name}</div>
                              <div className="text-[var(--text-muted)] tabular-nums">
                                {item.grams}g · {item.kcal} kcal · {item.protein}g P
                              </div>
                            </div>
                            <button type="button" onClick={() => onRemoveFoodFromSlot(today, slot, item.id)} aria-label={`Remove ${item.name}`} className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 shrink-0">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INDIAN VEGETARIAN FOOD DATABASE */}
      {tab === 'db' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Search 40+ Indian vegetarian weight-loss foods (IFCT 2017 / USDA)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border)] pl-9 pr-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredFoods.map((f) => (
              <div
                key={f.id}
                className="card p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm truncate">{f.name}</span>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        f.state === 'raw_dry'
                          ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {f.state === 'raw_dry' ? 'Raw/Dry' : 'Cooked'}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums flex flex-wrap items-center gap-x-2">
                    <span>{f.servingSize}{f.servingUnit}</span>
                    <span>·</span>
                    <span className="text-[var(--text)] font-semibold">{f.kcal} kcal</span>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{f.protein}g P</span>
                    <span>·</span>
                    <span>{f.fibre}g Fibre</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openRecipeAndCalorieSearch(`${f.name} nutrition calories protein weight loss benefits`)}
                  className="h-9 px-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--accent-border)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Guide</span>
                  <ExternalLink className="w-3 h-3 text-[var(--accent-text)]" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <GroceryModal
        open={groceryOpen}
        selectedDay={selectedDay}
        allFoods={allFoods}
        onClose={() => setGroceryOpen(false)}
        onCopied={showToast}
      />
    </div>
  );
};
