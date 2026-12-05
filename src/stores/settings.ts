import { defineStore } from 'pinia';
import { computed, ref, watch, type WritableComputedRef } from 'vue';
import { i18n, isLocale, RTL_LOCALES, type LocaleCode } from '@/i18n';
import { groupOf, normalizeProfile, otherProfile, SETTINGS_GROUPS, type ProfileGroup, type ProfileSettings } from '@/services/profiles';
import { useProfilesStore } from './profiles';

export { FAR_REFRESH_MAX, FAR_REFRESH_MIN, clampFarRefresh } from '@/services/refresh';

const STORAGE_KEY = 'netz.settings.v1';

/**
 * Stored shape. The flat profile fields (from before profiles existed) are still written with the active
 * profile's values, so an older cached version of the app keeps working.
 */
interface SavedSettings extends Partial<ProfileSettings> {
  locale: LocaleCode;
  storageNoticeDismissed: boolean;
  sunriseTapToEdit: boolean;
  profiles: [ProfileSettings, ProfileSettings];
}

function load(): Partial<SavedSettings> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<SavedSettings>;
  } catch {
    return {};
  }
}

function defaultLocale(): LocaleCode {
  const language = navigator.language?.toLowerCase().split('-')[0];
  if (language === 'iw') return 'he'; // Legacy browser code for Hebrew.
  return isLocale(language) ? language : 'en';
}

/** Existing users: the second profile starts as an exact copy of their current settings. */
function loadProfiles(saved: Partial<SavedSettings>): [ProfileSettings, ProfileSettings] {
  if (Array.isArray(saved.profiles) && saved.profiles.length === 2) {
    return [normalizeProfile(saved.profiles[0]), normalizeProfile(saved.profiles[1])];
  }
  return [normalizeProfile(saved), normalizeProfile(saved)];
}

export const useSettingsStore = defineStore('settings', () => {
  const saved = load();
  const profileState = useProfilesStore();
  const locale = ref<LocaleCode>(isLocale(saved.locale) ? saved.locale : defaultLocale());
  const storageNoticeDismissed = ref(saved.storageNoticeDismissed ?? false);
  const sunriseTapToEdit = ref(saved.sunriseTapToEdit === true);
  const profiles = ref<[ProfileSettings, ProfileSettings]>(loadProfiles(saved));

  /** A setting of the profile in use. Writing it also writes the other profile when the group is linked. */
  function field<K extends keyof ProfileSettings>(key: K): WritableComputedRef<ProfileSettings[K]> {
    return computed({
      get: () => profiles.value[profileState.active][key],
      set: (value) => {
        profiles.value[profileState.active][key] = value;
        if (profileState.links[groupOf(key)]) profiles.value[profileState.other][key] = value;
      }
    });
  }

  const blackBackground = field('blackBackground');
  const keepAwake = field('keepAwake');
  const warningMinutes = field('warningMinutes');
  const hideFarDigits = field('hideFarDigits');
  const farRefreshSeconds = field('farRefreshSeconds');
  const finalRefreshSeconds = field('finalRefreshSeconds');
  const dimWhenIdle = field('dimWhenIdle');
  const autoSleep = field('autoSleep');

  /** True when the two profiles differ in this group. */
  function groupDiffers(group: Exclude<ProfileGroup, 'steps'>): boolean {
    const [a, b] = profiles.value;
    return SETTINGS_GROUPS[group].some((key) => a[key] !== b[key]);
  }

  /** Gives the other profile the values of the profile in use for this group. */
  function copyGroupToOther(group: Exclude<ProfileGroup, 'steps'>) {
    const from = profiles.value[profileState.active];
    const to = profiles.value[otherProfile(profileState.active)];
    const copy = <K extends keyof ProfileSettings>(key: K) => (to[key] = from[key]);
    SETTINGS_GROUPS[group].forEach(copy);
  }

  watch(
    [locale, storageNoticeDismissed, sunriseTapToEdit, profiles, () => profileState.active],
    () => {
      const value: SavedSettings = {
        ...profiles.value[profileState.active],
        locale: locale.value,
        storageNoticeDismissed: storageNoticeDismissed.value,
        sunriseTapToEdit: sunriseTapToEdit.value,
        profiles: profiles.value
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    },
    // Immediate: data migrated from the old shape is stored at once.
    { deep: true, immediate: true }
  );

  // Apply the language to vue-i18n (and so to Vuetify through its adapter) and to the document.
  watch(
    locale,
    (code) => {
      i18n.global.locale.value = code;
      document.documentElement.lang = code;
      document.documentElement.dir = RTL_LOCALES[code] ? 'rtl' : 'ltr';
      document.title = i18n.global.t('app.title');
    },
    { immediate: true }
  );

  return {
    locale,
    storageNoticeDismissed,
    sunriseTapToEdit,
    profiles,
    blackBackground,
    keepAwake,
    warningMinutes,
    hideFarDigits,
    farRefreshSeconds,
    finalRefreshSeconds,
    dimWhenIdle,
    autoSleep,
    groupDiffers,
    copyGroupToOther
  };
});
