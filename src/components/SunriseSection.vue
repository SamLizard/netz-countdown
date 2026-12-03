<template>
  <section>
    <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ $t('sunrise.title') }}</h3>
    <p class="text-caption text-medium-emphasis mb-2">{{ $t('sunrise.hint') }}</p>
    <ul class="days text-body-2 mb-3">
      <li v-for="row in rows" :key="row.key">
        <span>{{ row.day }}</span>
        <b dir="ltr">{{ row.clock || $t('sunrise.none') }}</b>
        <span v-if="row.edited" class="text-medium-emphasis">
          <v-icon :icon="mdiPencil" size="small" class="me-1" />{{ $t('sunrise.edited') }}
        </span>
      </li>
    </ul>
    <v-btn block variant="tonal" color="primary" :prepend-icon="mdiClockEditOutline" @click="dialogOpen = true">
      {{ $t('sunrise.edit') }}
    </v-btn>
    <v-switch
      v-model="settings.sunriseTapToEdit"
      :label="$t('sunrise.tapToEdit')"
      :hint="$t('sunrise.tapToEditHint')"
      persistent-hint
      color="primary"
      class="mt-2"
    />
    <SunriseEditDialog v-model="dialogOpen" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClockEditOutline, mdiPencil } from '@mdi/js';
import { useSettingsStore } from '@/stores/settings';
import { useSunriseStore } from '@/stores/sunrise';
import { toDateKey } from '@/services/calendarParser';
import { formatClock } from '@/services/countdown';
import { addDays, sunriseOn } from '@/services/sunrise';
import SunriseEditDialog from './SunriseEditDialog.vue';

const props = defineProps<{ now: Date }>();
const { t } = useI18n();
const settings = useSettingsStore();
const store = useSunriseStore();
const dialogOpen = ref(false);

const rows = computed(() =>
  [0, 1].map((offset) => {
    const day = addDays(props.now, offset);
    const sunrise = sunriseOn(store.source, day);
    return {
      key: toDateKey(day),
      day: t(offset === 0 ? 'sunrise.today' : 'sunrise.tomorrow'),
      clock: sunrise ? formatClock(sunrise.date) : '',
      edited: sunrise?.edited ?? false
    };
  })
);
</script>

<style scoped>
.days {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 0.25rem;
}

.days li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.5rem;
}
</style>
