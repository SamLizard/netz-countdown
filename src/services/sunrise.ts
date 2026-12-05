import type { ZmanimData } from '@/types';
import { hebrewDateFor, sunriseFor, toDateKey } from './calendarParser';

/** Sunrise times typed by the user, by local date key ("YYYY-MM-DD" → "HH:MM:SS", 24 h). */
export type SunriseOverrides = Record<string, string>;

/** Where sunrise times come from: the imported calendar (optional) and the user's own times, which win. */
export interface SunriseSource {
  data: ZmanimData | null;
  overrides: SunriseOverrides;
}

export interface DaySunrise {
  date: Date;
  hebrewDate?: string;
  /** True when the time comes from the user, not the calendar. */
  edited: boolean;
}

const CLOCK_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
const pad = (value: number) => String(value).padStart(2, '0');

/** "6:20", "06:20" or "06:20:30" → "06:20:00" / "06:20:30"; null when not a valid 24 h time. */
export function normalizeClock(value: string): string | null {
  const match = CLOCK_RE.exec(value.trim());
  if (!match) return null;
  const [h, m, s] = [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
  if (h > 23 || m > 59 || s > 59) return null;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Local date at the given "HH:MM:SS" (never through UTC). */
export function atClock(day: Date, clock: string): Date | null {
  const normalized = normalizeClock(clock);
  if (!normalized) return null;
  const [h, m, s] = normalized.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, s);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** The day's sunrise: the user's time if there is one, else the calendar's. */
export function sunriseOn(source: SunriseSource, day: Date): DaySunrise | null {
  const override = source.overrides[toDateKey(day)];
  const edited = override ? atClock(day, override) : null;
  const date = edited ?? (source.data ? sunriseFor(source.data, day) : null);
  if (!date) return null;
  return { date, hebrewDate: source.data ? hebrewDateFor(source.data, day) : undefined, edited: !!edited };
}

/** Keeps valid entries from today on; older days are of no use. */
export function cleanOverrides(raw: unknown, today: Date): SunriseOverrides {
  const result: SunriseOverrides = {};
  if (!raw || typeof raw !== 'object') return result;
  const todayKey = toDateKey(today);
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const clock = typeof value === 'string' ? normalizeClock(value) : null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && key >= todayKey && clock) result[key] = clock;
  }
  return result;
}
