import React, { useEffect, useRef, useState } from 'react';
import { ChildInput, ChildListItem, ChildOverview, IntakeResponse, LogSource, Me, MealEntry, MealSlot } from './lib/types';
import { assessChild, createDemoChild, deleteChild, deleteMealLog, getChildOverview, getIntake, listChildren, logMeals, saveChild } from './lib/api';
import { localDateISO, slotForTime } from './lib/intake';
import { checkPin, clearPin, hasPin, savePin } from './lib/pin';
import { childAvatar, childName } from './lib/kid';
import { KID_TEXT, Lang, loadLang, saveLang } from './lib/i18n';
import { ReminderSettings, dueSlot, loadReminders, saveReminders, scheduleNotifications } from './lib/reminders';
import { Onboarding } from './pages/Onboarding';
import { KidHome } from './pages/kid/KidHome';
import { KidAddFood, KidStart } from './pages/kid/KidAddFood';
import { ParentMode } from './pages/parent/ParentMode';
import { ClinicSummary } from './pages/clinic/ClinicSummary';
import { ClinicianApp } from './pages/clinic/ClinicianApp';
import { PinPad } from './components/PinPad';
import { Loader2 } from 'lucide-react';

interface AppProps {
  me: Me;
  onSignOut: () => void;
}

// Doctors get the clinic; families get kid mode first, parent mode behind a PIN, clinic inside parent mode
export const App: React.FC<AppProps> = ({ me, onSignOut }) =>
  me.role === 'clinician' ? <ClinicianApp me={me} onSignOut={onSignOut} /> : <FamilyApp me={me} onSignOut={onSignOut} />;

type Mode = 'kid' | 'parent' | 'clinic';
type Screen = null | 'onboarding' | 'add-child' | 'set-pin' | 'change-pin' | 'gate';

// Parent or clinic mode left open in the background goes back to kid mode after this long
const AUTO_LOCK_MS = 3 * 60 * 1000;
const activeChildKey = (userId: string) => `nutriscan:lastChildId:${userId}`;

function readStored(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}
function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage blocked: the app still works, it just won't remember the child
  }
}

const FullScreenSpinner = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
  </div>
);

