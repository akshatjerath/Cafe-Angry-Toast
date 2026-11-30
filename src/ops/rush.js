// Simulated walk-ins, till orders and deliveries on the real clock. Random, but the same date always gives the same day,
// so figures do not jump on refresh. How busy each hour is comes from Google Maps popular times (data/busyness.json).
import busy from '../../data/busyness.json' with { type: 'json' };
import { PRICE } from './model.js';

const DRINKS = [...PRICE].filter(([, price]) => price);
const clock = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' });
export function istNow(now = Date.now()) {
  const [day, time] = clock.format(now).split(' ');
  const hour = Number(time.slice(0, 2)), minute = Number(time.slice(3, 5));
  if (hour >= busy.open) return { day, hour, minute };
  // 00:00 up to opening time still belongs to the previous trading day
  return { day: clock.format(now - 864e5).split(' ')[0], hour: hour + 24, minute };
}
export const isOpen = hour => hour >= busy.open && hour < busy.close;
export const hhmm = (hour, minute = 0) => `${String(hour % 24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

function random(seed) {
  let a = 2166136261;
  for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const weekday = day => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
const crowd = (day, hour) => busy.week[weekday(day)][hour] ?? 0;

export function level(day, hour) {
  const v = crowd(day, hour);
  return v === 0 ? 'Closed' : v >= 80 ? 'Rush' : v >= 50 ? 'Busy' : 'Quiet';
}

// every simulated order of `day` that has happened by `now`
export function rushRecords(day, now = Date.now()) {
  const today = istNow(now), out = [];
  if (day > today.day) return out;
  const roll = random(day);
  let number = 100;
  for (let hour = busy.open; hour < busy.close; hour++) {
    const expected = busy.ordersPerHourAtPeak * (crowd(day, hour) / 100);
    const count = Math.max(0, Math.round(expected * (0.6 + roll() * 0.8))); // quiet and rushed hours both happen
    const minutes = Array.from({ length: count }, () => Math.floor(roll() * 60)).sort((a, b) => a - b);
    for (const minute of minutes) {
      const r = roll(), [item, price] = DRINKS[Math.floor(roll() * DRINKS.length)];
      if (day === today.day && (hour > today.hour || (hour === today.hour && minute > today.minute))) continue;
      out.push({ day, hour, minute, order: String(++number), type: r < 0.45 ? 'Dine-in' : r < 0.8 ? 'Takeaway' : 'Delivery', paise: price * 100, status: 'paid', items: [[item, 1]] });
    }
  }
  return out;
}
