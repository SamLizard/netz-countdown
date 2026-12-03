<template>
  <b dir="ltr" class="sunrise-clock">
    <button
      v-if="editable"
      type="button"
      class="sunrise-clock__button"
      :aria-label="$t('sunrise.editAria', { time: clock })"
      @click="emit('edit')"
      @pointerdown.stop
    >{{ clock }}<v-icon v-if="edited" :icon="mdiPencil" size="0.85em" class="sunrise-clock__mark" /></button>
    <template v-else>{{ clock }}<v-icon v-if="edited" :icon="mdiPencil" size="0.85em" class="sunrise-clock__mark" :aria-label="$t('sunrise.edited')" /></template>
  </b>
</template>

<script setup lang="ts">
import { mdiPencil } from '@mdi/js';

/** A clock on the countdown footer; shows a pencil when the user typed the sunrise time, and can open the editor. */
defineProps<{ clock: string; edited?: boolean; editable?: boolean }>();
const emit = defineEmits<{ edit: [] }>();
</script>

<style scoped>
.sunrise-clock__button {
  position: relative;
  color: inherit;
  font: inherit;
  text-decoration: underline dotted;
  text-underline-offset: 0.2em;
}

/* Larger touch area without changing the layout. */
.sunrise-clock__button::after {
  content: '';
  position: absolute;
  inset: -0.75rem -0.5rem;
}

.sunrise-clock__mark {
  margin-inline-start: 0.2em;
  vertical-align: baseline;
}
</style>
