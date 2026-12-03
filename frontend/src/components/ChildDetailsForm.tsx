import React, { useState } from 'react';
import { ChildInput, GrowthTrend, Sex } from '../lib/types';
import { Loader2 } from 'lucide-react';

interface ChildDetailsFormProps {
  initial: Partial<ChildInput>;
  onSubmit: (data: ChildInput) => void;
  busy?: boolean;
  submitLabel: string;
}

const MIN_MONTHS = 48; // engine and WHO tables cover 4-10 years
const MAX_MONTHS = 120;

const TRENDS: { value: GrowthTrend; label: string; hint: string }[] = [
  { value: 'improving', label: 'Gaining well', hint: 'Growing and gaining weight steadily' },
  { value: 'stable', label: 'About the same', hint: 'No big change lately' },
  { value: 'declining', label: 'Losing weight', hint: 'Lost weight or stopped gaining' },
];

const inputCls =
  'w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500';

export const ChildDetailsForm: React.FC<ChildDetailsFormProps> = ({ initial, onSubmit, busy, submitLabel }) => {
  const startMonths = initial.age_months ?? 60;
  const [years, setYears] = useState(Math.floor(startMonths / 12));
  const [months, setMonths] = useState(startMonths % 12);
  const [sex, setSex] = useState<Sex | null>(initial.sex ?? null);
  const [height, setHeight] = useState(initial.height_cm?.toString() ?? '');
  const [weight, setWeight] = useState(initial.weight_kg?.toString() ?? '');
  const [muac, setMuac] = useState(initial.muac_cm?.toString() ?? '');
  const [trend, setTrend] = useState<GrowthTrend>(initial.growth_trend ?? 'stable');
  const [error, setError] = useState<string | null>(null);

  const ageMonths = years * 12 + months;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ageMonths < MIN_MONTHS || ageMonths > MAX_MONTHS) {
      setError('This app is for children aged 4 to 10 years.');
      return;
    }
    if (!sex) {
      setError('Please choose boy or girl (growth charts differ).');
      return;
    }
    setError(null);
    onSubmit({
      child_id: initial.child_id ?? `CH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      nickname: initial.nickname ?? null,
      avatar: initial.avatar ?? null,
      age_months: ageMonths,
      sex,
      height_cm: Number(height),
      weight_kg: Number(weight),
      muac_cm: Number(muac),
      growth_trend: trend,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5 text-xs">
      <div>
        <label className="block font-semibold text-slate-700 mb-1.5">Age</label>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={years}
            onChange={(e) => {
              const y = Number(e.target.value);
              setYears(y);
              if (y === 10) setMonths(0); // 10 years 0 months is the upper limit
            }}
            className={inputCls}
            aria-label="Years"
          >
            {[4, 5, 6, 7, 8, 9, 10].map((y) => (
              <option key={y} value={y}>{y} years</option>
            ))}
          </select>
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className={inputCls} aria-label="Months" disabled={years === 10}>
            {Array.from({ length: 12 }).map((_, m) => (
              <option key={m} value={m}>{m} months</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block font-semibold text-slate-700 mb-1.5">Boy or girl</label>
        <div className="grid grid-cols-2 gap-2">
          {([['M', 'Boy'], ['F', 'Girl']] as [Sex, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sex === value}
              onClick={() => setSex(value)}
              className={`py-2.5 rounded-xl border text-sm font-semibold ${
                sex === value ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cd-height" className="block font-semibold text-slate-700 mb-1.5">Height (cm)</label>
          <input id="cd-height" type="number" inputMode="decimal" step="0.5" min="65" max="150" required
            value={height} onChange={(e) => setHeight(e.target.value)} className={inputCls} placeholder="e.g. 110" />
        </div>
        <div>
          <label htmlFor="cd-weight" className="block font-semibold text-slate-700 mb-1.5">Weight (kg)</label>
          <input id="cd-weight" type="number" inputMode="decimal" step="0.1" min="5" max="60" required
            value={weight} onChange={(e) => setWeight(e.target.value)} className={inputCls} placeholder="e.g. 18.5" />
        </div>
      </div>

      <div>
        <label htmlFor="cd-muac" className="block font-semibold text-slate-700 mb-1.5">Upper-arm size, MUAC (cm)</label>
        <input id="cd-muac" type="number" inputMode="decimal" step="0.1" min="8" max="25" required
          value={muac} onChange={(e) => setMuac(e.target.value)} className={inputCls} placeholder="e.g. 14.5" />
        <p className="mt-1 text-[11px] text-slate-500">
          Wrap a soft tape around the middle of the left upper arm, halfway between shoulder and elbow. Your
          anganwadi worker or doctor can measure it too.
        </p>
      </div>

      <div>
        <label className="block font-semibold text-slate-700 mb-1.5">Weight over the last few months</label>
        <div className="grid grid-cols-3 gap-2">
          {TRENDS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={trend === t.value}
              title={t.hint}
              onClick={() => setTrend(t.value)}
              className={`py-2.5 px-1 rounded-xl border font-semibold ${
                trend === t.value ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="text-rose-700 bg-rose-50 p-2.5 rounded-xl" role="alert">{error}</div>}

      <button
        type="submit"
        disabled={busy}
        className="w-full flex items-center justify-center gap-2 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-2xl shadow-sm disabled:opacity-50"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {submitLabel}
      </button>
    </form>
  );
};
