import React, { useEffect, useRef, useState } from 'react';
import { IntakeResponse } from '../lib/types';
import { MEAL_SLOTS, SLOT_INFO } from '../lib/intake';

interface KidViewProps {
  intake: IntakeResponse | null;
  onExit: () => void;
}

// Each nutrient is a "superpower" a child can understand, with foods that unlock it
const POWERS: { key: string; emoji: string; name: string; foods: string; spoken: string }[] = [
  { key: 'protein', emoji: '💪', name: 'Strong muscles', foods: '🥚 🫘 🧀', spoken: 'eggs, dal or paneer' },
  { key: 'calcium', emoji: '🦴', name: 'Strong bones', foods: '🥛 🧀', spoken: 'milk or curd' },
  { key: 'iron', emoji: '⚡', name: 'Super energy', foods: '🥬 🫘', spoken: 'green leaves or rajma' },
  { key: 'vitamin_c', emoji: '🛡️', name: 'Germ shield', foods: '🍊 🍅', spoken: 'an orange or a guava' },
  { key: 'fiber', emoji: '🌈', name: 'Happy tummy', foods: '🍎 🥕', spoken: 'fruit or vegetables' },
];

function tankMessage(pct: number): { emoji: string; text: string } {
  if (pct <= 0) return { emoji: '🌱', text: "Let's fill your energy tank!" };
  if (pct < 35) return { emoji: '🚀', text: 'Your tank is filling up!' };
  if (pct < 70) return { emoji: '🎉', text: 'Halfway there! Great eating!' };
  if (pct < 95) return { emoji: '🌟', text: 'Almost full! Super job!' };
  return { emoji: '🏆', text: 'Tank full! You are a champion!' };
}

const HOLD_MS = 1500;

export const KidView: React.FC<KidViewProps> = ({ intake, onExit }) => {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
    window.speechSynthesis?.cancel();
  }, []);

  const startHold = () => {
    setHolding(true);
    timer.current = window.setTimeout(onExit, HOLD_MS);
  };
  const stopHold = () => {
    setHolding(false);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };

  if (!intake) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-sky-100 to-amber-50">
        <span className="text-6xl animate-bounce" aria-label="Loading">🍎</span>
      </div>
    );
  }

  const today = intake.today;
  const energyPct = Math.min(today.nutrients.energy?.pct ?? 0, 100);
  const tank = tankMessage(energyPct);
  const unlockAt = intake.kid_mode.power_unlock_pct;
  const powers = POWERS.filter((p) => intake.targets[p.key]).map((p) => ({
    ...p,
    on: (today.nutrients[p.key]?.pct ?? 0) >= unlockAt,
  }));
  const stars = powers.filter((p) => p.on).length;
  const tooSweet = today.nutrients.sugar?.status === 'over';
  const nextPower = powers.find((p) => !p.on);

  // Read the screen aloud for children who cannot read yet
  const speak = () => {
    if (!window.speechSynthesis) return;
    const meals = MEAL_SLOTS.filter((s) => (today.slots[s] || []).length > 0).map((s) => SLOT_INFO[s].label);
    const parts = [
      'Hi superstar!',
      tank.text,
      meals.length ? `You ate ${meals.join(' and ')} today.` : 'Time for a yummy meal!',
      `You have ${stars} of ${powers.length} stars.`,
      nextPower ? `Eat ${nextPower.spoken} to unlock ${nextPower.name}!` : 'You unlocked every superpower!',
      tooSweet ? "That's enough sweets for today. Water and fruit are great now!" : '',
    ];
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(parts.filter(Boolean).join(' '));
    u.rate = 0.9;
    u.pitch = 1.15;
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-100 via-amber-50 to-emerald-50 pb-[env(safe-area-inset-bottom)] select-none">
      <div className="max-w-xl mx-auto px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-10 space-y-5">
        {/* Hello + read aloud */}
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">
            Hi superstar! <span aria-hidden>🌟</span>
          </h1>
          <button
            onClick={speak}
            className="shrink-0 w-14 h-14 rounded-full bg-white shadow-md text-3xl active:scale-95 transition-transform"
            aria-label="Read it to me"
          >
            🔊
          </button>
        </div>

        {/* Energy tank */}
        <section className="bg-white rounded-[2rem] shadow-md p-5 space-y-3" aria-label="Energy tank">
          <p className="text-xl font-bold text-slate-800">
            <span aria-hidden>{tank.emoji}</span> {tank.text}
          </p>
          <div className="relative h-12 rounded-full bg-slate-100 overflow-hidden border-4 border-white shadow-inner">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 transition-all duration-1000"
              style={{ width: `${Math.max(energyPct, 4)}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-end pr-3 text-2xl" aria-hidden>⛽</span>
          </div>
        </section>

        {/* Today's meals */}
        <section aria-label="My meals today" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-700">My meals today</h2>
          <div className="grid grid-cols-4 gap-2.5">
            {MEAL_SLOTS.map((slot) => {
              const done = (today.slots[slot] || []).length > 0;
              return (
                <div
                  key={slot}
                  className={`rounded-3xl aspect-square flex flex-col items-center justify-center gap-1 shadow-sm transition-all ${
                    done ? 'bg-white ring-4 ring-emerald-300' : 'bg-white/50'
                  }`}
                >
                  <span className={`text-4xl ${done ? '' : 'grayscale opacity-40'}`} aria-hidden>{SLOT_INFO[slot].emoji}</span>
                  <span className="text-[11px] font-bold text-slate-600">{SLOT_INFO[slot].label}</span>
                  <span className="text-sm" aria-label={done ? 'eaten' : 'not yet'}>{done ? '✅' : '⏳'}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Superpowers */}
        <section aria-label="My superpowers" className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-700">My superpowers</h2>
            <span className="text-lg font-bold text-amber-600" aria-label={`${stars} of ${powers.length} stars`}>
              {'⭐'.repeat(stars)}
              <span className="opacity-25">{'⭐'.repeat(powers.length - stars)}</span>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {powers.map((p) => (
              <div
                key={p.key}
                className={`flex items-center gap-3 rounded-3xl p-3 shadow-sm ${
                  p.on ? 'bg-gradient-to-r from-amber-100 to-yellow-50 ring-2 ring-amber-300' : 'bg-white/60'
                }`}
              >
                <span className={`text-4xl ${p.on ? '' : 'grayscale opacity-40'}`} aria-hidden>{p.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-800">{p.name}</div>
                  <div className="text-sm text-slate-500">
                    {p.on ? 'Unlocked! ⭐' : <>Eat <span aria-hidden>{p.foods}</span><span className="sr-only">{p.spoken}</span> to unlock</>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {tooSweet && (
          <section className="bg-white rounded-3xl p-4 shadow-sm text-slate-700 font-semibold">
            <span aria-hidden>🍬</span> That's enough sweets for today. Water <span aria-hidden>💧</span> and fruit{' '}
            <span aria-hidden>🍉</span> are great now!
          </section>
        )}

        {/* Grown-ups only: press and hold to leave */}
        <div className="pt-4 flex justify-center">
          <button
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            className="relative overflow-hidden px-5 py-2.5 rounded-full bg-white/70 text-xs font-semibold text-slate-500 shadow-sm touch-none"
            aria-label="Grown-ups: press and hold to leave kid mode"
          >
            <span
              className="absolute inset-y-0 left-0 bg-slate-200"
              style={{ width: holding ? '100%' : '0%', transition: holding ? `width ${HOLD_MS}ms linear` : 'none' }}
            />
            <span className="relative">Grown-ups: press and hold to exit</span>
          </button>
        </div>
      </div>
    </div>
  );
};
