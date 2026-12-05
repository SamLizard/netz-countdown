import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { t } from '@/i18n';
import { cleanProfileName, otherProfile, PROFILE_GROUPS, PROFILE_NAME_MAX, type ProfileGroup, type ProfileIndex } from '@/services/profiles';

const STORAGE_KEY = 'netz.profiles.v1';

interface SavedProfiles {
  active: ProfileIndex;
  names: [string | null, string | null];
  /** true: the alternative profile lasts one countdown day, then the main one comes back. */
  autoReturn: boolean;
  /** Countdown day ("YYYY-MM-DD" of its sunrise) the alternative profile was chosen for. */
  chosenForDay: string | null;
  /** Groups kept the same in both profiles: a change in one is made in the other. */
  links: Record<ProfileGroup, boolean>;
  /** One-tap switch button on the countdown screen. */
  showSwitch: boolean;
}

function load(): Partial<SavedProfiles> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as unknown;
    return raw && typeof raw === 'object' ? (raw as Partial<SavedProfiles>) : {};
  } catch {
    return {};
  }
}

/** Which of the two profiles is in use, their names, and how they relate. The profile data lives in the settings and steps stores. */
export const useProfilesStore = defineStore('profiles', () => {
  const saved = load();
  const active = ref<ProfileIndex>(saved.active === 1 ? 1 : 0);
  const names = ref<[string | null, string | null]>([
    cleanProfileName(saved.names?.[0]),
    cleanProfileName(saved.names?.[1])
  ]);
  const autoReturn = ref(typeof saved.autoReturn === 'boolean' ? saved.autoReturn : true);
  const chosenForDay = ref<string | null>(typeof saved.chosenForDay === 'string' ? saved.chosenForDay : null);
  // Existing users start with two identical profiles; linked groups keep them identical until the user unlinks one.
  const links = ref<Record<ProfileGroup, boolean>>(
    Object.fromEntries(PROFILE_GROUPS.map((g) => [g, typeof saved.links?.[g] === 'boolean' ? saved.links[g] : true])) as Record<ProfileGroup, boolean>
  );
  const showSwitch = ref(saved.showSwitch === true);

  watch(
    [active, names, autoReturn, chosenForDay, links, showSwitch],
    () => {
      const value: SavedProfiles = {
        active: active.value,
        names: names.value,
        autoReturn: autoReturn.value,
        chosenForDay: chosenForDay.value,
        links: links.value,
        showSwitch: showSwitch.value
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    },
    { deep: true }
  );

  const other = computed(() => otherProfile(active.value));

  /** Name shown to the user: the typed one, or "Main" / "Alternative" in the current language. */
  function nameOf(index: ProfileIndex): string {
    return names.value[index]?.trim() || t(index === 0 ? 'profiles.defaultMain' : 'profiles.defaultAlternative');
  }

  /** Kept as typed (spaces included) so the field does not fight the keyboard; trimmed when shown. */
  function setName(index: ProfileIndex, value: string) {
    const next: [string | null, string | null] = [...names.value];
    next[index] = value.trim() ? value.slice(0, PROFILE_NAME_MAX) : null;
    names.value = next;
  }

  function activate(index: ProfileIndex) {
    active.value = index;
  }

  function setLinked(group: ProfileGroup, value: boolean) {
    links.value = { ...links.value, [group]: value };
  }

  return { active, other, names, autoReturn, chosenForDay, links, showSwitch, nameOf, setName, activate, setLinked };
});
