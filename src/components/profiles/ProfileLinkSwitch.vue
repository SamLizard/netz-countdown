<template>
  <v-switch
    :model-value="profiles.links[group]"
    :label="$t('profiles.linked')"
    :hint="hint"
    persistent-hint
    color="primary"
    density="compact"
    class="link-switch"
    @update:model-value="toggle(!!$event)"
  >
    <template #prepend>
      <v-icon :icon="mdiLinkVariant" size="small" />
    </template>
  </v-switch>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiLinkVariant } from '@mdi/js';
import { useProfilesStore } from '@/stores/profiles';
import { useSettingsStore } from '@/stores/settings';
import { useStepsStore } from '@/stores/steps';
import type { ProfileGroup } from '@/services/profiles';

/**
 * "Same in both profiles" for one settings section. On: a change in one profile is made in the other.
 * Turning it back on copies the profile in use to the other one (after a confirmation when they differ).
 */
const props = defineProps<{ group: ProfileGroup }>();
const { t } = useI18n();
const profiles = useProfilesStore();
const settings = useSettingsStore();
const steps = useStepsStore();

const names = computed(() => ({ current: profiles.nameOf(profiles.active), other: profiles.nameOf(profiles.other) }));
const hint = computed(() => t(profiles.links[props.group] ? 'profiles.linkedOn' : 'profiles.linkedOff', names.value));

function toggle(value: boolean) {
  if (value) {
    const differs = props.group === 'steps' ? steps.differs() : settings.groupDiffers(props.group);
    if (differs && !window.confirm(t('profiles.linkConfirm', names.value))) return;
    if (props.group === 'steps') steps.copyToOther();
    else settings.copyGroupToOther(props.group);
  }
  profiles.setLinked(props.group, value);
}
</script>

<style scoped>
.link-switch :deep(.v-input__prepend) {
  margin-inline-end: 0.5rem;
  align-self: center;
}
</style>
