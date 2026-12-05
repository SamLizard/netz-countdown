<template>
  <section>
    <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ $t('profiles.title') }}</h3>
    <p class="text-caption text-medium-emphasis mb-3">{{ $t('profiles.hint') }}</p>
    <v-btn-toggle
      :model-value="profiles.active"
      mandatory
      divided
      variant="outlined"
      color="primary"
      class="profile-tabs mb-1"
      @update:model-value="profiles.activate"
    >
      <v-btn v-for="index in INDEXES" :key="index" :value="index" :prepend-icon="profiles.active === index ? mdiCheck : undefined">
        <span class="text-truncate"><bdi>{{ profiles.nameOf(index) }}</bdi></span>
      </v-btn>
    </v-btn-toggle>
    <p class="text-caption text-medium-emphasis mb-3">{{ $t('profiles.inUse', { name: profiles.nameOf(profiles.active) }) }}</p>
    <v-text-field
      :model-value="profiles.names[profiles.active] ?? ''"
      :label="$t('profiles.name')"
      :placeholder="defaultName"
      :hint="$t('profiles.nameHint')"
      :maxlength="PROFILE_NAME_MAX"
      persistent-placeholder
      persistent-hint
      variant="outlined"
      density="comfortable"
      class="mb-2"
      @update:model-value="profiles.setName(profiles.active, $event)"
    />
    <v-switch
      v-model="profiles.autoReturn"
      :label="$t('profiles.autoReturn', { main: profiles.nameOf(0) })"
      :hint="$t(profiles.autoReturn ? 'profiles.autoReturnOn' : 'profiles.autoReturnOff', { main: profiles.nameOf(0), other: profiles.nameOf(1) })"
      persistent-hint
      color="primary"
      class="mb-2"
    />
    <v-switch
      v-model="profiles.showSwitch"
      :label="$t('profiles.showSwitch')"
      :hint="$t('profiles.showSwitchHint')"
      persistent-hint
      color="primary"
    />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiCheck } from '@mdi/js';
import { useProfilesStore } from '@/stores/profiles';
import { PROFILE_NAME_MAX, type ProfileIndex } from '@/services/profiles';

const INDEXES: ProfileIndex[] = [0, 1];
const { t } = useI18n();
const profiles = useProfilesStore();
const defaultName = computed(() => t(profiles.active === 0 ? 'profiles.defaultMain' : 'profiles.defaultAlternative'));
</script>

<style scoped>
.profile-tabs {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  width: 100%;
}
</style>
