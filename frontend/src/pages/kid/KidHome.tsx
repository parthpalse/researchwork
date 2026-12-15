import React, { useEffect, useRef, useState } from 'react';
import { ChildListItem, IntakeResponse } from '../../lib/types';
import { MEAL_SLOTS, SLOT_INFO, shortDay } from '../../lib/intake';
import { HeroAvatar } from '../../components/HeroAvatar';
import { FORMS, Power, ZEN_LEVEL, childAvatar, formFor, powerStates, speak, stopSpeaking } from '../../lib/kid';
import { KID_TEXT, LANGS, Lang, foodWord, joinWords } from '../../lib/i18n';
import { ReminderSlot } from '../../lib/reminders';
import { Lock } from 'lucide-react';

interface KidHomeProps {
  name: string;
  avatar: string;
  lang: Lang;
  intake: IntakeResponse | null;
  dueSlot: ReminderSlot | null; // a meal whose time has passed with nothing logged
  siblings: ChildListItem[]; // all children on this account, for "who is eating?"
  activeChildId: string;
  onSwitchChild: (childId: string) => void;
  onSnapPhoto: (file: File) => void;
  onPickFood: () => void;
  onGrownUps: () => void;
}

function tankLevel(pct: number): { emoji: string; index: 0 | 1 | 2 | 3 | 4 } {
  if (pct <= 0) return { emoji: '🌱', index: 0 };
  if (pct < 35) return { emoji: '🚀', index: 1 };
  if (pct < 70) return { emoji: '🎉', index: 2 };
  if (pct < 95) return { emoji: '🌟', index: 3 };
  return { emoji: '🏆', index: 4 };
}

