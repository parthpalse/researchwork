import React, { useState } from 'react';
import { IntakeResponse } from '../lib/types';
import { FOOD_IDEAS, SLOT_INFO, formatAmount, lowestNeeds, nutrientWord } from '../lib/intake';
import { CalendarCheck, ChevronDown, Lightbulb } from 'lucide-react';

interface TodayIntakeProps {
  intake: IntakeResponse;
  childLabel: string;
}

// Words, not just colours, so the state never depends on colour alone
const NEED_WORDS: Record<string, { text: string; bar: string; chip: string }> = {
  low: { text: 'More needed', bar: 'bg-amber-400', chip: 'text-amber-800 bg-amber-50' },
  good: { text: 'On track', bar: 'bg-emerald-500', chip: 'text-emerald-800 bg-emerald-50' },
  high: { text: 'Plenty', bar: 'bg-sky-500', chip: 'text-sky-800 bg-sky-50' },
};
const LIMIT_WORDS: Record<string, { text: string; bar: string; chip: string }> = {
  ok: { text: 'Within limit', bar: 'bg-emerald-500', chip: 'text-emerald-800 bg-emerald-50' },
  over: { text: 'Over limit', bar: 'bg-amber-500', chip: 'text-amber-800 bg-amber-50' },
};

// "age_4_6" -> "4–6 years"
const ageGroupWords = (g: string) => {
  const m = g.match(/(\d+)_(\d+)/);
  return m ? `${m[1]}–${m[2]} years` : g.replace(/_/g, ' ');
};

