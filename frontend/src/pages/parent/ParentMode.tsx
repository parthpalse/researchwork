import React, { useState } from 'react';
import { AssessResponse, ChildInput, ChildListItem, IntakeResponse, MealEntry, MealLogRecord, MealSlot } from '../../lib/types';
import { SLOT_INFO, slotForTime, localDay } from '../../lib/intake';
import { childAvatar, childName } from '../../lib/kid';
import { TodayIntake } from '../../components/TodayIntake';
import { WeekChart } from '../../components/WeekChart';
import { RiskBadge } from '../../components/RiskBadge';
import { ChildDetailsForm } from '../../components/ChildDetailsForm';
import { MealLogger } from '../MealLogger';
import {
  CalendarCheck, PlusCircle, TrendingUp, Stethoscope, Smile, ChevronDown, Trash2, Plus, LogOut, KeyRound,
  HeartHandshake, Sparkles, Salad, HeartPulse, Loader2, Ruler,
} from 'lucide-react';

type Tab = 'today' | 'add' | 'growth';

interface ParentModeProps {
  email: string | null;
  child: ChildInput;
  siblings: ChildListItem[];
  intake: IntakeResponse | null;
  assessment: AssessResponse | null;
  mealLogs: MealLogRecord[];
  todayIso: string;
  onSwitchChild: (childId: string) => void;
  onAddChild: () => void;
  onKidMode: () => void;
  onClinic: () => void;
  onSignOut: () => void;
  onChangePin: () => void;
  onSaveMeals: (meals: MealEntry[], slot: MealSlot) => Promise<void>;
  onDeleteLog: (logId: number) => Promise<void>;
  onSaveDetails: (child: ChildInput) => Promise<void>;
  onRunCheck: () => Promise<void>;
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

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'today', label: 'Today', icon: <CalendarCheck className="w-5 h-5" /> },
  { id: 'add', label: 'Add food', icon: <PlusCircle className="w-5 h-5" /> },
  { id: 'growth', label: 'Growth', icon: <TrendingUp className="w-5 h-5" /> },
];

