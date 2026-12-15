// Meal reminders, kept on this device:
// 1. Kid mode shows a friendly nudge when a meal's time has passed and nothing is logged for it.
// 2. "Add to calendar" downloads an .ics file with a daily alarm per meal, so the phone reminds
//    the family even when the app is closed (no push server needed).
// 3. While the app is open, a notification at each meal time (if the parent allowed it).
import { IntakeDay } from './types';
import { MEAL_SLOTS } from './intake';

export type ReminderSlot = (typeof MEAL_SLOTS)[number];

export interface ReminderSettings {
  on: boolean;
  times: Record<string, string>; // slot -> "HH:MM" (24 h)
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  on: true,
  times: { breakfast: '08:30', lunch: '13:30', snack: '17:00', dinner: '20:30' },
};

const key = (userId: string) => `nutriscan:reminders:${userId}`;

export function loadReminders(userId: string): ReminderSettings {
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return DEFAULT_REMINDERS;
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return { on: parsed.on ?? true, times: { ...DEFAULT_REMINDERS.times, ...(parsed.times ?? {}) } };
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export function saveReminders(userId: string, settings: ReminderSettings) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(settings));
  } catch {
    // storage blocked
  }
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

// The most recent meal whose time has passed today and that has nothing logged, if any.
// Only the latest passed meal is offered, so a missed breakfast is not nagged about at night.
export function dueSlot(settings: ReminderSettings, today: IntakeDay, now = new Date()): ReminderSlot | null {
  if (!settings.on) return null;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const passed = MEAL_SLOTS.filter((s) => minutes(settings.times[s] ?? '23:59') <= nowMin);
  const latest = passed[passed.length - 1];
  if (!latest) return null;
  return (today.slots[latest] || []).length ? null : latest;
}

const pad = (n: number) => String(n).padStart(2, '0');

// iCalendar file: one daily repeating event with an alarm per meal, in the phone's local time
export function remindersIcs(settings: ReminderSettings, childName: string, slotLabels: Record<string, string>): string {
  const now = new Date();
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const events = MEAL_SLOTS.map((slot) => {
    const [h, m] = (settings.times[slot] ?? '12:00').split(':');
    const summary = `${slotLabels[slot] ?? slot}: log ${childName}'s food in NutriScan`;
    return [
      'BEGIN:VEVENT',
      `UID:nutriscan-${slot}-${day}@nutriscan`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${day}T${pad(Number(h))}${pad(Number(m))}00`,
      'DURATION:PT10M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${summary}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${summary}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NutriScan//Meal reminders//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}

export function downloadIcs(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

// While the app is open: a notification at each remaining meal time today. Returns a cancel function.
export function scheduleNotifications(settings: ReminderSettings, message: (slot: ReminderSlot) => string): () => void {
  if (!settings.on || !notificationsSupported() || Notification.permission !== 'granted') return () => {};
  const now = new Date();
  const timers = MEAL_SLOTS.map((slot) => {
    const [h, m] = (settings.times[slot] ?? '').split(':').map(Number);
    const at = new Date(now);
    at.setHours(h || 0, m || 0, 0, 0);
    const wait = at.getTime() - now.getTime();
    if (wait <= 0) return null;
    return window.setTimeout(async () => {
      const body = message(slot);
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification('NutriScan', { body, icon: '/icons/icon-192.png', tag: `meal-${slot}` });
        else new Notification('NutriScan', { body, tag: `meal-${slot}` });
      } catch {
        // notifications blocked
      }
    }, wait);
  });
  return () => timers.forEach((t) => t !== null && window.clearTimeout(t));
}
