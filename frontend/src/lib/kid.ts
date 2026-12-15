import { ChildInput, ChildListItem, IntakeDay, IntakeResponse } from './types';
import { LANGS, Lang } from './i18n';

export const AVATARS = ['🦁', '🐼', '🐯', '🦊', '🐸', '🐰', '🐶', '🐱', '🐵', '🦄', '🐻', '🐧'];
export const DEFAULT_AVATAR = '🦁';

type ChildLike = Pick<ChildInput, 'nickname' | 'avatar'> | Pick<ChildListItem, 'nickname' | 'avatar'>;

export const childName = (c: ChildLike | null | undefined, fallback = 'your child') => c?.nickname || fallback;
export const childAvatar = (c: ChildLike | null | undefined) => c?.avatar || DEFAULT_AVATAR;

// Each tracked nutrient is a "superpower" a child can understand and learn about
export interface Power {
  key: string;
  emoji: string;
  name: string;
  nutrient: string;
  why: string;
  foods: { emoji: string; name: string }[];
}

export const POWERS: Power[] = [
  {
    key: 'protein',
    emoji: '💪',
    name: 'Strong muscles',
    nutrient: 'Protein',
    why: 'Protein builds your muscles, so you can run, jump and climb!',
    foods: [
      { emoji: '🥣', name: 'dal' },
      { emoji: '🥚', name: 'egg' },
      { emoji: '🧀', name: 'paneer' },
      { emoji: '🫘', name: 'rajma' },
    ],
  },
  {
    key: 'calcium',
    emoji: '🦴',
    name: 'Strong bones',
    nutrient: 'Calcium',
    why: 'Calcium makes your bones and teeth hard and strong, so you grow tall!',
    foods: [
      { emoji: '🥛', name: 'milk' },
      { emoji: '🍶', name: 'curd' },
      { emoji: '🧀', name: 'paneer' },
      { emoji: '🌾', name: 'ragi' },
    ],
  },
  {
    key: 'iron',
    emoji: '⚡',
    name: 'Super energy',
    nutrient: 'Iron',
    why: 'Iron carries air around your body, so you do not feel tired when you play!',
    foods: [
      { emoji: '🥬', name: 'palak' },
      { emoji: '🫘', name: 'rajma' },
      { emoji: '🌾', name: 'ragi' },
      { emoji: '🥚', name: 'egg' },
    ],
  },
  {
    key: 'vitamin_c',
    emoji: '🛡️',
    name: 'Germ shield',
    nutrient: 'Vitamin C',
    why: 'Vitamin C helps your body fight germs, so you stay healthy!',
    foods: [
      { emoji: '🍊', name: 'orange' },
      { emoji: '🍈', name: 'guava' },
      { emoji: '🍅', name: 'tomato' },
      { emoji: '🍋', name: 'nimbu' },
    ],
  },
  {
    key: 'fiber',
    emoji: '🌈',
    name: 'Happy tummy',
    nutrient: 'Fibre',
    why: 'Fibre keeps your tummy happy and helps food move along!',
    foods: [
      { emoji: '🍎', name: 'apple' },
      { emoji: '🥕', name: 'carrot' },
      { emoji: '🫓', name: 'roti' },
      { emoji: '🍌', name: 'banana' },
    ],
  },
];

export function powerStates(intake: IntakeResponse, day: IntakeDay = intake.today) {
  const unlockAt = intake.kid_mode.power_unlock_pct;
  return POWERS.filter((p) => intake.targets[p.key]).map((p) => {
    const pct = day.nutrients[p.key]?.pct ?? 0;
    return { ...p, pct, on: pct >= unlockAt, progress: Math.min(pct / unlockAt, 1) };
  });
}

// Power forms: the child's animal powers up one form per superpower (original design).
// Level 6, Zen Master, needs a balanced day: all powers, energy in range, sweets within limit.
export interface Form {
  level: number;
  name: string;
  emoji: string;
  shout: string; // read aloud on transformation
}

export const FORMS: Form[] = [
  { level: 0, name: 'Normal', emoji: '🙂', shout: 'Eat yummy food to power up!' },
  { level: 1, name: 'Spark', emoji: '⚡', shout: 'went SPARK!' },
  { level: 2, name: 'Blaze', emoji: '🔥', shout: 'went BLAZE!' },
  { level: 3, name: 'Thunder', emoji: '🌩️', shout: 'went THUNDER!' },
  { level: 4, name: 'Storm', emoji: '🌪️', shout: 'went STORM!' },
  { level: 5, name: 'Cosmic', emoji: '🌌', shout: 'went COSMIC!' },
  { level: 6, name: 'Zen Master', emoji: '🧘', shout: 'reached ZEN MASTER! A perfectly balanced day!' },
];
export const ZEN_LEVEL = 6;

export type ZenBlocker = 'more-energy' | 'too-much-energy' | 'too-sweet' | null;

export function formFor(intake: IntakeResponse, day: IntakeDay = intake.today): { form: Form; blocker: ZenBlocker } {
  const powers = powerStates(intake, day);
  const on = powers.filter((p) => p.on).length;
  if (on < powers.length) return { form: FORMS[Math.min(on, 5)], blocker: null };

  const { energy_min_pct, energy_max_pct } = intake.kid_mode.zen;
  const energy = day.nutrients.energy?.pct ?? 0;
  const blocker: ZenBlocker =
    day.nutrients.sugar?.status === 'over'
      ? 'too-sweet'
      : energy < energy_min_pct
        ? 'more-energy'
        : energy > energy_max_pct
          ? 'too-much-energy'
          : null;
  return { form: blocker ? FORMS[5] : FORMS[ZEN_LEVEL], blocker };
}

// Read text aloud for children who cannot read yet, in the kid-mode language.
// Uses a voice for that language when the phone has one (Marathi falls back to a Hindi voice).
export function speak(text: string, lang: Lang = 'en') {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const code = LANGS.find((l) => l.key === lang)?.speech ?? 'en-IN';
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.lang.replace('_', '-') === code) ??
    (lang === 'mr' ? voices.find((v) => v.lang.startsWith('hi')) : undefined) ??
    voices.find((v) => v.lang.startsWith(code.slice(0, 2)));
  u.lang = voice?.lang ?? code;
  if (voice) u.voice = voice;
  u.rate = 0.9;
  u.pitch = 1.15;
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
