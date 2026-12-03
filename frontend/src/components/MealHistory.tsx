import React from 'react';
import { MealLogRecord } from '../lib/types';
import { SLOT_INFO, longDay } from '../lib/intake';
import { UtensilsCrossed } from 'lucide-react';

interface MealHistoryProps {
  mealLogs: MealLogRecord[];
  title: string;
  emptyText: string;
}

function savedAt(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

// Every saved log, newest first: the raw record behind the daily totals
export const MealHistory: React.FC<MealHistoryProps> = ({ mealLogs, title, emptyText }) => (
  <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
    <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
      <UtensilsCrossed className="w-4 h-4 text-emerald-600" />
      {title}
    </div>

    {mealLogs.length === 0 ? (
      <p className="text-xs text-slate-400">{emptyText}</p>
    ) : (
      <div className="divide-y divide-slate-100">
        {mealLogs.map((log) => {
          const slot = SLOT_INFO[log.meal_slot ?? 'other'];
          return (
            <div key={log.id} className="py-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-slate-700">
                  <span aria-hidden>{slot.emoji}</span> {longDay(log.log_date)} · {slot.label}
                  {log.source === 'child' && <span className="ml-1.5 text-[10px] font-medium text-amber-700">logged by child</span>}
                </span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  {log.nutrient_summary ? `${Math.round(log.nutrient_summary.total_energy_kcal)} kcal · ` : ''}
                  saved {savedAt(log.created_at)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                {log.meals.map((m) => `${m.dish_name} (${Math.round(m.servings * m.serving_size_g)} g)`).join(', ')}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
