import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { useCalendarStore } from './calendar';
import { cleanOverrides, normalizeClock, type SunriseOverrides, type SunriseSource } from '@/services/sunrise';

const STORAGE_KEY = 'netz.sunriseOverrides.v1';

function load(): SunriseOverrides {
  try {
    return cleanOverrides(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'), new Date());
  } catch {
    return {};
  }
}

/** Sunrise times typed by the user for one day (another city), on top of the imported calendar. Device only. */
export const useSunriseStore = defineStore('sunrise', () => {
  const calendar = useCalendarStore();
  const overrides = ref<SunriseOverrides>(load());

  /** Everything the countdown needs to find a day's sunrise. */
  const source = computed<SunriseSource>(() => ({ data: calendar.calendar?.data ?? null, overrides: overrides.value }));

  function save() {
    overrides.value = cleanOverrides(overrides.value, new Date());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides.value));
  }

  // Drops past days from storage.
  save();

  /** Returns false when the time is not valid. */
  function set(dayKey: string, clock: string): boolean {
    const normalized = normalizeClock(clock);
    if (!normalized) return false;
    overrides.value = { ...overrides.value, [dayKey]: normalized };
    save();
    return true;
  }

  function clear(dayKey: string) {
    const rest = { ...overrides.value };
    delete rest[dayKey];
    overrides.value = rest;
    save();
  }

  return { overrides, source, set, clear };
});
