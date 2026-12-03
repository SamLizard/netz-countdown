import { computed, watch, type Ref } from 'vue';
import { useProfilesStore } from '@/stores/profiles';
import { toDateKey } from '@/services/calendarParser';
import { shouldReturnToMain } from '@/services/profiles';

/**
 * "Go back to the main profile every day": the alternative profile lasts for the countdown day it was chosen on.
 * That day ends when the countdown moves to the next sunrise (sunrise + 2 h), or at midnight without a sunrise.
 * Checked when the app opens and whenever that day changes, so it also works after days in the background.
 */
export function useProfileAutoReturn(now: Ref<Date>, sunrise: Ref<Date | null>) {
  const profiles = useProfilesStore();
  const dayKey = computed(() => toDateKey(sunrise.value ?? now.value));

  const check = () => {
    if (shouldReturnToMain(profiles.active, profiles.autoReturn, profiles.chosenForDay, dayKey.value)) profiles.activate(0);
  };
  // Before the watchers below: a stored choice from an earlier day must not be renewed on start.
  check();
  if (profiles.active === 1 && profiles.chosenForDay === null) profiles.chosenForDay = dayKey.value;

  watch(dayKey, check);
  watch(
    () => [profiles.active, profiles.autoReturn] as const,
    ([active]) => {
      if (active === 1) profiles.chosenForDay = dayKey.value;
    }
  );
}
