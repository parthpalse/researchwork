import { IntakeDay, IntakeResponse, MealSlot } from './types';

// The parent's own calendar date (not UTC): breakfast at 7 am in India belongs to today
export function localDateISO(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const SLOT_INFO: Record<MealSlot | 'other', { label: string; emoji: string }> = {
  breakfast: { label: 'Breakfast', emoji: '🥣' },
  lunch: { label: 'Lunch', emoji: '🍛' },
  snack: { label: 'Snack', emoji: '🍎' },
  dinner: { label: 'Dinner', emoji: '🍲' },
  other: { label: 'Other', emoji: '🍽️' },
};

export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

// A sensible default for "which meal is this?" from the time of day
export function slotForTime(d: Date = new Date()): MealSlot {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  return 'dinner';
}

// Everyday foods that supply each nutrient, in words a parent uses
export const FOOD_IDEAS: Record<string, string> = {
  energy: 'roti, rice, poha or a banana',
  protein: 'dal, curd, paneer, eggs or sprouts',
  iron: 'green leafy vegetables, ragi, rajma or jaggery',
  calcium: 'milk, curd, paneer or ragi',
  fiber: 'fruit, vegetables, whole wheat roti or dalia',
  vitamin_c: 'orange, guava, amla or tomato',
};

export function formatAmount(amount: number, unit: string): string {
  const rounded = amount >= 100 ? Math.round(amount) : Math.round(amount * 10) / 10;
  return `${rounded.toLocaleString()} ${unit}`;
}

export function shortDay(iso: string, todayIso: string): string {
  if (iso === todayIso) return 'Today';
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { weekday: 'short' });
}

// A server timestamp (UTC) shown as the parent's local day
export function localDay(timestamp: string): string {
  const d = new Date(timestamp);
  return isNaN(d.getTime()) ? timestamp.slice(0, 10) : longDay(localDateISO(d));
}

// How a nutrient reads inside a sentence ("vitamin C", not "vitamin c")
export function nutrientWord(key: string, label: string): string {
  return key === 'vitamin_c' ? 'vitamin C' : label.toLowerCase();
}

export function longDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

// Need nutrients (not energy, not limits) still below the "low" band, lowest first
export function lowestNeeds(intake: IntakeResponse, day: IntakeDay, max = 2): string[] {
  return Object.entries(intake.targets)
    .filter(([key, t]) => t.kind === 'need' && key !== 'energy' && FOOD_IDEAS[key])
    .map(([key]) => ({ key, pct: day.nutrients[key]?.pct ?? 0 }))
    .filter((n) => n.pct < intake.status_bands.low_below_pct)
    .sort((a, b) => a.pct - b.pct)
    .slice(0, max)
    .map((n) => n.key);
}