export const ParentMode: React.FC<ParentModeProps> = (props) => {
  const { child, siblings, intake, assessment, mealLogs, todayIso } = props;
  const [tab, setTab] = useState<Tab>('today');
  const [menuOpen, setMenuOpen] = useState(false);
  const [draft, setDraft] = useState<MealEntry[]>([]);
  const [slot, setSlot] = useState<MealSlot>(() => slotForTime());
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<'check' | 'details' | null>(null);
  const [editDetails, setEditDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = childName(child);

  const go = (t: Tab) => {
    setTab(t);
    setError(null);
    window.scrollTo({ top: 0 });
  };

  const saveMeals = async () => {
    setSaving(true);
    setError(null);
    try {
      await props.onSaveMeals(draft, slot);
      setDraft([]);
      setSavedNote(`Saved to ${SLOT_INFO[slot].label}. See it under Today.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const runCheck = async () => {
    setBusy('check');
    setError(null);
    try {
      await props.onRunCheck();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not run the check.');
    } finally {
      setBusy(null);
    }
  };

  const saveDetails = async (data: ChildInput) => {
    setBusy('details');
    setError(null);
    try {
      await props.onSaveDetails(data);
      setEditDetails(false);
      await props.onRunCheck(); // new measurements -> fresh growth check
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the details.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (log: MealLogRecord) => {
    if (!window.confirm(`Remove "${log.meals.map((m) => m.dish_name).join(', ')}" from ${name}'s day?`)) return;
    try {
      await props.onDeleteLog(log.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove it.');
    }
  };

  const todaysLogs = mealLogs.filter((l) => l.log_date === todayIso);
  const trace = assessment?.trace;
  const dietary = trace?.dietary_risk;
  const foodNotes = [
    ...(dietary?.nutrient_gaps || []).map((f) => `A little more ${word(f)} would help.`),
    ...(dietary?.excess_nutrients || []).map((f) => `Try a little less ${word(f)}.`),
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header: whose day it is + the two other modes */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <button onClick={() => setMenuOpen(true)} className="flex items-center gap-2 min-w-0 rounded-xl px-1.5 py-1 hover:bg-slate-50" aria-label="Switch child and account">
            <span className="w-10 h-10 shrink-0 rounded-full bg-amber-50 text-2xl flex items-center justify-center" aria-hidden>{childAvatar(child)}</span>
            <span className="min-w-0 text-left">
              <span className="block font-bold text-sm text-slate-900 truncate">{name}</span>
              <span className="block text-[11px] text-slate-500 truncate">Parent mode · {Math.floor(child.age_months / 12)} y</span>
            </span>
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={props.onClinic} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200">
              <Stethoscope className="w-4 h-4" /> <span>Clinic</span>
            </button>
            <button onClick={props.onKidMode} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-amber-500 hover:bg-amber-600">
              <Smile className="w-4 h-4" /> <span>Kid mode</span>
            </button>
          </div>
        </div>
        {/* Tabs on larger screens */}
        <nav className="hidden sm:flex max-w-3xl mx-auto px-4 gap-1 pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${tab === t.id ? 'bg-emerald-50 text-emerald-800' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 pt-4 pb-28 sm:pb-10 space-y-5">
        {error && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-100 p-3 rounded-xl">{error}</div>}

        {tab === 'today' && (
          <>
            {intake ? <TodayIntake intake={intake} childLabel={name} /> : <Spinner />}

            {/* What was logged today, by whom, with undo */}
            <section className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-slate-800">Today's entries</h3>
                <button onClick={() => go('add')} className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <Plus className="w-4 h-4" /> Add food
                </button>
              </div>
              {todaysLogs.length === 0 ? (
                <p className="text-xs text-slate-400">Nothing logged yet today. {name} can add food in kid mode, or you can add it here.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {todaysLogs.map((log) => {
                    const s = SLOT_INFO[log.meal_slot ?? 'other'];
                    return (
                      <div key={log.id} className="py-2.5 flex items-start gap-3 text-xs">
                        <span className="text-xl" aria-hidden>{s.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-slate-800">
                            {s.label}
                            {log.source === 'child' && (
                              <span className="ml-2 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-semibold">
                                added by {name} {childAvatar(child)}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 text-[11px]">
                            {log.meals.map((m) => `${m.dish_name} (${Math.round(m.servings * m.serving_size_g)} g)`).join(', ')}
                          </div>
                        </div>
                        <span className="text-slate-400 whitespace-nowrap">
                          {log.nutrient_summary ? `${Math.round(log.nutrient_summary.total_energy_kcal)} kcal` : ''}
                        </span>
                        <button onClick={() => remove(log)} className="p-1 text-slate-300 hover:text-rose-500" aria-label="Remove entry">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {intake && <WeekChart intake={intake} todayIso={todayIso} />}

            {/* Growth at a glance */}
            <button onClick={() => go('growth')} className="w-full text-left bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400">Growth check{trace ? ` · ${localDay(trace.timestamp)}` : ''}</div>
                <div className="mt-1">{trace ? <RiskBadge level={trace.final_risk_level} /> : <span className="text-sm text-slate-600">Not checked yet</span>}</div>
              </div>
              <TrendingUp className="w-5 h-5 text-emerald-600" />
            </button>
          </>
        )}

        {tab === 'add' && (
          <MealLogger
            ageMonths={child.age_months}
            meals={draft}
            onMealsChange={(m) => {
              setDraft(m);
              setSavedNote(null);
            }}
            mealSlot={slot}
            onMealSlotChange={setSlot}
            onSaveMeals={saveMeals}
            saving={saving}
            savedNote={savedNote}
          />
        )}

        {tab === 'growth' && (
          <>
            {trace && assessment ? (
              <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-5">
                <div>
                  <div className="text-xs text-slate-400">Growth check · {localDay(trace.timestamp)}</div>
                  <div className="mt-1.5"><RiskBadge level={trace.final_risk_level} /></div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                    <HeartHandshake className="w-5 h-5 text-emerald-600" /> What this means
                  </div>
                  <p className="text-slate-600 text-sm leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    {assessment.explanation.parent_message}
                  </p>
                </div>
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                    <Sparkles className="w-5 h-5 text-amber-600" /> A small step for today
                  </div>
                  <p className="text-amber-800 text-xs leading-relaxed">{assessment.explanation.suggested_next_step}</p>
                </div>
                {dietary && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                      <Salad className="w-5 h-5 text-emerald-600" /> From the meals that day
                    </div>
                    {foodNotes.length ? (
                      <ul className="space-y-1.5">
                        {foodNotes.map((n) => (
                          <li key={n} className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">{n}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-600 bg-emerald-50/60 border border-emerald-100 rounded-xl px-3 py-2">The meals looked well balanced.</p>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 text-center text-sm text-slate-600">
                No growth check yet. Run one below.
              </section>
            )}

            <section className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-3">
              <h3 className="font-semibold text-sm text-slate-800">Run a new check</h3>
              <p className="text-xs text-slate-500">
                Uses {name}'s measurements (height {child.height_cm} cm, weight {child.weight_kg} kg, arm {child.muac_cm} cm)
                and everything eaten today. Update the measurements first if they have changed.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={runCheck}
                  disabled={busy !== null}
                  className="flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-sm font-semibold disabled:opacity-50"
                >
                  {busy === 'check' ? <Loader2 className="w-4 h-4 animate-spin" /> : <HeartPulse className="w-4 h-4" />} Check now
                </button>
                <button
                  onClick={() => setEditDetails((v) => !v)}
                  className="flex items-center justify-center gap-2 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl text-sm font-semibold"
                >
                  <Ruler className="w-4 h-4" /> Update measurements
                </button>
              </div>
              {editDetails && (
                <div className="pt-3 border-t border-slate-100">
                  <ChildDetailsForm initial={child} onSubmit={saveDetails} busy={busy === 'details'} submitLabel="Save & check" />
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Tabs on phones */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${tab === t.id ? 'text-emerald-700' : 'text-slate-500'}`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Children + account */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/40 flex items-end sm:items-center justify-center p-3" onClick={() => setMenuOpen(false)}>
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 space-y-4" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Children and account">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Children</div>
              {siblings.map((c) => (
                <button
                  key={c.child_id}
                  onClick={() => {
                    setMenuOpen(false);
                    props.onSwitchChild(c.child_id);
                  }}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl text-left ${c.child_id === child.child_id ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
                >
                  <span className="text-2xl" aria-hidden>{childAvatar(c)}</span>
                  <span className="flex-1 text-sm font-semibold text-slate-800">{childName(c, c.child_id)}</span>
                  <span className="text-[11px] text-slate-400">{(c.age_months / 12).toFixed(1)} y</span>
                </button>
              ))}
              <button
                onClick={() => {
                  setMenuOpen(false);
                  props.onAddChild();
                }}
                className="w-full flex items-center gap-3 p-2 rounded-xl text-left text-emerald-700 font-semibold text-sm hover:bg-emerald-50"
              >
                <Plus className="w-5 h-5" /> Add a child
              </button>
            </div>
            <div className="border-t border-slate-100 pt-3 space-y-1">
              <div className="text-[11px] text-slate-400 px-2">{props.email}</div>
              <button onClick={() => { setMenuOpen(false); props.onChangePin(); }} className="w-full flex items-center gap-3 p-2 rounded-xl text-sm text-slate-700 hover:bg-slate-50">
                <KeyRound className="w-4 h-4" /> Change parent PIN
              </button>
              <button onClick={props.onSignOut} className="w-full flex items-center gap-3 p-2 rounded-xl text-sm text-slate-700 hover:bg-slate-50">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Spinner = () => (
  <div className="bg-white p-6 rounded-3xl border border-slate-100 flex justify-center">
    <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
  </div>
);
