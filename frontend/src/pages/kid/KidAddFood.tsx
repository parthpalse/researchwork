import React, { useEffect, useState } from 'react';
import { IntakeResponse, KidFood, MealEntry } from '../../lib/types';
import { identifyFood } from '../../lib/api';
import { resizeImage } from '../../components/FoodCamera';
import { formFor, powerStates, speak, stopSpeaking } from '../../lib/kid';
import { HeroAvatar } from '../../components/HeroAvatar';
import { X } from 'lucide-react';

export type KidStart = { kind: 'photo'; file: File } | { kind: 'pick' };

interface KidAddFoodProps {
  start: KidStart;
  name: string;
  avatar: string;
  ageMonths: number;
  intake: IntakeResponse;
  // Saves the entries (as logged by the child) and returns the updated day
  onLog: (meals: MealEntry[]) => Promise<IntakeResponse>;
  onClose: () => void;
}

interface Pending {
  title: string; // what the child sees: "Dal and Rice"
  emoji: string;
  photo?: string;
  entries: MealEntry[]; // one full portion each
}

type Step =
  | { s: 'looking'; photo: string | null }
  | { s: 'oops'; emoji: string; text: string; photo?: string | null }
  | { s: 'pick' }
  | { s: 'amount'; pending: Pending }
  | { s: 'saving'; pending: Pending }
  | { s: 'yay'; pending: Pending; before: IntakeResponse; after: IntakeResponse };

