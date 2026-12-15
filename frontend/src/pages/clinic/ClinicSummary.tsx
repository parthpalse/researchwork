import React, { useEffect, useState } from 'react';
import { AssessResponse, ChildHistoryItem, ChildInput, IntakeResponse, MealLogRecord } from '../../lib/types';
import { getChildHistory } from '../../lib/api';
import { childAvatar, childName } from '../../lib/kid';
import { localDay } from '../../lib/intake';
import { TraceViewer } from '../../components/TraceViewer';
import { MealHistory } from '../../components/MealHistory';
import { IntakeTable } from '../../components/IntakeTable';
import { WeeklyReport } from '../../components/WeeklyReport';
import { RiskBadge } from '../../components/RiskBadge';
import { growthZ } from '../../lib/growth';
import { Stethoscope, History, FileText, ArrowLeft, ClipboardList, Salad, Printer, Loader2 } from 'lucide-react';

interface ClinicSummaryProps {
  child: ChildInput;
  assessment: AssessResponse | null;
  mealLogs: MealLogRecord[];
  intake: IntakeResponse | null;
  canOverride: boolean; // clinician accounts only
  backLabel: string;
  onBack: () => void;
}

const MUAC_WORDS: Record<string, string> = {
  severe: 'Severe (< 11.5 cm)',
  moderate: 'Moderate (11.5–12.5 cm)',
  normal: 'Normal (> 12.5 cm)',
};

// One page a doctor can read (or print) in a minute: who, growth, what they eat, history, reasoning
export const ClinicSummary: React.FC<ClinicSummaryProps> = ({ child, assessment, mealLogs, intake, canOverride, backLabel, onBack }) => {
  const [currentTrace, setCurrentTrace] = useState(assessment?.trace ?? null);
  const [history, setHistory] = useState<ChildHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    setLoadingHistory(true);
    getChildHistory(child.child_id)
      .then(setHistory)
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [child.child_id]);

  const meta = currentTrace?._metadata;
  const growth = growthZ(meta);

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <header className="bg-slate-900 text-white pt-[env(safe-area-inset-top)] print:bg-white print:text-slate-900">
        <div className="max-w-4xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={onBack} className="print:hidden flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-semibold">
              <ArrowLeft className="w-4 h-4" /> {backLabel}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-emerald-300 print:text-emerald-700 font-semibold uppercase tracking-wider">
                <Stethoscope className="w-4 h-4" /> Clinic summary
              </div>
              <div className="font-bold truncate">
                <span aria-hidden>{childAvatar(child)}</span> {childName(child, child.child_id)}{' '}
                <span className="text-slate-400 font-normal text-xs">· ID {child.child_id}</span>
              </div>
            </div>
          </div>
          <button onClick={() => window.print()} className="print:hidden flex items-center gap-1.5 px-3 py-2 bg-white text-slate-900 rounded-xl text-xs font-semibold">
            <Printer className="w-4 h-4" /> Print / save PDF
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-5">
        {/* Patient + growth */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
              <ClipboardList className="w-4 h-4 text-emerald-600" /> Patient
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {[
                ['Age', `${child.age_months} mo (${(child.age_months / 12).toFixed(1)} y)`],
                ['Sex', child.sex === 'M' ? 'Male' : 'Female'],
                ['Height', `${child.height_cm} cm`],
                ['Weight', `${child.weight_kg} kg`],
                ['MUAC', `${child.muac_cm} cm`],
                ['Growth trend (parent)', child.growth_trend],
                [`${growth.label} (WHO)`, growth.z !== null ? growth.z.toFixed(2) : '—'],
                ...(meta?.bmi ? [['BMI', `${meta.bmi} kg/m²`]] : []),
                ['MUAC band', meta?.muac_risk_band ? MUAC_WORDS[meta.muac_risk_band] ?? meta.muac_risk_band : '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-slate-400">{label}</dt>
                  <dd className={`font-semibold text-slate-700 ${label.startsWith('Growth') ? 'capitalize' : ''}`}>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
              <FileText className="w-4 h-4 text-emerald-600" /> Latest assessment
            </div>
            {assessment && currentTrace ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge level={currentTrace.final_risk_level} />
                  <span className="text-[11px] text-slate-500">
                    {localDay(currentTrace.timestamp)} · CF {(currentTrace.final_confidence * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="text-xs text-slate-700 font-mono bg-slate-50 p-3 rounded-xl border border-slate-100 whitespace-pre-wrap">
                  {assessment.explanation.clinician_note}
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">No assessment yet. Daily intake below is from the meals logged so far.</p>
            )}
          </section>
        </div>

        {currentTrace?.dietary_risk && (
          <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
              <Salad className="w-4 h-4 text-emerald-600" /> Dietary risk (day of assessment)
            </div>
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <dt className="text-slate-400">Gaps (&lt;50% RDA)</dt>
                <dd className="font-semibold text-slate-700">{currentTrace.dietary_risk.nutrient_gaps.join(', ') || 'None'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Excess</dt>
                <dd className="font-semibold text-slate-700">{currentTrace.dietary_risk.excess_nutrients.join(', ') || 'None'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Carb-weighted GI</dt>
                <dd className="font-semibold text-slate-700">{currentTrace.dietary_risk.avg_glycemic_index ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">NOVA (% servings)</dt>
                <dd className="font-semibold text-slate-700">
                  {Object.entries(currentTrace.dietary_risk.nova_breakdown)
                    .filter(([, pct]) => pct > 0)
                    .map(([g, pct]) => `${g}: ${pct}%`)
                    .join(' · ') || '—'}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {intake ? (
          <>
            <WeeklyReport intake={intake} childLabel={childName(child, 'The child')} />
            <IntakeTable intake={intake} />
          </>
        ) : (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex justify-center">
            <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
          </div>
        )}

        <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
            <History className="w-4 h-4 text-emerald-600" /> Assessment history
          </div>
          {loadingHistory ? (
            <div className="text-xs text-slate-400">Loading...</div>
          ) : history.length === 0 ? (
            <div className="text-xs text-slate-400">No assessments recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {history.map((h, i) => (
                <div key={i} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-700 capitalize">
                      {h.final_risk_level} risk ({(h.final_confidence * 100).toFixed(0)}% CF)
                    </div>
                    <div className="text-[11px] text-slate-400">{new Date(h.timestamp).toLocaleString()}</div>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${
                      h.has_override ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {h.has_override ? 'Clinician override' : 'Rule engine'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <MealHistory mealLogs={mealLogs} title="Meal log entries (most recent)" emptyText="No meals logged yet." />

        {assessment && currentTrace && (
          <TraceViewer
            trace={currentTrace}
            traceId={assessment.trace_id}
            canOverride={canOverride}
            onOverrideSuccess={(risk) => setCurrentTrace((t) => (t ? { ...t, final_risk_level: risk } : t))}
          />
        )}
      </main>
    </div>
  );
};
