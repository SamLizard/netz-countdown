<template>
  <v-dialog v-model="open" max-width="420">
    <v-card rounded="xl">
      <v-card-title>{{ $t('sunrise.dialogTitle') }}</v-card-title>
      <v-card-text>
        <p class="text-body-2 mb-4">{{ $t('sunrise.dialogHint') }}</p>
        <v-btn-toggle v-model="dayOffset" mandatory divided variant="outlined" color="primary" class="day-toggle mb-4">
          <v-btn :value="0">{{ $t('sunrise.today') }}</v-btn>
          <v-btn :value="1">{{ $t('sunrise.tomorrow') }}</v-btn>
        </v-btn-toggle>
        <v-text-field
          v-model="time"
          type="time"
          step="1"
          :label="$t('sunrise.time')"
          :hint="calendarClock ? $t('sunrise.calendarTime', { time: calendarClock }) : $t('sunrise.noCalendarTime')"
          :error-messages="touched && !valid ? [$t('sunrise.invalid')] : []"
          persistent-hint
          variant="outlined"
          dir="ltr"
          @blur="touched = true"
        />
        <v-alert v-if="valid && passed" type="info" variant="tonal" density="compact" class="mt-3">
          {{ $t('sunrise.passed') }}
        </v-alert>
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-btn v-if="hasOverride" color="error" variant="text" @click="reset">
          {{ $t(calendarClock ? 'sunrise.reset' : 'sunrise.remove') }}
        </v-btn>
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ $t('sunrise.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!valid" @click="save">{{ $t('sunrise.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useSunriseStore } from '@/stores/sunrise';
import { toDateKey, sunriseFor } from '@/services/calendarParser';
import { formatClock, LATE_WINDOW_SECONDS, resolveTarget } from '@/services/countdown';
import { addDays, atClock, normalizeClock } from '@/services/sunrise';

/** Type the sunrise time of today or tomorrow by hand (another city, or no calendar). */
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ saved: [] }>();
const store = useSunriseStore();

const openedAt = ref(new Date());
const dayOffset = ref<0 | 1>(0);
const time = ref('');
const touched = ref(false);

const day = computed(() => addDays(openedAt.value, dayOffset.value));
const dayKey = computed(() => toDateKey(day.value));
const calendarDate = computed(() => (store.source.data ? sunriseFor(store.source.data, day.value) : null));
const calendarClock = computed(() => (calendarDate.value ? formatClock(calendarDate.value) : ''));
const hasOverride = computed(() => dayKey.value in store.overrides);
const valid = computed(() => normalizeClock(time.value) !== null);
/** Today's time already more than the late window ago: the countdown would show tomorrow. */
const passed = computed(() => {
  const date = dayOffset.value === 0 ? atClock(day.value, time.value) : null;
  return !!date && openedAt.value.getTime() - date.getTime() > LATE_WINDOW_SECONDS * 1000;
});

/** The day the countdown shows; without any sunrise, tomorrow from noon on. */
function defaultOffset(now: Date): 0 | 1 {
  const target = resolveTarget(store.source, now);
  if (target) return toDateKey(target.date) === toDateKey(now) ? 0 : 1;
  return now.getHours() >= 12 ? 1 : 0;
}

function fillTime() {
  touched.value = false;
  time.value = store.overrides[dayKey.value] ?? calendarClock.value;
}

watch(open, (value) => {
  if (!value) return;
  openedAt.value = new Date();
  dayOffset.value = defaultOffset(openedAt.value);
  fillTime();
});
watch(dayOffset, fillTime);

function save() {
  touched.value = true;
  // The calendar's own time is not an edit.
  if (normalizeClock(time.value) === calendarClock.value) store.clear(dayKey.value);
  else if (!store.set(dayKey.value, time.value)) return;
  emit('saved');
  open.value = false;
}

function reset() {
  store.clear(dayKey.value);
  emit('saved');
  open.value = false;
}
</script>

<style scoped>
.day-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  width: 100%;
}
</style>