export const TodayIntake: React.FC<TodayIntakeProps> = ({ intake, childLabel }) => {
  const [why, setWhy] = useState<string | null>(null);
  const today = intake.today;
  const { low_below_pct: low, high_above_pct: high } = intake.status_bands;
  const energy = today.nutrients.energy;
  const energyTarget = intake.targets.energy;
  const remaining = Math.max(0, energyTarget.target - energy.amount);
  const sugarOver = today.nutrients.sugar?.status === 'over';
  const needs = lowestNeeds(intake, today);
  const slots = intake.meal_slots;
  const eatenSlots = slots.filter((s) => (today.slots[s] || []).length > 0).length;

  let tip: string;
  if (!today.logged) {
    tip = `Nothing logged yet today. Add breakfast to start ${childLabel}'s day.`;
  } else if (needs.length > 0 && (intake.suggestions ?? []).length > 0) {
    tip = `Lowest so far: ${needs.map((n) => nutrientWord(n, intake.targets[n].label)).join(' and ')}. See "What to add next" for foods that fill it.`;
  } else if (needs.length > 0) {
    tip = `For the next meal, add some ${needs
      .map((n) => `${nutrientWord(n, intake.targets[n].label)} (${FOOD_IDEAS[n]})`)
      .join(' and ')}.`;
  } else if (energy.pct < intake.status_bands.low_below_pct) {
    tip = `Good variety so far. About ${formatAmount(remaining, 'kcal')} still to go today — a regular meal will cover it.`;
  } else {
    tip = 'Today is well covered. Keep it up!';
  }

  return (
    <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-5 h-5 text-emerald-600" />
          <h3 className="font-semibold text-sm text-slate-800">What {childLabel} ate today</h3>
        </div>
        <span className="text-[11px] text-slate-400">{eatenSlots} of {slots.length} meals logged</span>
      </div>

      {/* Headline: energy so far against the day's need */}
      <div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-slate-900 tabular-nums">{Math.round(energy.amount).toLocaleString()}</span>
          <span className="text-sm text-slate-500">of {Math.round(energyTarget.target).toLocaleString()} kcal</span>
        </div>
        <div
          className="mt-2 w-full bg-slate-100 h-3 rounded-full overflow-hidden"
          role="img"
          aria-label={`Energy ${energy.pct}% of today's need`}
        >
          <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${Math.min(energy.pct, 100)}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {energy.pct >= 100
            ? "Today's energy need is met."
            : `${energy.pct}% of today's need · about ${formatAmount(remaining, 'kcal')} to go`}
        </p>
      </div>

      {/* Meals of the day */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {slots.map((slot) => {
          const dishes = today.slots[slot] || [];
          const info = SLOT_INFO[slot];
          return (
            <div
              key={slot}
              className={`rounded-2xl border px-3 py-2.5 text-xs ${
                dishes.length ? 'border-emerald-200 bg-emerald-50/60' : 'border-dashed border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="font-semibold text-slate-700">
                <span aria-hidden>{info.emoji}</span> {info.label}
              </div>
              <div className={`mt-0.5 text-[11px] leading-snug ${dishes.length ? 'text-slate-600' : 'text-slate-400'}`}>
                {dishes.length ? dishes.join(', ') : 'Not logged'}
              </div>
            </div>
          );
        })}
      </div>
      {(today.slots.other || []).length > 0 && (
        <p className="text-[11px] text-slate-500 -mt-3">Also: {today.slots.other.join(', ')}</p>
      )}

      {/* Nutrients so far */}
      <div className="space-y-2.5">
        {Object.entries(intake.targets)
          .filter(([key]) => key !== 'energy')
          .map(([key, t]) => {
            const n = today.nutrients[key];
            const words = (t.kind === 'limit' ? LIMIT_WORDS : NEED_WORDS)[n.status];
            const open = why === key;
            const shares = Object.entries(today.slot_amounts ?? {})
              .map(([slot, amounts]) => ({ slot, amount: amounts[key] ?? 0 }))
              .filter((x) => x.amount > 0)
              .sort((a, b) => b.amount - a.amount);
            return (
              <div key={key} className="text-xs">
                <button
                  onClick={() => setWhy(open ? null : key)}
                  className="w-full flex items-center justify-between gap-2 mb-1 text-left"
                  aria-expanded={open}
                  aria-label={`${t.label}: why this number?`}
                >
                  <span className="font-medium text-slate-700 flex items-center gap-1">
                    {t.label}
                    {t.kind === 'limit' && <span className="text-slate-400 font-normal"> (limit)</span>}
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-300 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-slate-500 tabular-nums">
                      {formatAmount(n.amount, t.unit)} / {formatAmount(t.target, t.unit)}
                    </span>
                    {today.logged && words && (
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${words.chip}`}>{words.text}</span>
                    )}
                  </span>
                </button>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${words?.bar ?? 'bg-slate-300'} transition-all duration-500`}
                    style={{ width: `${Math.min(n.pct, 100)}%` }}
                  />
                </div>
                {open && (
                  <div className="mt-2 rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
                    <p>
                      <b>Daily {t.kind === 'limit' ? 'limit' : 'need'}:</b> {formatAmount(t.target, t.unit)}, the ICMR 2020{' '}
                      {key === 'sugar' ? 'and WHO free-sugar' : ''} value for children aged {ageGroupWords(intake.age_group)}.
                    </p>
                    <p>
                      <b>Today so far:</b> {formatAmount(n.amount, t.unit)} = {Math.round(n.pct)}% of it.{' '}
                      {t.kind === 'limit'
                        ? 'Over 100% counts as over the limit.'
                        : `Under ${low}% = more needed · ${low}–${high}% = on track · over ${high}% = plenty.`}
                    </p>
                    {shares.length > 0 && (
                      <div>
                        <b>Where it came from:</b>
                        <ul className="mt-0.5">
                          {shares.map((x) => (
                            <li key={x.slot}>
                              {SLOT_INFO[x.slot as keyof typeof SLOT_INFO]?.emoji} {SLOT_INFO[x.slot as keyof typeof SLOT_INFO]?.label ?? x.slot}
                              {' '}({(today.slots[x.slot] || []).join(', ')}): {formatAmount(x.amount, t.unit)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {key === 'sugar' && (
                      <p className="text-slate-500">
                        Counts sugar from cooked and packaged foods. Natural sugar in whole fruit, plain milk and curd is not counted.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
      </div>

      {/* One gentle, practical next step */}
      <div className="flex gap-2.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 text-xs text-amber-900">
        <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>{tip}</p>
          {sugarOver && <p>Sugar is over today's limit, so water, fruit and milk are better picks for the rest of the day.</p>}
        </div>
      </div>
      <p className="text-[10px] text-slate-400">
        Targets: ICMR 2020 daily needs for this age. Tap a nutrient to see why. A day still in progress will look low until all meals
        are logged.
      </p>
    </div>
  );
};
