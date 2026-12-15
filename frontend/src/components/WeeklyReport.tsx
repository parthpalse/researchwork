import React from 'react';
import { IntakeResponse } from '../lib/types';
import { formatAmount, longDay, nutrientWord } from '../lib/intake';
import { ideaFor, summarizeWeek } from '../lib/report';
import { ClipboardCheck, Printer } from 'lucide-react';

interface WeeklyReportProps {
  intake: IntakeResponse;
  childLabel: string;
  onPrint?: () => void; // shows a "Print / save PDF" button
}

// The last 7 days in one card: how many days each need was met, and what to work on
export const WeeklyReport: React.FC<WeeklyReportProps> = ({ intake, childLabel, onPrint }) => {
  const week = summarizeWeek(intake, childLabel);
  const first = intake.days[0]?.date;
  const last = intake.days[intake.days.length - 1]?.date;

  return (
    <section className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-4 print:shadow-none print:border-slate-300 break-inside-avoid">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-emerald-600" />
          <div>
            <h3 className="font-semibold text-sm text-slate-800">Weekly report</h3>
            <div className="text-[11px] text-slate-400">
              {first && last ? `${longDay(first)} – ${longDay(last)}` : ''} · {week.daysLogged} of {week.days} days logged
            </div>
          </div>
        </div>
        {onPrint && (
          <button onClick={onPrint} className="print:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200">
            <Printer className="w-4 h-4" /> Print / PDF
          </button>
        )}
      </div>

      <p className="text-sm text-slate-700 leading-relaxed">{week.headline}</p>

      {week.daysLogged > 0 && (
        <>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400">
                <th className="font-medium py-1.5">Nutrient</th>
                <th className="font-medium py-1.5 text-right">Daily average</th>
                <th className="font-medium py-1.5 text-right">Days met</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {week.nutrients.map((x) => {
                const metShare = x.okDays / week.daysLogged;
                const tone = metShare >= 0.7 ? 'text-emerald-700' : metShare >= 0.4 ? 'text-amber-700' : 'text-rose-700';
                return (
                  <tr key={x.key}>
                    <td className="py-2 font-medium text-slate-700">
                      {x.label}
                      {x.kind === 'limit' && <span className="text-slate-400 font-normal"> (limit)</span>}
                    </td>
                    <td className="py-2 text-right tabular-nums text-slate-600">
                      {formatAmount(x.averageAmount, x.unit)} <span className="text-slate-400">({Math.round(x.averagePct)}%)</span>
                    </td>
                    <td className={`py-2 text-right tabular-nums font-semibold ${tone}`}>
                      {x.okDays} / {week.daysLogged}
                      <span className="sr-only">{x.kind === 'limit' ? ' days within the limit' : ' days on track'}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-amber-900">To work on next week</div>
              {week.focus.length ? (
                <ul className="space-y-1 text-xs text-amber-900">
                  {week.focus.map((f) => (
                    <li key={f.key}>
                      <b className="capitalize">{nutrientWord(f.key, f.label)}</b>: low on {f.lowDays} of {week.daysLogged} days. Add {ideaFor(f.key)}.
                    </li>
                  ))}
                  {week.sugarOverDays > 0 && <li>Added sugar was over the limit on {week.sugarOverDays} day{week.sugarOverDays > 1 ? 's' : ''}.</li>}
                </ul>
              ) : (
                <p className="text-xs text-amber-900">
                  Nothing stands out. Keep the same variety{week.sugarOverDays > 0 ? `, with fewer sweets (over the limit on ${week.sugarOverDays} day${week.sugarOverDays > 1 ? 's' : ''})` : ''}.
                </p>
              )}
            </div>
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-emerald-900">Going well</div>
              <p className="text-xs text-emerald-900">
                {week.strong.length
                  ? `${week.strong.map((s) => nutrientWord(s.key, s.label)).join(', ')}: on track on most days.`
                  : 'Log a few more days to see what is going well.'}
              </p>
            </div>
          </div>
        </>
      )}
      <p className="text-[10px] text-slate-400">
        Days met = days the total reached {intake.status_bands.low_below_pct}% or more of the ICMR 2020 daily need (or stayed within the
        limit). Averages count logged days only.
      </p>
    </section>
  );
};
