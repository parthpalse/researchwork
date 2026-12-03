import React from 'react';
import { IntakeAmount, IntakeResponse } from '../lib/types';
import { SLOT_INFO, formatAmount, longDay } from '../lib/intake';
import { Table2 } from 'lucide-react';

interface IntakeTableProps {
  intake: IntakeResponse;
}

// Marker + word so status never relies on colour alone
const STATUS_MARK: Record<string, { mark: string; cls: string; word: string }> = {
  low: { mark: '▼', cls: 'text-amber-700', word: 'below' },
  good: { mark: '', cls: 'text-slate-700', word: 'adequate' },
  high: { mark: '▲', cls: 'text-sky-700', word: 'above' },
  ok: { mark: '', cls: 'text-slate-700', word: 'within limit' },
  over: { mark: '▲', cls: 'text-amber-700', word: 'over limit' },
};

const Cell: React.FC<{ value: IntakeAmount | undefined; unit: string }> = ({ value, unit }) => {
  if (!value) return <td className="px-2 py-2 text-right text-slate-300">—</td>;
  const s = STATUS_MARK[value.status];
  return (
    <td className={`px-2 py-2 text-right tabular-nums whitespace-nowrap ${s.cls}`} title={`${value.pct}% of RDA, ${s.word}`}>
      <div>{s.mark && <span aria-hidden className="text-[9px] mr-0.5">{s.mark}</span>}{formatAmount(value.amount, unit)}</div>
      <div className="text-[10px] text-slate-400">{value.pct}%</div>
    </td>
  );
};

export const IntakeTable: React.FC<IntakeTableProps> = ({ intake }) => {
  const keys = Object.keys(intake.targets);
  const days = [...intake.days].reverse(); // newest first
  const { low_below_pct, high_above_pct } = intake.status_bands;

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
          <Table2 className="w-4 h-4 text-emerald-600" />
          Daily Intake vs ICMR RDA ({intake.age_group.replace('age_', '').replace('_', '–')} y)
        </div>
        <span className="text-[11px] text-slate-500">
          {intake.period.days_logged}/{intake.period.days} days logged
        </span>
      </div>

      <div className="overflow-x-auto -mx-5 px-5">
        <table className="w-full text-xs border-collapse min-w-[640px]">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200">
              <th className="text-left font-semibold px-2 py-2">Day</th>
              {keys.map((k) => (
                <th key={k} className="text-right font-semibold px-2 py-2 whitespace-nowrap">
                  {intake.targets[k].label}
                  {intake.targets[k].kind === 'limit' && ' (max)'}
                </th>
              ))}
            </tr>
            <tr className="text-[10px] text-slate-500 border-b border-slate-100 bg-slate-50/70">
              <td className="px-2 py-1.5 font-medium">RDA / day</td>
              {keys.map((k) => (
                <td key={k} className="px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                  {formatAmount(intake.targets[k].target, intake.targets[k].unit)}
                </td>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {intake.period.average && (
              <tr className="bg-emerald-50/40 font-semibold">
                <td className="px-2 py-2 text-slate-700 whitespace-nowrap">Average (logged days)</td>
                {keys.map((k) => (
                  <Cell key={k} value={intake.period.average![k]} unit={intake.targets[k].unit} />
                ))}
              </tr>
            )}
            {days.map((d) => (
              <tr key={d.date} className={d.logged ? '' : 'text-slate-300'}>
                <td className="px-2 py-2 align-top">
                  <div className="font-medium text-slate-700 whitespace-nowrap">{longDay(d.date)}</div>
                  {d.logged && (
                    <div className="text-[10px] text-slate-400 whitespace-nowrap">
                      {Object.entries(d.slots)
                        .filter(([, dishes]) => dishes.length > 0)
                        .map(([slot]) => SLOT_INFO[slot as keyof typeof SLOT_INFO]?.label ?? slot)
                        .join(' · ')}
                    </div>
                  )}
                </td>
                {d.logged ? (
                  keys.map((k) => <Cell key={k} value={d.nutrients[k]} unit={intake.targets[k].unit} />)
                ) : (
                  <td colSpan={keys.length} className="px-2 py-2 text-[11px] text-slate-400">No meals logged</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[10px] text-slate-400">
        ▼ below {low_below_pct}% of RDA · ▲ above {high_above_pct}% (needs) or over the limit (sugar). Percent = share of the
        daily RDA. Today may be incomplete. Values are estimates from the Indian dishes dataset and logged portions.
      </p>
    </div>
  );
};
