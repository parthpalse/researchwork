import React, { useState } from 'react';
import { FoodSuggestion, IntakeResponse } from '../lib/types';
import { nutrientWord } from '../lib/intake';
import { Check, Loader2, Plus, Salad } from 'lucide-react';

interface NextFoodsProps {
  intake: IntakeResponse;
  childLabel: string;
  onAdd?: (s: FoodSuggestion) => Promise<void>; // log one portion now
}

// Everyday foods that fill today's biggest gaps, one tap to log
export const NextFoods: React.FC<NextFoodsProps> = ({ intake, childLabel, onAdd }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const list = intake.suggestions ?? [];
  if (!intake.today.logged || list.length === 0) return null;

  const word = (key: string) => nutrientWord(key, intake.targets[key]?.label ?? key);

  const add = async (s: FoodSuggestion) => {
    if (!onAdd) return;
    setBusy(s.food_key);
    setError(null);
    try {
      await onAdd(s);
      setAdded((a) => [...a, s.food_key]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add it.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-3">
      <div className="flex items-center gap-2">
        <Salad className="w-5 h-5 text-emerald-600" />
        <h3 className="font-semibold text-sm text-slate-800">What to add next</h3>
      </div>
      <p className="text-xs text-slate-500">
        Picked for what {childLabel} is lowest on today, without going over energy or added sugar.
      </p>
      <div className="space-y-2">
        {list.map((s) => {
          const done = added.includes(s.food_key);
          return (
            <div key={s.food_key} className="flex items-center gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <span className="text-3xl" aria-hidden>{s.emoji}</span>
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-semibold text-slate-800 text-sm">
                  {s.label} <span className="text-slate-400 font-normal">· {s.grams} g · {s.kcal} kcal</span>
                </div>
                <div className="text-slate-600">
                  Gives <b>{s.gives_pct}%</b> of today's {word(s.nutrient)}
                  {s.also_helps.length > 0 && <>, also {s.also_helps.map(word).join(' and ')}</>}
                </div>
              </div>
              {onAdd && (
                <button
                  onClick={() => add(s)}
                  disabled={busy !== null || done}
                  className={`shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold ${
                    done ? 'bg-emerald-50 text-emerald-700' : 'bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50'
                  }`}
                  aria-label={done ? `${s.label} added` : `Add ${s.label} to today`}
                >
                  {busy === s.food_key ? <Loader2 className="w-4 h-4 animate-spin" /> : done ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {done ? 'Added' : 'Ate it'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {error && <div className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-xl">{error}</div>}
    </section>
  );
};
