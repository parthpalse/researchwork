import { ChildInput, ChildListItem, IntakeResponse } from './types';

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

export function powerStates(intake: IntakeResponse) {
  const unlockAt = intake.kid_mode.power_unlock_pct;
  return POWERS.filter((p) => intake.targets[p.key]).map((p) => {
    const pct = intake.today.nutrients[p.key]?.pct ?? 0;
    return { ...p, pct, on: pct >= unlockAt, progress: Math.min(pct / unlockAt, 1) };
  });
}

// Read text aloud for children who cannot read yet
export function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9;
  u.pitch = 1.15;
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
