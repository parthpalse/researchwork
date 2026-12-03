import React, { useEffect, useState } from 'react';
import { PIN_LENGTH } from '../lib/pin';
import { Delete, Lock } from 'lucide-react';

interface PinPadProps {
  title: string;
  subtitle?: string;
  // Return false to reject (shake and clear); true or void to accept
  onComplete: (pin: string) => Promise<boolean | void> | boolean | void;
  error?: string | null;
  footer?: React.ReactNode;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export const PinPad: React.FC<PinPadProps> = ({ title, subtitle, onComplete, error, footer }) => {
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return;
    setBusy(true);
    Promise.resolve(onComplete(pin)).then((ok) => {
      setBusy(false);
      if (ok === false) {
        setShake(true);
        window.setTimeout(() => setShake(false), 400);
      }
      setPin('');
    });
  }, [pin]);

  const press = (key: string) => {
    if (busy) return;
    if (key === 'del') setPin((p) => p.slice(0, -1));
    else if (key && pin.length < PIN_LENGTH) setPin((p) => p + key);
  };

  // Typing works too (laptops)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="w-full max-w-xs mx-auto flex flex-col items-center gap-5 text-center">
      <div className="p-3 bg-slate-900 text-white rounded-2xl">
        <Lock className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>

      <div className={`flex gap-3 ${shake ? 'animate-[shake_0.4s]' : ''}`} aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <span
            key={i}
            className={`w-3.5 h-3.5 rounded-full border-2 ${i < pin.length ? 'bg-slate-900 border-slate-900' : 'border-slate-300'}`}
          />
        ))}
      </div>
      <div className="h-4 text-xs text-rose-600" role="alert">{error}</div>

      <div className="grid grid-cols-3 gap-3 w-full">
        {KEYS.map((key, i) =>
          key === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => press(key)}
              aria-label={key === 'del' ? 'Delete' : key}
              className="h-14 rounded-2xl bg-white border border-slate-200 text-xl font-semibold text-slate-800 active:bg-slate-100 shadow-xs flex items-center justify-center"
            >
              {key === 'del' ? <Delete className="w-5 h-5 text-slate-500" /> : key}
            </button>
          )
        )}
      </div>
      {footer}
    </div>
  );
};
