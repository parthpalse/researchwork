import React, { useState } from 'react';
import { IntakeResponse } from '../lib/types';
import { formatAmount, longDay, shortDay } from '../lib/intake';
import { BarChart3 } from 'lucide-react';

interface WeekChartProps {
  intake: IntakeResponse;
  todayIso: string;
}

const CHOICES = ['energy', 'protein', 'iron', 'calcium'] as const;
const MAX_PCT = 150; // bars above this are clipped (the tooltip still shows the real value)
const PLOT_H = 140;

// One series: % of the day's need, per day. The dashed line is 100 % (the day's need).
export const WeekChart: React.FC<WeekChartProps> = ({ intake, todayIso }) => {
  const [nutrient, setNutrient] = useState<string>('energy');
  const [active, setActive] = useState<number | null>(null);
  const target = intake.targets[nutrient];
  const days = intake.days;
  const y = (pct: number) => PLOT_H - (Math.min(pct, MAX_PCT) / MAX_PCT) * PLOT_H;
  const activeDay = active !== null ? days[active] : null;

  return (
    <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-emerald-600" />
          <h3 className="font-semibold text-sm text-slate-800">
            {target?.label ?? 'Energy'} over the last {days.length} days
          </h3>
        </div>
        <div className="inline-flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold" role="tablist" aria-label="Nutrient">
          {CHOICES.filter((c) => intake.targets[c]).map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={nutrient === c}
              onClick={() => setNutrient(c)}
              className={`px-2.5 py-1 rounded-lg ${nutrient === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
            >
              {intake.targets[c].label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        {/* Tooltip for the hovered / tapped day */}
        <div className="h-9 text-[11px] text-slate-600" aria-live="polite">
          {activeDay ? (
            activeDay.logged ? (
              <span>
                <strong className="text-slate-800">{longDay(activeDay.date)}:</strong>{' '}
                {formatAmount(activeDay.nutrients[nutrient].amount, target.unit)} of{' '}
                {formatAmount(target.target, target.unit)} ({activeDay.nutrients[nutrient].pct}%)
              </span>
            ) : (
              <span><strong className="text-slate-800">{longDay(activeDay.date)}:</strong> nothing logged</span>
            )
          ) : (
            <span className="text-slate-400">Tap or hover a day for details.</span>
          )}
        </div>

        <div className="flex">
          {/* Y axis labels */}
          <div className="relative w-9 shrink-0 text-[10px] text-slate-400 tabular-nums" style={{ height: PLOT_H }}>
            {[0, 50, 100, 150].map((p) => (
              <span key={p} className="absolute right-1.5 -translate-y-1/2" style={{ top: y(p) }}>{p}%</span>
            ))}
          </div>

          <div className="relative flex-1" style={{ height: PLOT_H }}>
            {/* Recessive grid + the 100 % "day's need" line */}
            {[0, 50, 150].map((p) => (
              <div key={p} className="absolute inset-x-0 border-t border-slate-100" style={{ top: y(p) }} />
            ))}
            <div className="absolute inset-x-0 border-t-2 border-dashed border-slate-400" style={{ top: y(100) }} />

            <div className="absolute inset-0 flex items-end gap-[2px]">
              {days.map((d, i) => {
                const pct = d.nutrients[nutrient]?.pct ?? 0;
                const h = PLOT_H - y(pct);
                return (
                  <button
                    key={d.date}
                    className="flex-1 h-full flex items-end justify-center focus:outline-none group"
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    onClick={() => setActive(i)}
                    aria-label={
                      d.logged
                        ? `${longDay(d.date)}: ${pct}% of the day's ${target.label.toLowerCase()} need`
                        : `${longDay(d.date)}: nothing logged`
                    }
                  >
                    {d.logged ? (
                      <div
                        className={`w-full max-w-[28px] rounded-t-[4px] transition-colors ${
                          active === i ? 'bg-emerald-700' : 'bg-emerald-500 group-hover:bg-emerald-600'
                        }`}
                        style={{ height: Math.max(h, 2) }}
                      />
                    ) : (
                      <div className="w-full max-w-[28px] h-[2px] bg-slate-200" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* X axis */}
        <div className="flex pl-9 gap-[2px] mt-1.5">
          {days.map((d) => (
            <span key={d.date} className={`flex-1 text-center text-[10px] ${d.date === todayIso ? 'font-semibold text-slate-700' : 'text-slate-400'}`}>
              {shortDay(d.date, todayIso)}
            </span>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        <span className="inline-block w-4 border-t-2 border-dashed border-slate-400 align-middle mr-1" aria-hidden />
        Dashed line = 100% of the day's need.{' '}
        {intake.period.days_logged === 0
          ? 'No meals logged in this period yet.'
          : `Logged on ${intake.period.days_logged} of ${days.length} days · average ${formatAmount(
              intake.period.average?.[nutrient]?.amount ?? 0,
              target.unit
            )} a day (${intake.period.average?.[nutrient]?.pct ?? 0}% of need).`}
        {intake.period.days_logged > 0 && ' Days with nothing logged are left out of the average.'}
      </p>
    </div>
  );
};
