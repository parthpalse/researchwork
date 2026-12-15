import { IntakeResponse } from './types';
import { FOOD_IDEAS, nutrientWord } from './intake';

export interface NutrientWeek {
  key: string;
  label: string;
  kind: 'need' | 'limit';
  unit: string;
  target: number;
  averagePct: number;
  averageAmount: number;
  okDays: number; // need: on track or plenty; limit: within the limit
  lowDays: number; // need: below the low band; limit: over the limit
}

export interface WeekSummary {
  days: number;
  daysLogged: number;
  nutrients: NutrientWeek[];
  focus: NutrientWeek[]; // up to two needs that were low most often
  strong: NutrientWeek[]; // needs on track on most logged days
  sugarOverDays: number;
  headline: string;
}

// The week in plain words, from the same daily totals as the charts (logged days only)
export function summarizeWeek(intake: IntakeResponse, childLabel: string): WeekSummary {
  const logged = intake.days.filter((d) => d.logged);
  const n = logged.length;
  const nutrients: NutrientWeek[] = Object.entries(intake.targets).map(([key, t]) => {
    const statuses = logged.map((d) => d.nutrients[key]?.status);
    const average = intake.period.average?.[key];
    return {
      key,
      label: t.label,
      kind: t.kind,
      unit: t.unit,
      target: t.target,
      averagePct: average?.pct ?? 0,
      averageAmount: average?.amount ?? 0,
      okDays: statuses.filter((s) => (t.kind === 'limit' ? s === 'ok' : s === 'good' || s === 'high')).length,
      lowDays: statuses.filter((s) => (t.kind === 'limit' ? s === 'over' : s === 'low')).length,
    };
  });

  const needs = nutrients.filter((x) => x.kind === 'need' && x.key !== 'energy');
  const focus = needs
    .filter((x) => x.lowDays > 0 && x.lowDays >= n / 2)
    .sort((a, b) => b.lowDays - a.lowDays || a.averagePct - b.averagePct)
    .slice(0, 2);
  const strong = needs.filter((x) => n > 0 && x.okDays >= Math.ceil(n * 0.7));
  const sugarOverDays = nutrients.find((x) => x.key === 'sugar')?.lowDays ?? 0;

  let headline: string;
  if (n === 0) headline = `Nothing was logged for ${childLabel} this week.`;
  else if (focus.length === 0) headline = `A good week: ${childLabel}'s meals covered most needs on most days.`;
  else
    headline = `${childLabel} was often low on ${focus
      .map((f) => nutrientWord(f.key, f.label))
      .join(' and ')}. Small changes to everyday meals can fix this.`;

  return { days: intake.period.days, daysLogged: n, nutrients, focus, strong, sugarOverDays, headline };
}

export const ideaFor = (key: string) => FOOD_IDEAS[key] ?? '';
