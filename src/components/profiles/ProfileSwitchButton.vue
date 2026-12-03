<template>
  <v-btn
    class="profile-switch"
    :class="{ 'profile-switch--dim': dimmed }"
    variant="text"
    :prepend-icon="mdiSwapHorizontal"
    :aria-label="$t('profiles.switchTo', { name: profiles.nameOf(profiles.other) })"
    @click="toggle"
  >
    <span class="profile-switch__name"><bdi>{{ profiles.nameOf(profiles.active) }}</bdi></span>
  </v-btn>
  <v-snackbar v-model="snackbar" :timeout="4000" location="bottom">{{ message }}</v-snackbar>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiSwapHorizontal } from '@mdi/js';
import { useProfilesStore } from '@/stores/profiles';
import { toDateKey } from '@/services/calendarParser';
import { formatClock } from '@/services/countdown';
import { mainReturnTime } from '@/services/profiles';

/** One tap on the countdown screen: use the other profile. Shows the name of the profile in use. */
const props = defineProps<{ dimmed: boolean; sunrise: Date | null }>();
const { t } = useI18n();
const profiles = useProfilesStore();
const snackbar = ref(false);
const message = ref('');

function toggle() {
  profiles.activate(profiles.other);
  const using = t('profiles.nowUsing', { name: profiles.nameOf(profiles.active) });
  let back = '';
  if (profiles.active === 1 && profiles.autoReturn) {
    const now = new Date();
    const at = mainReturnTime(props.sunrise, now);
    const today = toDateKey(at) === toDateKey(now);
    back = t(today ? 'profiles.backAt' : 'profiles.backTomorrowAt', { name: profiles.nameOf(0), time: formatClock(at, false) });
  }
  message.value = back ? `${using} ${back}` : using;
  snackbar.value = true;
}
</script>

<style scoped>
.profile-switch {
  flex: none;
  opacity: 0.8;
  min-block-size: 44px;
  text-transform: none;
  letter-spacing: normal;
}

.profile-switch--dim:not(:focus-visible) {
  opacity: 0.25;
}

.profile-switch__name {
  display: inline-block;
  max-inline-size: 30vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
