import React, { useEffect, useState } from 'react';
import { ChildListItem, ChildOverview, IntakeResponse, Me } from '../../lib/types';
import { getChildOverview, getIntake, listChildren } from '../../lib/api';
import { childAvatar, childName } from '../../lib/kid';
import { localDateISO } from '../../lib/intake';
import { RiskBadge } from '../../components/RiskBadge';
import { ClinicSummary } from './ClinicSummary';
import { Stethoscope, Search, LogOut, Loader2, ChevronRight } from 'lucide-react';

interface ClinicianAppProps {
  me: Me;
  onSignOut: () => void;
}

// Doctor accounts: every child, newest first, highest attention needed easy to spot
export const ClinicianApp: React.FC<ClinicianAppProps> = ({ me, onSignOut }) => {
  const [patients, setPatients] = useState<ChildListItem[] | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<{ overview: ChildOverview; intake: IntakeResponse | null } | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listChildren()
      .then(setPatients)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load patients.'));
  }, []);

  const openPatient = async (childId: string) => {
    setLoadingId(childId);
    setError(null);
    try {
      const overview = await getChildOverview(childId);
      setOpen({ overview, intake: null });
      window.scrollTo({ top: 0 });
      getIntake(childId, localDateISO())
        .then((intake) => setOpen((o) => (o && o.overview.child.child_id === childId ? { ...o, intake } : o)))
        .catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this patient.');
    } finally {
      setLoadingId(null);
    }
  };

  if (open) {
    return (
      <ClinicSummary
        key={open.overview.child.child_id}
        child={open.overview.child}
        assessment={open.overview.latest_assessment}
        mealLogs={open.overview.meal_logs}
        intake={open.intake}
        canOverride
        backLabel="Patients"
        onBack={() => setOpen(null)}
      />
    );
  }

  const q = query.trim().toLowerCase();
  const shown = (patients ?? []).filter(
    (p) => !q || p.child_id.toLowerCase().includes(q) || (p.nickname ?? '').toLowerCase().includes(q)
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white pt-[env(safe-area-inset-top)]">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-slate-800 rounded-xl text-emerald-400">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold">Clinic</div>
              <div className="text-[11px] text-slate-400 truncate">{me.email}</div>
            </div>
          </div>
          <button onClick={onSignOut} className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-semibold">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or ID"
            className="w-full pl-9 pr-3 py-3 text-sm bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>

        {error && <div className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl">{error}</div>}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
          {patients === null ? (
            <div className="p-6 flex justify-center">
              <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
            </div>
          ) : shown.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">{patients.length ? 'No patient matches this search.' : 'No children have been added yet.'}</p>
          ) : (
            shown.map((p) => (
              <button key={p.child_id} onClick={() => openPatient(p.child_id)} className="w-full flex items-center gap-3 p-4 text-left hover:bg-slate-50">
                <span className="text-2xl" aria-hidden>{childAvatar(p)}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-800 truncate">{childName(p, p.child_id)}</div>
                  <div className="text-[11px] text-slate-400">
                    {p.child_id} · {(p.age_months / 12).toFixed(1)} y · {p.sex === 'M' ? 'Boy' : 'Girl'}
                  </div>
                </div>
                {p.latest_risk ? <RiskBadge level={p.latest_risk} showIcon={false} /> : <span className="text-[11px] text-slate-400">Not assessed</span>}
                {loadingId === p.child_id ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-300" />}
              </button>
            ))
          )}
        </div>
      </main>
    </div>
  );
};
