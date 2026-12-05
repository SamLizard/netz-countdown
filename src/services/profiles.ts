import { LATE_WINDOW_SECONDS } from './countdown';
import { clampFarRefresh, validFinalSeconds } from './refresh';
import { addDays } from './sunrise';

/** Index of a profile: 0 is the main one (the one auto-return goes back to), 1 the alternative. */
export type ProfileIndex = 0 | 1;
export const PROFILE_NAME_MAX = 24;

/** Settings that belong to a profile. Language and notices are shared by the whole app. */
export interface ProfileSettings {
  blackBackground: boolean;
  hideFarDigits: boolean;
  warningMinutes: number;
  keepAwake: boolean;
  dimWhenIdle: boolean;
  autoSleep: boolean;
  farRefreshSeconds: number;
  finalRefreshSeconds: number;
}

/** Groups the user can keep "the same in both profiles". */
export type ProfileGroup = 'steps' | 'display' | 'battery';
export const PROFILE_GROUPS: ProfileGroup[] = ['steps', 'display', 'battery'];

export const SETTINGS_GROUPS: Record<Exclude<ProfileGroup, 'steps'>, (keyof ProfileSettings)[]> = {
  display: ['blackBackground', 'hideFarDigits', 'warningMinutes'],
  battery: ['keepAwake', 'dimWhenIdle', 'autoSleep', 'farRefreshSeconds', 'finalRefreshSeconds']
};

export function groupOf(key: keyof ProfileSettings): Exclude<ProfileGroup, 'steps'> {
  return SETTINGS_GROUPS.display.includes(key) ? 'display' : 'battery';
}

export const otherProfile = (index: ProfileIndex): ProfileIndex => (index === 0 ? 1 : 0);

const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

/** A valid profile from stored (untrusted) data; missing or bad values get the defaults. */
export function normalizeProfile(raw: unknown): ProfileSettings {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof ProfileSettings, unknown>>;
  const warning = Number(p.warningMinutes);
  return {
    blackBackground: bool(p.blackBackground, true),
    hideFarDigits: bool(p.hideFarDigits, false),
    warningMinutes: Number.isInteger(warning) && warning >= 1 && warning <= 30 ? warning : 8,
    keepAwake: bool(p.keepAwake, true),
    dimWhenIdle: bool(p.dimWhenIdle, false),
    autoSleep: bool(p.autoSleep, false),
    farRefreshSeconds: clampFarRefresh(p.farRefreshSeconds ?? 60),
    finalRefreshSeconds: validFinalSeconds(p.finalRefreshSeconds)
  };
}

/** Name typed by the user; empty = the localized default name. */
export function cleanProfileName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, PROFILE_NAME_MAX);
  return trimmed || null;
}

/**
 * Auto-return: the alternative profile lasts for the countdown day it was chosen on
 * (until that day's sunrise + the late window), then the main profile comes back.
 */
/** When an alternative profile chosen now comes back to the main one: end of the countdown day. */
export function mainReturnTime(sunrise: Date | null, now: Date): Date {
  if (sunrise) return new Date(sunrise.getTime() + LATE_WINDOW_SECONDS * 1000);
  return addDays(now, 1);
}

export function shouldReturnToMain(active: ProfileIndex, autoReturn: boolean, chosenForDay: string | null, dayKey: string): boolean {
  return autoReturn && active === 1 && chosenForDay !== null && chosenForDay !== dayKey;
}