const FamilyApp: React.FC<AppProps> = ({ me, onSignOut }) => {
  const [children, setChildren] = useState<ChildListItem[] | null>(null);
  const [overview, setOverview] = useState<ChildOverview | null>(null);
  const [intake, setIntake] = useState<IntakeResponse | null>(null);
  const [todayIso, setTodayIso] = useState(localDateISO());
  const [mode, setMode] = useState<Mode>('kid'); // always opens in kid mode
  const [screen, setScreen] = useState<Screen>(null);
  const [kidFlow, setKidFlow] = useState<KidStart | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const hiddenAt = useRef<number | null>(null);
  const [lang, setLang] = useState<Lang>(() => loadLang(me.user_id));
  const [reminders, setReminders] = useState<ReminderSettings>(() => loadReminders(me.user_id));
  const [clock, setClock] = useState(() => Date.now()); // re-checks meal reminders every minute

  const child = overview?.child ?? null;
  const childId = child?.child_id ?? '';

  const refreshIntake = async (id: string) => {
    const today = localDateISO();
    setTodayIso(today);
    const data = await getIntake(id, today);
    setIntake(data);
    return data;
  };

  const loadChild = async (id: string) => {
    setIntake(null);
    const [ov] = await Promise.all([getChildOverview(id), refreshIntake(id)]);
    setOverview(ov);
    writeStored(activeChildKey(me.user_id), id);
  };

  const refreshChildren = async () => {
    const list = await listChildren();
    setChildren(list);
    return list;
  };

  // Start: no child yet -> setup; otherwise open the last child in kid mode
  useEffect(() => {
    refreshChildren()
      .then(async (list) => {
        if (list.length === 0) {
          setScreen('onboarding');
          return;
        }
        const remembered = readStored(activeChildKey(me.user_id));
        const id = list.some((c) => c.child_id === remembered) ? remembered : list[0].child_id;
        await loadChild(id);
        if (!hasPin(me.user_id)) setScreen('set-pin'); // new device
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load your family.'));
  }, [me.user_id]);

  // Back from the background: lock parent/clinic mode if it was away too long, and refresh today
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
        return;
      }
      if (hiddenAt.current && Date.now() - hiddenAt.current > AUTO_LOCK_MS) {
        setMode('kid');
        setScreen((s) => (s === 'change-pin' ? null : s));
      }
      hiddenAt.current = null;
      if (childId) refreshIntake(childId).catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [childId]);

  useEffect(() => {
    const id = window.setInterval(() => setClock(Date.now()), 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  // While the app is open: a notification at each remaining meal time today (if allowed)
  const kidLabel = childName(child, 'your child');
  useEffect(
    () => scheduleNotifications(reminders, (slot) => `${kidLabel}: ${KID_TEXT[lang].reminder(slot)}`),
    [reminders, lang, kidLabel]
  );

  const changeLang = (l: Lang) => {
    setLang(l);
    saveLang(me.user_id, l);
  };

  const changeReminders = (r: ReminderSettings) => {
    setReminders(r);
    saveReminders(me.user_id, r);
  };

  // A sample child with a week of meals and a first growth check, for demos
  const addSample = async () => {
    const today = localDateISO();
    const sample = await createDemoChild(today);
    const day = await getIntake(sample.child_id, today);
    await assessChild(sample, day.today.nutrient_summary).catch(() => {});
    await refreshChildren();
    await loadChild(sample.child_id);
  };

  const removeChild = async () => {
    await deleteChild(childId);
    const list = await refreshChildren();
    if (list.length === 0) {
      setOverview(null);
      setIntake(null);
      setMode('kid');
      setScreen('onboarding');
      return;
    }
    await loadChild(list[0].child_id);
  };

  const switchChild = async (id: string) => {
    if (id === childId) return;
    setError(null);
    try {
      await loadChild(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this child.');
    }
  };

  const saveMeals = async (meals: MealEntry[], slot: MealSlot, source: LogSource) => {
    await logMeals(childId, meals, localDateISO(), slot, source);
    const [ov, day] = await Promise.all([getChildOverview(childId), refreshIntake(childId)]);
    setOverview(ov);
    return day;
  };

  const deleteLog = async (logId: number) => {
    await deleteMealLog(logId);
    const [ov] = await Promise.all([getChildOverview(childId), refreshIntake(childId)]);
    setOverview(ov);
  };

  const saveDetails = async (data: ChildInput) => {
    await saveChild(data);
    setOverview((o) => (o ? { ...o, child: data } : o));
    await Promise.all([refreshChildren(), refreshIntake(childId)]); // age may change the targets
  };

  // Growth check: measurements + everything eaten today
  const runCheck = async () => {
    if (!child) return;
    const day = await refreshIntake(childId);
    await assessChild(child, day.today.nutrient_summary);
    setOverview(await getChildOverview(childId));
    refreshChildren().catch(() => {});
  };

  const finishSetup = async (c: ChildInput) => {
    setScreen(null);
    await refreshChildren();
    await loadChild(c.child_id);
    setMode('kid');
  };

  // ---------- screens ----------

  if (error && !overview) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 text-center">
        <div className="space-y-3">
          <p className="text-sm text-rose-700">{error}</p>
          <button onClick={() => window.location.reload()} className="text-xs font-semibold text-emerald-700">Try again</button>
        </div>
      </div>
    );
  }

  if (screen === 'onboarding' || screen === 'add-child') {
    return (
      <Onboarding
        userId={me.user_id}
        firstTime={screen === 'onboarding'}
        needsPin={!hasPin(me.user_id)}
        onCancel={screen === 'add-child' ? () => setScreen(null) : undefined}
        onDone={finishSetup}
        onSample={async () => {
          await addSample();
          setMode('kid');
          setScreen(hasPin(me.user_id) ? null : 'set-pin');
        }}
      />
    );
  }

  if (screen === 'set-pin' || screen === 'change-pin') {
    const confirming = newPin !== '';
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
        <PinPad
          key={confirming ? 'confirm' : 'first'}
          title={confirming ? 'Type the PIN again' : screen === 'set-pin' ? 'Set a parent PIN for this phone' : 'Choose a new parent PIN'}
          subtitle={confirming ? undefined : 'The app opens in kid mode. This 4-digit PIN opens parent mode.'}
          error={gateError}
          onComplete={async (pin) => {
            if (!confirming) {
              setGateError(null);
              setNewPin(pin);
              return;
            }
            if (pin !== newPin) {
              setNewPin('');
              setGateError("The PINs didn't match. Choose a new one.");
              return false;
            }
            await savePin(me.user_id, pin);
            setNewPin('');
            setGateError(null);
            setScreen(null);
          }}
          footer={
            screen === 'change-pin' && (
              <button onClick={() => { setNewPin(''); setScreen(null); }} className="text-xs font-semibold text-slate-500">
                Cancel
              </button>
            )
          }
        />
      </div>
    );
  }

  if (!overview || !child || children === null) return <FullScreenSpinner />;

  if (mode === 'clinic') {
    return (
      <ClinicSummary
        key={childId}
        child={child}
        assessment={overview.latest_assessment}
        mealLogs={overview.meal_logs}
        intake={intake}
        canOverride={false}
        backLabel="Parent mode"
        onBack={() => setMode('parent')}
      />
    );
  }

  if (mode === 'parent') {
    return (
      <ParentMode
        key={childId}
        email={me.email}
        child={child}
        siblings={children}
        intake={intake}
        assessment={overview.latest_assessment}
        mealLogs={overview.meal_logs}
        todayIso={todayIso}
        onSwitchChild={switchChild}
        onAddChild={() => setScreen('add-child')}
        onKidMode={() => setMode('kid')}
        onClinic={() => {
          setMode('clinic');
          window.scrollTo({ top: 0 });
        }}
        onSignOut={onSignOut}
        onChangePin={() => setScreen('change-pin')}
        onSaveMeals={async (meals, slot) => {
          await saveMeals(meals, slot, 'parent');
        }}
        onDeleteLog={deleteLog}
        onSaveDetails={saveDetails}
        onRunCheck={runCheck}
        lang={lang}
        onLangChange={changeLang}
        reminders={reminders}
        onRemindersChange={changeReminders}
        onAddSample={addSample}
        onDeleteChild={removeChild}
      />
    );
  }

  // Kid mode (default)
  const kidName = childName(child, 'superstar');
  return (
    <>
      <KidHome
        name={kidName}
        avatar={childAvatar(child)}
        lang={lang}
        intake={intake}
        dueSlot={intake && !kidFlow ? dueSlot(reminders, intake.today, new Date(clock)) : null}
        siblings={children}
        activeChildId={childId}
        onSwitchChild={switchChild}
        onSnapPhoto={(file) => setKidFlow({ kind: 'photo', file })}
        onPickFood={() => setKidFlow({ kind: 'pick' })}
        onGrownUps={() => {
          setGateError(null);
          setScreen('gate');
        }}
      />
      {kidFlow && intake && (
        <KidAddFood
          start={kidFlow}
          name={kidName}
          avatar={childAvatar(child)}
          lang={lang}
          ageMonths={child.age_months}
          intake={intake}
          onLog={(meals) => saveMeals(meals, slotForTime(), 'child')}
          onClose={() => setKidFlow(null)}
        />
      )}
      {screen === 'gate' && (
        <div className="fixed inset-0 z-50 bg-slate-50/95 backdrop-blur flex items-center justify-center px-4 py-10">
          <PinPad
            title="Grown-ups only"
            subtitle="Enter the parent PIN to open parent mode."
            error={gateError}
            onComplete={async (pin) => {
              if (await checkPin(me.user_id, pin)) {
                setScreen(null);
                setMode('parent');
                window.scrollTo({ top: 0 });
                return true;
              }
              setGateError('That PIN is not right.');
              return false;
            }}
            footer={
              <div className="flex flex-col items-center gap-3">
                <button onClick={() => setScreen(null)} className="px-5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm font-semibold text-slate-700">
                  Back to {kidName}'s screen
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Forgot the PIN? You will be signed out. Sign in again with your email and password to set a new PIN.')) {
                      clearPin(me.user_id);
                      onSignOut();
                    }
                  }}
                  className="text-xs font-semibold text-slate-400"
                >
                  Forgot PIN?
                </button>
              </div>
            }
          />
        </div>
      )}
    </>
  );
};