const weekday = (iso: string, locale: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(locale, { weekday: 'short' });

type PowerState = Power & { pct: number; on: boolean; progress: number };

export const KidHome: React.FC<KidHomeProps> = ({
  name,
  avatar,
  lang,
  intake,
  dueSlot,
  siblings,
  activeChildId,
  onSwitchChild,
  onSnapPhoto,
  onPickFood,
  onGrownUps,
}) => {
  const camera = useRef<HTMLInputElement>(null);
  const [learn, setLearn] = useState<PowerState | null>(null);
  const [whoOpen, setWhoOpen] = useState(false);
  const t = KID_TEXT[lang];
  const speechCode = LANGS.find((l) => l.key === lang)?.speech ?? 'en-IN';

  useEffect(() => () => stopSpeaking(), []);

  if (!intake) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-sky-100 to-amber-50">
        <span className="text-6xl animate-bounce" aria-label="Loading">{avatar}</span>
      </div>
    );
  }

  const today = intake.today;
  const energyPct = Math.min(today.nutrients.energy?.pct ?? 0, 100);
  const tank = tankLevel(energyPct);
  const tankText = t.tank[tank.index];
  const powers = powerStates(intake);
  const stars = powers.filter((p) => p.on).length;
  const tooSweet = today.nutrients.sugar?.status === 'over';
  const nextPower = powers.find((p) => !p.on);
  const { form, blocker } = formFor(intake);
  const powerName = (p: Power) => t.powers[p.key]?.name ?? p.name;
  const powerWhy = (p: Power) => t.powers[p.key]?.why ?? p.why;
  const formName = (level: number) => t.forms[level] ?? FORMS[level].name;
  const slotName = (slot: string) => t.slots[slot] ?? SLOT_INFO[slot as keyof typeof SLOT_INFO]?.label ?? slot;
  const formHint =
    form.level === ZEN_LEVEL
      ? t.hintZen
      : blocker === 'too-sweet'
        ? t.hintTooSweet
        : blocker === 'more-energy'
          ? t.hintMoreEnergy
          : blocker === 'too-much-energy'
            ? t.hintTooMuchEnergy
            : nextPower
              ? t.hintNext(formName(form.level + 1), powerName(nextPower))
              : '';

  const readHome = () => {
    const meals = MEAL_SLOTS.filter((s) => (today.slots[s] || []).length > 0).map(slotName);
    speak(
      [
        t.hello(name),
        tankText,
        meals.length ? t.youHad(joinWords(t, meals)) : t.mealTime,
        form.level > 0 ? t.inForm(formName(form.level)) : '',
        formHint,
        t.starsCount(stars, powers.length),
        nextPower
          ? t.eatToUnlock(joinWords(t, nextPower.foods.slice(0, 2).map((f) => foodWord(t, f.name)), 'or'), powerName(nextPower))
          : t.allPowers,
        tooSweet ? t.tooSweet.replace(/[💧🍉]/gu, '') : '',
        dueSlot ? t.reminder(dueSlot) : '',
        t.tapCamera,
      ]
        .filter(Boolean)
        .join(' '),
      lang
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-100 via-amber-50 to-emerald-50 select-none" lang={lang}>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onSnapPhoto(file);
        }}
      />

      <div className="max-w-xl mx-auto px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)] space-y-5">
        {/* Hello */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => siblings.length > 1 && setWhoOpen(true)}
            className="w-16 h-16 shrink-0 rounded-full bg-white shadow-md text-4xl flex items-center justify-center"
            aria-label={siblings.length > 1 ? t.whoIsEating : name}
          >
            {avatar}
          </button>
          <h1 className="flex-1 min-w-0 text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight truncate">{t.hello(name)}</h1>
          <button onClick={readHome} className="shrink-0 w-12 h-12 rounded-full bg-white shadow-md text-2xl active:scale-95" aria-label={t.readToMe}>
            🔊
          </button>
          <button
            onClick={onGrownUps}
            className="shrink-0 w-12 h-12 rounded-full bg-white/70 shadow-sm flex items-center justify-center text-slate-500"
            aria-label={t.grownUps}
          >
            <Lock className="w-5 h-5" />
          </button>
        </div>

        {/* A meal's time has passed with nothing logged: a friendly nudge, not a scolding */}
        {dueSlot && (
          <section className="bg-white rounded-[2rem] p-4 shadow-md flex items-center gap-3 animate-pop" aria-label={t.reminder(dueSlot)}>
            <span className="text-4xl" aria-hidden>{SLOT_INFO[dueSlot].emoji}</span>
            <p className="flex-1 font-bold text-slate-700 leading-snug">{t.reminder(dueSlot)}</p>
            <button onClick={onPickFood} className="shrink-0 px-4 py-2.5 rounded-2xl bg-gradient-to-br from-orange-300 to-rose-400 text-white font-extrabold shadow">
              {t.addIt}
            </button>
          </section>
        )}

        {/* Power form: the child's animal powers up with every superpower */}
        <section className="rounded-[2rem] p-5 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-lg flex items-center gap-5 overflow-hidden" aria-label={`${t.myForm}: ${formName(form.level)}`}>
          <HeroAvatar avatar={avatar} level={form.level} size="md" />
          <div className="flex-1 min-w-0">
            <div className={`text-[11px] font-bold text-indigo-200 ${lang === 'en' ? 'uppercase tracking-[0.2em]' : 'text-xs'}`}>{t.myForm}</div>
            <div className="text-2xl font-extrabold leading-tight">
              <span aria-hidden>{form.emoji}</span> {formName(form.level)}
            </div>
            <div className="flex gap-1.5 mt-2" aria-label={`${form.level} / ${ZEN_LEVEL}`}>
              {FORMS.slice(1).map((f) => (
                <span
                  key={f.level}
                  title={formName(f.level)}
                  className={`h-2 flex-1 rounded-full ${f.level <= form.level ? (f.level === ZEN_LEVEL ? 'bg-slate-100' : 'bg-amber-300') : 'bg-white/15'}`}
                />
              ))}
            </div>
            {formHint && <p className="mt-2 text-sm text-indigo-100 leading-snug">{formHint}</p>}
          </div>
        </section>

        {/* Energy tank */}
        <section className="bg-white rounded-[2rem] shadow-md p-5 space-y-3" aria-label={t.energyTank}>
          <p className="text-lg sm:text-xl font-bold text-slate-800">
            <span aria-hidden>{tank.emoji}</span> {tankText}
          </p>
          <div className="relative h-11 rounded-full bg-slate-100 overflow-hidden border-4 border-white shadow-inner">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 transition-all duration-1000"
              style={{ width: `${Math.max(energyPct, 4)}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-end pr-3 text-2xl" aria-hidden>⛽</span>
          </div>
        </section>

        {/* The two big things a child can do */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => camera.current?.click()}
            className="rounded-[2rem] p-4 bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-lg active:scale-95 transition-transform flex flex-col items-center gap-1"
          >
            <span className="text-5xl" aria-hidden>📸</span>
            <span className="text-base font-extrabold">{t.snap}</span>
          </button>
          <button
            onClick={onPickFood}
            className="rounded-[2rem] p-4 bg-gradient-to-br from-orange-300 to-rose-400 text-white shadow-lg active:scale-95 transition-transform flex flex-col items-center gap-1"
          >
            <span className="text-5xl" aria-hidden>🍽️</span>
            <span className="text-base font-extrabold">{t.pick}</span>
          </button>
        </div>

        {/* Today's meals */}
        <section aria-label={t.myMeals} className="space-y-2">
          <h2 className="text-lg font-bold text-slate-700">{t.myMeals}</h2>
          <div className="grid grid-cols-4 gap-2.5">
            {MEAL_SLOTS.map((slot) => {
              const done = (today.slots[slot] || []).length > 0;
              return (
                <div
                  key={slot}
                  className={`rounded-3xl aspect-square flex flex-col items-center justify-center gap-0.5 shadow-sm px-1 ${
                    done ? 'bg-white ring-4 ring-emerald-300' : 'bg-white/50'
                  }`}
                >
                  <span className={`text-3xl ${done ? '' : 'grayscale opacity-40'}`} aria-hidden>{SLOT_INFO[slot].emoji}</span>
                  <span className="text-[11px] font-bold text-slate-600 text-center leading-tight">{slotName(slot)}</span>
                  <span className="text-xs" aria-label={done ? t.eaten : t.notYet}>{done ? '✅' : '⏳'}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Superpowers: tap to learn */}
        <section aria-label={t.mySuperpowers} className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-700">{t.mySuperpowers}</h2>
            <span className="text-lg" aria-label={t.starsCount(stars, powers.length)}>
              {'⭐'.repeat(stars)}
              <span className="opacity-25">{'⭐'.repeat(powers.length - stars)}</span>
            </span>
          </div>
          <div className="space-y-2">
            {powers.map((p) => (
              <button
                key={p.key}
                onClick={() => setLearn(p)}
                className={`w-full text-left flex items-center gap-3 rounded-3xl p-3 shadow-sm active:scale-[0.98] transition-transform ${
                  p.on ? 'bg-gradient-to-r from-amber-100 to-yellow-50 ring-2 ring-amber-300' : 'bg-white/70'
                }`}
              >
                <span className={`text-4xl ${p.on ? '' : 'grayscale opacity-40'}`} aria-hidden>{p.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-800">
                    {powerName(p)} {p.on && <span aria-label={t.unlockedToday}>⭐</span>}
                  </div>
                  <div className="mt-1 h-2.5 rounded-full bg-slate-200/70 overflow-hidden">
                    <div className={`h-full rounded-full ${p.on ? 'bg-amber-400' : 'bg-sky-400'}`} style={{ width: `${Math.max(p.progress * 100, 3)}%` }} />
                  </div>
                </div>
                <span className="text-slate-400 text-lg" aria-hidden>›</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-slate-500">{t.tapPower}</p>
        </section>

        {/* My week: the form reached each day */}
        <section aria-label={t.myWeek} className="space-y-2">
          <h2 className="text-lg font-bold text-slate-700">{t.myWeek}</h2>
          <div className="grid grid-cols-7 gap-1.5">
            {intake.days.map((d) => {
              const dayForm = d.logged ? formFor(intake, d).form : null;
              const isToday = d.date === today.date;
              const label = dayForm ? formName(dayForm.level) : t.nothingLogged;
              return (
                <div
                  key={d.date}
                  className={`rounded-2xl py-2 flex flex-col items-center gap-1 ${isToday ? 'bg-white ring-2 ring-amber-300' : 'bg-white/60'}`}
                  title={label}
                >
                  <span className="text-[10px] font-bold text-slate-500">
                    {lang === 'en' ? shortDay(d.date, today.date) : isToday ? t.today : weekday(d.date, speechCode)}
                  </span>
                  <span className="text-xl" aria-label={label}>{dayForm ? (dayForm.level ? dayForm.emoji : '🙂') : '💤'}</span>
                </div>
              );
            })}
          </div>
        </section>

        {tooSweet && (
          <section className="bg-white rounded-3xl p-4 shadow-sm text-slate-700 font-semibold">
            <span aria-hidden>🍬</span> {t.tooSweet}
          </section>
        )}
      </div>

      {/* Learn about a power */}
      {learn && (
        <div className="fixed inset-0 z-40 bg-slate-900/40 flex items-end sm:items-center justify-center p-3" onClick={() => setLearn(null)}>
          <div
            className="w-full max-w-md bg-white rounded-[2rem] p-6 space-y-4 animate-pop"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={powerName(learn)}
          >
            <div className="flex items-center gap-3">
              <span className="text-6xl" aria-hidden>{learn.emoji}</span>
              <div>
                <h3 className="text-2xl font-extrabold text-slate-800">{powerName(learn)}</h3>
                <div className="text-sm text-slate-500">{learn.on ? t.unlockedToday : t.notUnlocked}</div>
              </div>
            </div>
            <p className="text-lg text-slate-700 font-semibold leading-snug">{powerWhy(learn)}</p>
            <div>
              <div className="text-sm font-bold text-slate-600 mb-2">{t.foodsWithPower}</div>
              <div className="grid grid-cols-4 gap-2">
                {learn.foods.map((f) => (
                  <div key={f.name} className="bg-amber-50 rounded-2xl py-2 flex flex-col items-center">
                    <span className="text-3xl" aria-hidden>{f.emoji}</span>
                    <span className="text-xs font-semibold text-slate-600 capitalize">{foodWord(t, f.name)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="h-3 rounded-full bg-slate-100 overflow-hidden" aria-hidden>
              <div className={`h-full rounded-full ${learn.on ? 'bg-amber-400' : 'bg-sky-400'}`} style={{ width: `${Math.max(learn.progress * 100, 3)}%` }} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  speak(`${powerName(learn)}. ${powerWhy(learn)} ${t.foodsWithPower} ${joinWords(t, learn.foods.map((f) => foodWord(t, f.name)))}.`, lang)
                }
                className="py-3 rounded-2xl bg-sky-100 text-sky-800 font-bold"
              >
                {t.read}
              </button>
              <button onClick={() => setLearn(null)} className="py-3 rounded-2xl bg-slate-900 text-white font-bold">
                {t.gotIt}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Who is eating? (more than one child) */}
      {whoOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/40 flex items-end sm:items-center justify-center p-3" onClick={() => setWhoOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-[2rem] p-6 space-y-4 animate-pop" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t.whoIsEating}>
            <h3 className="text-2xl font-extrabold text-slate-800 text-center">{t.whoIsEating}</h3>
            <div className="grid grid-cols-3 gap-3">
              {siblings.map((c) => (
                <button
                  key={c.child_id}
                  onClick={() => {
                    setWhoOpen(false);
                    onSwitchChild(c.child_id);
                  }}
                  className={`rounded-3xl p-3 flex flex-col items-center gap-1 ${c.child_id === activeChildId ? 'bg-amber-100 ring-4 ring-amber-300' : 'bg-slate-50'}`}
                >
                  <span className="text-5xl" aria-hidden>{childAvatar(c)}</span>
                  <span className="text-sm font-bold text-slate-700 truncate max-w-full">{c.nickname || t.me}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
