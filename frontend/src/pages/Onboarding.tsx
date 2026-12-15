import React, { useState } from 'react';
import { ChildInput } from '../lib/types';
import { assessChild, saveChild } from '../lib/api';
import { savePin } from '../lib/pin';
import { AVATARS, DEFAULT_AVATAR } from '../lib/kid';
import { ChildDetailsForm } from '../components/ChildDetailsForm';
import { PinPad } from '../components/PinPad';
import { ArrowLeft, ArrowRight, FlaskConical, HeartPulse, Loader2 } from 'lucide-react';

interface OnboardingProps {
  userId: string;
  firstTime: boolean; // first child on this account: show the welcome
  needsPin: boolean; // no parent PIN on this device yet
  onDone: (child: ChildInput) => void;
  onCancel?: () => void;
  onSample?: () => Promise<void>; // try the app with a sample child and a week of meals
}

type Step = 'welcome' | 'name' | 'details' | 'pin' | 'pin-confirm';

const MODES = [
  { emoji: '🧒', title: 'Kid mode', text: 'Your child snaps or picks their food and earns superpower stars. Opens first.' },
  { emoji: '👩', title: 'Parent mode', text: 'Behind your PIN: what was eaten today, the week, and growth checks.' },
  { emoji: '🩺', title: 'Clinic mode', text: 'Inside parent mode: a full summary and history to show your doctor.' },
];

export const Onboarding: React.FC<OnboardingProps> = ({ userId, firstTime, needsPin, onDone, onCancel, onSample }) => {
  const [step, setStep] = useState<Step>(firstTime ? 'welcome' : 'name');
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR);
  const [saved, setSaved] = useState<ChildInput | null>(null);
  const [firstPin, setFirstPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveDetails = async (data: ChildInput) => {
    setBusy(true);
    setError(null);
    try {
      const child = { ...data, nickname: nickname.trim() || null, avatar };
      await saveChild(child);
      // First growth check from the measurements, in the background (meals come later)
      assessChild(child, null).catch(() => {});
      setSaved(child);
      if (needsPin) setStep('pin');
      else onDone(child);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const stepNumber = { welcome: 0, name: 1, details: 2, pin: 3, 'pin-confirm': 3 }[step];
  const totalSteps = needsPin ? 3 : 2;

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-10">
      <div className="max-w-md mx-auto space-y-6">
        {step !== 'welcome' && (
          <div className="flex items-center gap-3">
            {onCancel && step === 'name' ? (
              <button onClick={onCancel} className="p-2 -ml-2 text-slate-500" aria-label="Cancel">
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : step === 'details' ? (
              <button onClick={() => setStep('name')} className="p-2 -ml-2 text-slate-500" aria-label="Back">
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : null}
            <div className="flex-1 flex gap-1.5" aria-label={`Step ${stepNumber} of ${totalSteps}`}>
              {Array.from({ length: totalSteps }).map((_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i < stepNumber ? 'bg-emerald-500' : 'bg-slate-200'}`} />
              ))}
            </div>
          </div>
        )}

        {step === 'welcome' && (
          <div className="space-y-6 pt-6">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="p-3 bg-emerald-600 text-white rounded-2xl shadow-sm">
                <HeartPulse className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900">Welcome to NutriScan</h1>
              <p className="text-sm text-slate-600">
                See how much your child eats each day, compared with what a child their age needs.
              </p>
            </div>
            <div className="space-y-2.5">
              {MODES.map((m) => (
                <div key={m.title} className="flex gap-3 items-start bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
                  <span className="text-2xl" aria-hidden>{m.emoji}</span>
                  <div>
                    <div className="text-sm font-semibold text-slate-800">{m.title}</div>
                    <div className="text-xs text-slate-500">{m.text}</div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setStep('name')}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-2xl shadow-sm"
            >
              Set up for my child <ArrowRight className="w-4 h-4" />
            </button>
            {onSample && (
              <div className="space-y-2">
                <button
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await onSample();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : 'Could not create the sample child.');
                      setBusy(false);
                    }
                  }}
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-2xl disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />}
                  {busy ? 'Setting up a sample week...' : 'First, try it with a sample child'}
                </button>
                <p className="text-[11px] text-slate-400 text-center">
                  A sample child with a week of meals, so you can look around. Remove it any time in parent mode.
                </p>
                {error && <div className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-xl">{error}</div>}
              </div>
            )}
          </div>
        )}

        {step === 'name' && (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              setStep('details');
            }}
          >
            <div>
              <h1 className="text-xl font-bold text-slate-900">Who are we cooking for?</h1>
              <p className="text-xs text-slate-500 mt-1">A first name or nickname is enough. Kid mode will greet them by it.</p>
            </div>
            <input
              autoFocus
              required
              maxLength={30}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. Aarav"
              className="w-full px-4 py-3 text-lg border border-slate-200 rounded-2xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
            <div>
              <div className="text-sm font-semibold text-slate-800">Let {nickname.trim() || 'your child'} pick an animal</div>
              <div className="grid grid-cols-6 gap-2 mt-3" role="radiogroup" aria-label="Avatar">
                {AVATARS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    role="radio"
                    aria-checked={avatar === a}
                    onClick={() => setAvatar(a)}
                    className={`aspect-square text-3xl rounded-2xl flex items-center justify-center transition-transform ${
                      avatar === a ? 'bg-amber-100 ring-4 ring-amber-300 scale-105' : 'bg-white border border-slate-100'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-2xl shadow-sm"
            >
              Next <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {step === 'details' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                <span aria-hidden>{avatar}</span> About {nickname.trim() || 'your child'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Used to set daily food targets for their age and to check growth against WHO standards. You can update
                these any time in parent mode.
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs">
              <ChildDetailsForm initial={{}} onSubmit={saveDetails} busy={busy} submitLabel="Save" />
            </div>
            {error && <div className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-xl">{error}</div>}
          </div>
        )}

        {step === 'pin' && (
          <PinPad
            title="Choose a parent PIN"
            subtitle="4 digits. The app opens in kid mode; this PIN keeps parent mode for grown-ups."
            error={error}
            onComplete={(pin) => {
              setError(null);
              setFirstPin(pin);
              setStep('pin-confirm');
            }}
          />
        )}

        {step === 'pin-confirm' && (
          <PinPad
            title="Type the PIN again"
            error={error}
            onComplete={async (pin) => {
              if (pin !== firstPin) {
                setError("The PINs didn't match. Choose a new one.");
                setStep('pin');
                return false;
              }
              await savePin(userId, pin);
              setError(null);
              if (saved) onDone(saved);
            }}
          />
        )}
      </div>
    </div>
  );
};
