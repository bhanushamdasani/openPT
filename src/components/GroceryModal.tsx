import React, { useEffect, useMemo, useState } from 'react';
import { FoodItem } from '../types';
import { WEEKLY_DIET_PLAN } from '../data/weeklyDietPlan';
import { haptic } from '../utils/haptics';
import { Check, Share2, ShoppingBag, X } from 'lucide-react';

interface Props {
  open: boolean;
  selectedDay: number;
  allFoods: FoodItem[];
  onClose: () => void;
  onCopied: (msg: string) => void;
}

interface GroceryEntry {
  id: string;
  label: string;
  aisle: 'Dairy & Whey' | 'Pulses & Soy' | 'Grains & Atta' | 'Produce (Veg & Fruit)' | 'Nuts, Seeds & Pantry';
  qtyGrams: number;
  unitType: 'g' | 'ml' | 'pcs';
  pieceWeight?: number;
  costINR: number;
}

/**
 * Maps cooked/prepared food items to practical raw supermarket items & quantities.
 */
function toGrocerySpec(food: FoodItem): {
  id: string;
  label: string;
  aisle: GroceryEntry['aisle'];
  factor: number;
  unitType: GroceryEntry['unitType'];
  pieceWeight?: number;
} {
  switch (food.id) {
    case 'wheat-roti':
      return { id: 'raw-atta', label: 'Whole Wheat Atta (for Rotis)', aisle: 'Grains & Atta', factor: 0.78, unitType: 'g' };
    case 'jowar-bajra-roti':
      return { id: 'raw-millet-atta', label: 'Jowar / Bajra Flour', aisle: 'Grains & Atta', factor: 0.75, unitType: 'g' };
    case 'cooked-rice':
      return { id: 'raw-rice', label: 'Raw Rice (Sona Masoori / Brown)', aisle: 'Grains & Atta', factor: 0.35, unitType: 'g' };
    case 'toor-dal-cooked':
      return { id: 'raw-toor', label: 'Toor / Arhar Dal (Dry)', aisle: 'Pulses & Soy', factor: 0.33, unitType: 'g' };
    case 'rajma-cooked':
      return { id: 'raw-rajma', label: 'Rajma / Kidney Beans (Dry)', aisle: 'Pulses & Soy', factor: 0.35, unitType: 'g' };
    case 'kala-chana-cooked':
      return { id: 'raw-kalachana', label: 'Kala Chana (Dry)', aisle: 'Pulses & Soy', factor: 0.35, unitType: 'g' };
    case 'masoor-dal-cooked':
      return { id: 'raw-masoor', label: 'Masoor Dal (Dry)', aisle: 'Pulses & Soy', factor: 0.33, unitType: 'g' };
    case 'chana-dal-cooked':
      return { id: 'raw-chanadal', label: 'Chana Dal (Dry)', aisle: 'Pulses & Soy', factor: 0.33, unitType: 'g' };
    case 'banana-medium':
      return { id: 'fruit-banana', label: 'Bananas', aisle: 'Produce (Veg & Fruit)', factor: 1, unitType: 'pcs', pieceWeight: 110 };
    case 'apple-medium':
      return { id: 'fruit-apple', label: 'Apples', aisle: 'Produce (Veg & Fruit)', factor: 1, unitType: 'pcs', pieceWeight: 150 };
    case 'toned-milk':
    case 'skim-milk':
      return { id: food.id, label: food.name.replace(/\s*\(.*?\)/g, ''), aisle: 'Dairy & Whey', factor: 1, unitType: 'ml' };
    default: {
      const cleanName = food.name
        .replace(/\s*\((DRY weight|COOKED[^)]*|RAW|Plain|Dry Roasted)\)/gi, '')
        .trim();
      let aisle: GroceryEntry['aisle'] = 'Nuts, Seeds & Pantry';
      if (food.category === 'Dairy & Whey') aisle = 'Dairy & Whey';
      else if (food.category === 'Soy & Legumes') aisle = 'Pulses & Soy';
      else if (food.category === 'Grains & Roti') aisle = 'Grains & Atta';
      else if (food.category === 'Vegetables & Fruits') aisle = 'Produce (Veg & Fruit)';
      return { id: food.id, label: cleanName, aisle, factor: 1, unitType: 'g' };
    }
  }
}

function formatQuantity(entry: GroceryEntry): string {
  if (entry.unitType === 'pcs' && entry.pieceWeight) {
    const count = Math.max(1, Math.round(entry.qtyGrams / entry.pieceWeight));
    return `${count} pcs`;
  }
  if (entry.unitType === 'ml') {
    return entry.qtyGrams >= 1000 ? `${(entry.qtyGrams / 1000).toFixed(2).replace(/\.00$/, '')} L` : `${Math.round(entry.qtyGrams)} ml`;
  }
  return entry.qtyGrams >= 1000 ? `${(entry.qtyGrams / 1000).toFixed(2).replace(/\.00$/, '')} kg` : `${Math.round(entry.qtyGrams)} g`;
}

const AISLE_ORDER: GroceryEntry['aisle'][] = [
  'Dairy & Whey',
  'Pulses & Soy',
  'Grains & Atta',
  'Produce (Veg & Fruit)',
  'Nuts, Seeds & Pantry'
];

