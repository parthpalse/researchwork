import React from 'react';
import { MealEntry, MealSlot } from '../lib/types';
import { DishSearch } from '../components/DishSearch';
import { FoodCamera } from '../components/FoodCamera';
import { PackagedFoodLookup } from '../components/PackagedFoodLookup';
import { MEAL_SLOTS, SLOT_INFO } from '../lib/intake';
import { Trash2, Apple, HeartPulse, Check } from 'lucide-react';

interface MealLoggerProps {
  ageMonths: number;
  meals: MealEntry[];
  onMealsChange: (meals: MealEntry[]) => void;
  mealSlot: MealSlot;
  onMealSlotChange: (slot: MealSlot) => void;
  onSaveMeals: () => void;
  onRunAssessment: () => void;
  saving: boolean;
  assessing: boolean;
  savedNote: string | null;
  // The day so far (rendered below the logger)
  todayCard?: React.ReactNode;
}

export const MealLogger: React.FC<MealLoggerProps> = ({
  ageMonths,
  meals,
  onMealsChange,
  mealSlot,
  onMealSlotChange,
  onSaveMeals,
  onRunAssessment,
  saving,
  assessing,
  savedNote,
  todayCard,
}) => {
  const handleAddMeal = (entry: MealEntry) => onMealsChange([...meals, entry]);
  const handleAddScannedMeals = (entries: MealEntry[]) => onMealsChange([...meals, ...entries]);
  const handleRemoveMeal = (index: number) => onMealsChange(meals.filter((_, i) => i !== index));
  const slotLabel = SLOT_INFO[mealSlot].label;
  const busy = saving || assessing;

  return (
    <div className="space-y-6">
      {/* Which meal is being logged */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-2">
        <div className="text-xs font-semibold text-slate-700">Which meal are you adding?</div>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Meal">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot}
              role="radio"
              aria-checked={mealSlot === slot}
              onClick={() => onMealSlotChange(slot)}
              className={`flex flex-col items-center gap-0.5 py-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                mealSlot === slot
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              <span className="text-xl" aria-hidden>{SLOT_INFO[slot].emoji}</span>
              {SLOT_INFO[slot].label}
            </button>
          ))}
        </div>
      </div>

      <FoodCamera ageMonths={ageMonths} onAddMeals={handleAddScannedMeals} />

      <PackagedFoodLookup ageMonths={ageMonths} onAddMeal={handleAddMeal} />

      <DishSearch onAddMeal={handleAddMeal} />

      {/* Dishes waiting to be saved under the chosen meal */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-4">
        <div className="flex items-center gap-2">
          <Apple className="w-5 h-5 text-emerald-600" />
          <h3 className="font-semibold text-sm text-slate-800">
            {slotLabel} ({meals.length} {meals.length === 1 ? 'dish' : 'dishes'})
          </h3>
        </div>

        {meals.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            No dishes added yet. Scan a photo, enter a barcode or search dishes above.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {meals.map((m, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800">{m.dish_name}</div>
                  <div className="text-slate-400 text-[11px]">
                    {m.servings} serving(s) × {m.serving_size_g}g
                  </div>
                </div>
                <button
                  onClick={() => handleRemoveMeal(idx)}
                  className="text-slate-400 hover:text-rose-500 p-1 transition-colors shrink-0"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {savedNote && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
            <Check className="w-4 h-4 shrink-0" /> {savedNote}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            onClick={onSaveMeals}
            disabled={busy || meals.length === 0}
            className="flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-2xl text-xs shadow-md shadow-emerald-600/10 transition-colors disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : `Save to ${slotLabel}`}
          </button>
          <button
            onClick={onRunAssessment}
            disabled={busy}
            className="flex items-center justify-center gap-2 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-2xl text-xs transition-colors disabled:opacity-40"
          >
            <HeartPulse className="w-4 h-4" />
            {assessing ? 'Checking...' : meals.length > 0 ? 'Save & check nutrition' : "Check today's nutrition"}
          </button>
        </div>
        <p className="text-[11px] text-slate-400">
          The nutrition check uses everything logged today together with the child's measurements.
        </p>
      </div>

      {todayCard}
    </div>
  );
};
