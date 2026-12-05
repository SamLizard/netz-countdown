<template>
  <v-dialog v-model="open" max-width="480" scrollable>
    <v-card rounded="xl">
      <v-card-title class="settings-header d-flex align-center justify-space-between">
        <div>
          <h2 class="text-h6">{{ $t('settings.title') }}</h2>
          <p class="text-caption text-medium-emphasis">{{ $t('settings.savedAutomatically') }}</p>
        </div>
        <v-btn :icon="mdiClose" variant="text" :aria-label="$t('settings.close')" @click="open = false" />
      </v-card-title>

      <v-card-text class="settings-body">
        <LanguageSelection />
        <CalendarSection :now="now" class="settings-section" />
        <SunriseSection :now="now" class="settings-section" />
        <ProfilesSection class="settings-section" />
        <StepsSettingsSection class="settings-section" />
        <DisplaySettings />
        <ScreenSettings
          :wake-lock-supported="wakeLockSupported"
          :wake-lock-active="wakeLockActive"
          :wake-lock-denied="wakeLockDenied"
          :wake-lock-trace="wakeLockTrace"
          :has-target="hasTarget"
        />

        <template v-if="!isStandalone">
          <v-btn block color="primary" variant="tonal" :prepend-icon="mdiCellphoneArrowDown" @click="guideOpen = true">
            {{ $t('install.open') }}
          </v-btn>
        </template>
        <p class="text-caption text-medium-emphasis">
          {{ $t('settings.build') }} <bdi dir="ltr">{{ build }}</bdi>
        </p>
      </v-card-text>
    </v-card>
  </v-dialog>
  <InstallGuideDialog v-model="guideOpen" />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { mdiCellphoneArrowDown, mdiClose } from '@mdi/js';
import { useInstallPrompt } from '@/composables/useInstallPrompt';
import { useSunriseStore } from '@/stores/sunrise';
import { resolveTarget } from '@/services/countdown';
import CalendarSection from './CalendarSection.vue';
import DisplaySettings from './DisplaySettings.vue';
import InstallGuideDialog from './InstallGuideDialog.vue';
import LanguageSelection from './LanguageSelection.vue';
import ScreenSettings from './ScreenSettings.vue';
import StepsSettingsSection from './steps/StepsSettingsSection.vue';
import SunriseSection from './SunriseSection.vue';
import ProfilesSection from './profiles/ProfilesSection.vue';

declare const __APP_BUILD__: string;

const props = defineProps<{
  now: Date;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  wakeLockDenied: boolean;
  wakeLockTrace: string[];
}>();
const open = defineModel<boolean>({ required: true });

const sunriseStore = useSunriseStore();
const hasTarget = computed(() => resolveTarget(sunriseStore.source, props.now) !== null);
const { isStandalone } = useInstallPrompt();
const guideOpen = ref(false);
const build = __APP_BUILD__;
</script>

<style scoped>
.settings-header {
  border-block-end: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.settings-header > .v-btn {
  flex: none;
}

.settings-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
}

.settings-section {
  padding: clamp(0.75rem, 3vw, 1rem);
  border-radius: 0.75rem;
  background-color: rgba(var(--v-theme-on-surface), 0.05);
}

.settings-body :deep(.v-btn--block:not(.v-btn--icon)) {
  grid-template-columns: max-content minmax(0, 1fr) max-content;
  min-block-size: 44px;
  height: auto;
  padding-block: 0.5rem;
  letter-spacing: normal;
  text-transform: none;
}

.settings-body :deep(.v-btn--block > .v-btn__content) {
  display: block;
  min-inline-size: 0;
  white-space: normal;
  line-height: 1.3;
  text-align: center;
  overflow-wrap: anywhere;
}
</style>