export const GroceryModal: React.FC<Props> = ({ open, selectedDay, allFoods, onClose, onCopied }) => {
  const [days, setDays] = useState<3 | 7>(7);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('openpt_grocery_checked');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const { grouped, totalCost, totalItems } = useMemo(() => {
    const slice =
      days === 7
        ? WEEKLY_DIET_PLAN
        : Array.from({ length: 3 }, (_, i) => WEEKLY_DIET_PLAN[(selectedDay + i) % 7]);

    const map: Record<string, GroceryEntry> = {};
    slice.forEach((day) => {
      day.meals.forEach((meal) => {
        meal.items.forEach((item) => {
          const food = allFoods.find((f) => f.id === item.foodId);
          if (!food) return;
          const spec = toGrocerySpec(food);
          const ratio = item.grams / food.servingSize;
          if (!map[spec.id]) {
            map[spec.id] = {
              id: spec.id,
              label: spec.label,
              aisle: spec.aisle,
              qtyGrams: 0,
              unitType: spec.unitType,
              pieceWeight: spec.pieceWeight,
              costINR: 0
            };
          }
          map[spec.id].qtyGrams += item.grams * spec.factor;
          map[spec.id].costINR += Math.round(food.costINR * ratio);
        });
      });
    });

    const entries = Object.values(map);
    const byAisle: Partial<Record<GroceryEntry['aisle'], GroceryEntry[]>> = {};
    AISLE_ORDER.forEach((a) => {
      const list = entries.filter((e) => e.aisle === a).sort((x, y) => x.label.localeCompare(y.label));
      if (list.length > 0) byAisle[a] = list;
    });

    return {
      grouped: byAisle,
      totalCost: entries.reduce((acc, e) => acc + e.costINR, 0),
      totalItems: entries.length
    };
  }, [days, selectedDay, allFoods]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const checkedCount = Object.values(checked).filter(Boolean).length;

  const toggleItem = (id: string) => {
    haptic('tap');
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem('openpt_grocery_checked', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const clearChecked = () => {
    haptic('tap');
    setChecked({});
    try {
      localStorage.removeItem('openpt_grocery_checked');
    } catch {
      // ignore storage errors
    }
  };

  const handleShare = async () => {
    haptic('success');
    const lines: string[] = [
      `🛒 *openPT ${days}-Day Grocery List* (Est. ₹${totalCost})`,
      ''
    ];
    AISLE_ORDER.forEach((aisle) => {
      const items = grouped[aisle];
      if (!items) return;
      lines.push(`*${aisle}*`);
      items.forEach((item) => {
        if (!checked[item.id]) {
          lines.push(`  • ${item.label}: ${formatQuantity(item)}`);
        }
      });
      lines.push('');
    });

    const text = lines.join('\n');
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${days}-Day Grocery List`, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    onCopied(`Copied ${days}-day categorized grocery list for WhatsApp!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="w-full max-w-xl card rounded-t-2xl rounded-b-none sm:rounded-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-4 max-h-[88dvh] flex flex-col overscroll-contain" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base">Grocery List</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Raw quantities · {checkedCount}/{totalItems} in cart · Est. ₹{totalCost}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {checkedCount > 0 && (
              <button
                type="button"
                onClick={clearChecked}
                className="h-9 px-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close grocery list"
              className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Day vs 7-Day Segmented Control */}
        <div className="flex gap-2 p-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
          {([3, 7] as const).map((d) => (
            <button
              key={d}
              onClick={() => {
                haptic('tap');
                setDays(d);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                days === d ? 'bg-[#C6FF00] text-black' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {d === 3 ? 'Next 3 Days' : 'Full 7 Days'}
            </button>
          ))}
        </div>

        {/* Cart Progress Bar */}
        <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
          <div
            className="h-full bg-[#C6FF00] transition-all duration-300"
            style={{ width: `${totalItems ? Math.round((checkedCount / totalItems) * 100) : 0}%` }}
          />
        </div>

        {/* Categorized Checklist */}
        <div className="overflow-y-auto overscroll-contain space-y-4 pr-1 flex-1">
          {AISLE_ORDER.map((aisle) => {
            const items = grouped[aisle];
            if (!items) return null;
            return (
              <div key={aisle} className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
                  {aisle}
                </div>
                <div className="space-y-1">
                  {items.map((item) => {
                    const isDone = !!checked[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className={`w-full text-left rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 border transition-colors ${
                          isDone
                            ? 'bg-[var(--surface-elevated)]/40 border-transparent opacity-50'
                            : 'bg-[var(--surface-elevated)] border-[var(--border)] hover:border-[#C6FF00]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                              isDone ? 'bg-[#C6FF00] border-[#C6FF00] text-black' : 'border-[var(--text-muted)]/40'
                            }`}
                          >
                            {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span className={`text-xs font-medium truncate ${isDone ? 'line-through' : ''}`}>
                            {item.label}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-[var(--accent-text)] shrink-0 tabular-nums">
                          {formatQuantity(item)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={handleShare}
          className="h-11 w-full rounded-xl bg-[#C6FF00] hover:brightness-95 text-black font-bold text-sm inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
        >
          <Share2 className="w-4 h-4" /> Share Remaining List
        </button>
      </div>
    </div>
  );
};