const joinNames = (names: string[]) =>
  names.length <= 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const Shell: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({ onClose, children }) => (
  <div className="fixed inset-0 z-50 bg-gradient-to-b from-sky-100 via-amber-50 to-emerald-50 overflow-y-auto select-none">
    <div className="max-w-xl mx-auto px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)] space-y-5">
      <div className="flex justify-end">
        <button onClick={onClose} className="w-12 h-12 rounded-full bg-white shadow-md flex items-center justify-center" aria-label="Close">
          <X className="w-6 h-6 text-slate-500" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

const BigButton: React.FC<{ onClick: () => void; className?: string; children: React.ReactNode }> = ({ onClick, className = '', children }) => (
  <button onClick={onClick} className={`w-full rounded-[2rem] py-4 px-5 text-lg font-extrabold shadow-md active:scale-95 transition-transform ${className}`}>
    {children}
  </button>
);

export const KidAddFood: React.FC<KidAddFoodProps> = ({ start, name, avatar, ageMonths, intake, onLog, onClose }) => {
  const [step, setStep] = useState<Step>(start.kind === 'photo' ? { s: 'looking', photo: null } : { s: 'pick' });
  const foods = intake.kid_mode.foods;
  const portions = intake.kid_mode.portions;

  // Full-screen flow: keep the page underneath from scrolling
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      stopSpeaking();
    };
  }, []);

  // Photo: ask the scanner what food it sees, keep only parts matched to the dish dataset
  useEffect(() => {
    if (start.kind !== 'photo') return;
    let cancelled = false;
    (async () => {
      let photo: string | null = null;
      try {
        photo = await resizeImage(start.file);
        if (cancelled) return;
        setStep({ s: 'looking', photo });
        const res = await identifyFood(photo.split(',')[1], 'image/jpeg', ageMonths);
        if (cancelled) return;
        if (!res.is_food) {
          setStep({ s: 'oops', emoji: '🤔', text: "Hmm, I can't see any food in this picture!", photo });
          return;
        }
        const entries: MealEntry[] = [];
        const names: string[] = [];
        res.items.forEach((item) => {
          const parts = item.components.filter((c) => c.dish && c.matched);
          if (parts.length) names.push(item.name);
          parts.forEach((c) =>
            entries.push({ dish_id: c.dish!.record_id, dish_name: c.dish!.dish_name, servings: 1, serving_size_g: c.grams })
          );
        });
        if (!entries.length) {
          setStep({ s: 'oops', emoji: '🙋', text: "I don't know this food yet! Ask a grown-up to add it.", photo });
          return;
        }
        setStep({ s: 'amount', pending: { title: joinNames(names), emoji: '😋', photo, entries } });
      } catch {
        if (!cancelled) {
          setStep({ s: 'oops', emoji: '😴', text: 'The camera helper needs a rest. Try picking your food instead!', photo });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pickFood = (food: KidFood) =>
    setStep({
      s: 'amount',
      pending: {
        title: food.label,
        emoji: food.emoji,
        entries: [{ dish_id: food.dish_id, dish_name: food.label, servings: 1, serving_size_g: food.grams }],
      },
    });

  const save = async (pending: Pending, factor: number) => {
    setStep({ s: 'saving', pending });
    try {
      const after = await onLog(pending.entries.map((e) => ({ ...e, servings: e.servings * factor })));
      setStep({ s: 'yay', pending, before: intake, after });
    } catch {
      setStep({ s: 'oops', emoji: '😕', text: "Oops, that didn't save. Let's try again!" });
    }
  };

  if (step.s === 'looking') {
    return (
      <Shell onClose={onClose}>
        <div className="flex flex-col items-center text-center gap-5 pt-6">
          {step.photo && <img src={step.photo} alt="Your food" className="w-56 h-56 object-cover rounded-[2rem] shadow-lg" />}
          <span className="text-6xl animate-bounce" aria-hidden>🔍</span>
          <p className="text-2xl font-extrabold text-slate-800">Looking at your food...</p>
        </div>
      </Shell>
    );
  }

  if (step.s === 'oops') {
    return (
      <Shell onClose={onClose}>
        <div className="flex flex-col items-center text-center gap-5 pt-6">
          {step.photo && <img src={step.photo} alt="Your photo" className="w-44 h-44 object-cover rounded-[2rem] shadow-md opacity-80" />}
          <span className="text-7xl" aria-hidden>{step.emoji}</span>
          <p className="text-2xl font-extrabold text-slate-800">{step.text}</p>
          <BigButton onClick={() => setStep({ s: 'pick' })} className="bg-gradient-to-br from-orange-300 to-rose-400 text-white">
            🍽️ Pick my food
          </BigButton>
          <BigButton onClick={onClose} className="bg-white text-slate-700">🏠 Go home</BigButton>
        </div>
      </Shell>
    );
  }

  if (step.s === 'pick') {
    return (
      <Shell onClose={onClose}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-800">What did you eat?</h1>
          <button onClick={() => speak('What did you eat? Tap the food!')} className="w-12 h-12 rounded-full bg-white shadow-md text-2xl shrink-0" aria-label="Read it to me">
            🔊
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {foods.map((f) => (
            <button
              key={f.key}
              onClick={() => pickFood(f)}
              className="bg-white rounded-3xl aspect-square shadow-md flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <span className="text-5xl" aria-hidden>{f.emoji}</span>
              <span className="text-sm font-bold text-slate-700">{f.label}</span>
            </button>
          ))}
        </div>
      </Shell>
    );
  }

  if (step.s === 'amount' || step.s === 'saving') {
    const { pending } = step;
    return (
      <Shell onClose={onClose}>
        <div className="flex flex-col items-center text-center gap-4 pt-2">
          {pending.photo ? (
            <img src={pending.photo} alt="Your food" className="w-44 h-44 object-cover rounded-[2rem] shadow-lg" />
          ) : (
            <span className="text-8xl animate-pop" aria-hidden>{pending.emoji}</span>
          )}
          <p className="text-2xl font-extrabold text-slate-800">
            {pending.photo ? 'I see' : 'Yum,'} {pending.title}!
          </p>
          <div className="flex items-center gap-2">
            <p className="text-xl font-bold text-slate-600">How much did you eat?</p>
            <button onClick={() => speak(`${pending.title}! How much did you eat? All of it, half, or a little?`)} className="w-10 h-10 rounded-full bg-white shadow text-xl" aria-label="Read it to me">
              🔊
            </button>
          </div>
          <div className="w-full grid grid-cols-3 gap-3">
            {portions.map((p) => (
              <button
                key={p.key}
                disabled={step.s === 'saving'}
                onClick={() => save(pending, p.factor)}
                className="bg-white rounded-3xl py-4 shadow-md flex flex-col items-center gap-1 active:scale-95 transition-transform disabled:opacity-50"
              >
                <span className="text-5xl" aria-hidden>{p.emoji}</span>
                <span className="text-sm font-bold text-slate-700">{p.label}</span>
              </button>
            ))}
          </div>
          {step.s === 'saving' && <p className="text-lg font-bold text-slate-500 animate-pulse">Saving... ⭐</p>}
        </div>
      </Shell>
    );
  }

  // Celebrate: which powers this food made grow, and any new stars
  const before = new Map(powerStates(step.before).map((p) => [p.key, p]));
  const afterPowers = powerStates(step.after);
  const grown = afterPowers
    .map((p) => ({ ...p, gain: p.pct - (before.get(p.key)?.pct ?? 0), isNew: p.on && !before.get(p.key)?.on }))
    .filter((p) => p.gain >= 3)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 3);
  const newStars = grown.filter((p) => p.isNew);
  const nowTooSweet = step.after.today.nutrients.sugar?.status === 'over' && step.before.today.nutrients.sugar?.status !== 'over';
  const tankUp = Math.min(step.after.today.nutrients.energy?.pct ?? 0, 100);
  const formBefore = formFor(step.before).form;
  const formAfter = formFor(step.after).form;
  const poweredUp = formAfter.level > formBefore.level;
  const sayYay = [
    poweredUp ? `${name} ${formAfter.shout}` : '',
    newStars.length ? `Wow ${name}! New star for ${newStars.map((p) => p.name).join(' and ')}!` : `Yummy, ${name}!`,
    grown.length ? `${step.pending.title} gave you ${grown.map((p) => p.name).join(', ')}.` : '',
    nowTooSweet ? "That's enough sweets for today. Try water or fruit next!" : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Shell onClose={onClose}>
      <div className="flex flex-col items-center text-center gap-4 pt-2">
        {poweredUp ? (
          <div className="w-full rounded-[2rem] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-8 flex flex-col items-center gap-4 shadow-xl">
            <HeroAvatar avatar={avatar} level={formAfter.level} size="xl" transforming />
            <p className="text-3xl font-extrabold text-white text-center px-4 animate-pop">
              <span aria-hidden>{formAfter.emoji}</span> {formAfter.name.toUpperCase()}!
            </p>
            <p className="text-indigo-200 font-bold">{name} powered up!</p>
          </div>
        ) : (
          <>
            <span className="text-8xl animate-pop" aria-hidden>{newStars.length ? '🌟' : '🎉'}</span>
            <p className="text-3xl font-extrabold text-slate-800">{newStars.length ? 'New star!' : 'Yummy!'}</p>
          </>
        )}
        <button onClick={() => speak(sayYay)} className="px-4 py-2 rounded-full bg-white shadow text-base font-bold text-sky-700">
          🔊 Read it to me
        </button>

        {grown.length > 0 ? (
          <div className="w-full space-y-2">
            <p className="text-lg font-bold text-slate-600">{step.pending.title} gave you:</p>
            {grown.map((p, i) => (
              <div
                key={p.key}
                className={`flex items-center gap-3 rounded-3xl p-3 bg-white shadow-sm animate-pop ${p.isNew ? 'ring-4 ring-amber-300' : ''}`}
                style={{ animationDelay: `${i * 150}ms` }}
              >
                <span className="text-4xl" aria-hidden>{p.emoji}</span>
                <div className="flex-1 text-left">
                  <div className="font-bold text-slate-800">
                    {p.name} {p.isNew && '⭐ NEW!'}
                  </div>
                  <div className="mt-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-1000 ${p.on ? 'bg-amber-400' : 'bg-sky-400'}`} style={{ width: `${Math.max(p.progress * 100, 3)}%` }} />
                  </div>
                </div>
                <span className="text-2xl" aria-hidden>⬆️</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-lg font-bold text-slate-600">Your energy tank went up! ⛽</p>
        )}

        <div className="w-full bg-white rounded-3xl p-4 shadow-sm space-y-2" aria-label="Energy tank">
          <div className="text-sm font-bold text-slate-600 text-left">Energy tank</div>
          <div className="h-5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 transition-all duration-1000" style={{ width: `${Math.max(tankUp, 4)}%` }} />
          </div>
        </div>

        {nowTooSweet && (
          <div className="w-full bg-white rounded-3xl p-4 shadow-sm font-semibold text-slate-700">
            🍬 That's enough sweets for today. Water 💧 and fruit 🍉 give you more powers!
          </div>
        )}

        <div className="w-full grid grid-cols-2 gap-3 pt-2">
          <BigButton onClick={() => setStep({ s: 'pick' })} className="bg-gradient-to-br from-orange-300 to-rose-400 text-white">
            🍽️ More food
          </BigButton>
          <BigButton onClick={onClose} className="bg-slate-900 text-white">🏠 All done</BigButton>
        </div>
      </div>
    </Shell>
  );
};
