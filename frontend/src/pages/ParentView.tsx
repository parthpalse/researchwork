import React from 'react';
import { AssessResponse, IntakeResponse } from '../lib/types';
import { RiskBadge } from '../components/RiskBadge';
import { TodayIntake } from '../components/TodayIntake';
import { WeekChart } from '../components/WeekChart';
import { longDay } from '../lib/intake';
import { Sparkles, HeartHandshake, ShieldCheck, Salad, Utensils, Ruler, Smile, HeartPulse, Loader2 } from 'lucide-react';

interface ParentViewProps {
  childId: string;
  assessment: AssessResponse | null;
  intake: IntakeResponse | null;
  todayIso: string;
  onLogMeals: () => void;
  onNewAssessment: () => void;
  onKidMode: () => void;
}

// Engine field names -> words a parent understands
const NUTRIENT_WORDS: Record<string, string> = {
  protein: 'protein (dal, curd, paneer, eggs, sprouts)',
  iron: 'iron (green leafy vegetables, ragi, jaggery, rajma)',
  protein_pct_rda: 'protein',
  iron_pct_rda: 'iron',
  sugar_g: 'sweets and sugary drinks',
  gi_score: 'quick-digesting foods like white bread and sweets',
  nova_score: 'packaged and processed snacks',
};

const word = (field: string) => NUTRIENT_WORDS[field] || field.replace(/_/g, ' ');

export const ParentView: React.FC<ParentViewProps> = ({
  childId,
  assessment,
  intake,
  todayIso,
  onLogMeals,
  onNewAssessment,
  onKidMode,
}) => {
  const trace = assessment?.trace;
  const dietary = trace?.dietary_risk;
  const foodNotes = [
    ...(dietary?.nutrient_gaps || []).map((f) => `A little more ${word(f)} would help.`),
    ...(dietary?.excess_nutrients || []).map((f) => `Try a little less ${word(f)}.`),
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl p-6 text-white shadow-lg shadow-emerald-500/10 space-y-4">
        <div className="flex justify-between items-start gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full backdrop-blur-sm">
            Child Nutrition Summary
          </span>
          <span className="text-xs opacity-80">ID: {childId}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Every Child's Growth is a Journey</h1>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={onLogMeals} className="flex flex-col items-center gap-1 py-2.5 bg-white/15 hover:bg-white/25 rounded-2xl text-[11px] font-semibold">
            <Utensils className="w-5 h-5" /> Log a meal
          </button>
          <button onClick={onKidMode} className="flex flex-col items-center gap-1 py-2.5 bg-white/15 hover:bg-white/25 rounded-2xl text-[11px] font-semibold">
            <Smile className="w-5 h-5" /> Kid mode
          </button>
          <button onClick={onNewAssessment} className="flex flex-col items-center gap-1 py-2.5 bg-white/15 hover:bg-white/25 rounded-2xl text-[11px] font-semibold">
            <Ruler className="w-5 h-5" /> Measurements
          </button>
        </div>
      </div>

      {/* How much the child is eating */}
      {intake ? (
        <>
          <TodayIntake intake={intake} childLabel="your child" />
          <WeekChart intake={intake} todayIso={todayIso} />
        </>
      ) : (
        <div className="bg-white p-6 rounded-3xl border border-slate-100 flex justify-center">
          <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
        </div>
      )}

      {/* Latest nutrition check (growth + diet, from the rule engine) */}
      {assessment && trace ? (
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-400 font-medium">
                Growth health status · checked {longDay(trace.timestamp.slice(0, 10))}
              </div>
              <div className="mt-1">
                <RiskBadge level={trace.final_risk_level} />
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full font-medium">
              <ShieldCheck className="w-4 h-4" /> Clinically Audited Trace
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
              <HeartHandshake className="w-5 h-5 text-emerald-600" />
              <h3>Personalized Nutrition Guidance</h3>
            </div>
            <p className="text-slate-600 text-sm leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
              {assessment.explanation.parent_message}
            </p>
          </div>

          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
              <Sparkles className="w-5 h-5 text-amber-600" />
              <h3>Small, Positive Step for Today</h3>
            </div>
            <p className="text-amber-800 text-xs leading-relaxed">{assessment.explanation.suggested_next_step}</p>
          </div>

          {dietary && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                <Salad className="w-5 h-5 text-emerald-600" />
                <h3>What We Noticed in the Meals</h3>
              </div>
              {foodNotes.length > 0 ? (
                <ul className="space-y-1.5">
                  {foodNotes.map((note) => (
                    <li key={note} className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                      {note}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-600 bg-emerald-50/60 border border-emerald-100 rounded-xl px-3 py-2">
                  The meals look well balanced. Keep it up!
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-3 text-center">
          <HeartPulse className="w-6 h-6 text-emerald-600 mx-auto" />
          <p className="text-sm text-slate-600">
            No nutrition check yet. Log today's meals, then run a check to see growth status and guidance.
          </p>
          <button onClick={onLogMeals} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold">
            Log meals & check
          </button>
        </div>
      )}
    </div>
  );
};
