import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import type { RelativeStep, StepsList } from '@/types';
import {
  emptyList,
  LABEL_MAX,
  NAME_MAX,
  newStepId,
  OFFSET_MAX,
  OFFSET_MIN,
  validateStep,
  validateSunriseLabel,
  type StepError
} from '@/services/steps';
import { useProfilesStore } from './profiles';

/** One list per profile. The single-list key is still written (active list) for older cached versions. */
const STORAGE_KEY = 'netz.steps.v2';
const LEGACY_KEY = 'netz.steps.v1';

type StepInput = Pick<RelativeStep, 'label' | 'offsetSeconds'>;

const isValidStored = (s: unknown): s is RelativeStep => {
  const step = s as Partial<RelativeStep> | null;
  return (
    !!step &&
    typeof step.id === 'string' &&
    typeof step.label === 'string' &&
    step.label.trim().length > 0 &&
    step.label.length <= LABEL_MAX &&
    Number.isInteger(step.offsetSeconds) &&
    step.offsetSeconds !== 0 &&
    (step.offsetSeconds as number) >= OFFSET_MIN &&
    (step.offsetSeconds as number) <= OFFSET_MAX
  );
};

/** Missing or invalid stored value = empty list (the app then behaves as without steps). */
function parseList(value: unknown): StepsList {
  const raw = value as Partial<StepsList> | null;
  if (!raw || typeof raw !== 'object') return emptyList();
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, NAME_MAX) : '',
    sunriseLabel: typeof raw.sunriseLabel === 'string' && raw.sunriseLabel.trim() ? raw.sunriseLabel : null,
    steps: Array.isArray(raw.steps) ? raw.steps.filter(isValidStored) : []
  };
}

const clone = (list: StepsList): StepsList => ({ ...list, steps: list.steps.map((s) => ({ ...s })) });

/** Existing users: both profiles start with their current list. */
function load(): [StepsList, StepsList] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { lists?: unknown } | null;
    if (saved && Array.isArray(saved.lists) && saved.lists.length === 2) return [parseList(saved.lists[0]), parseList(saved.lists[1])];
    const legacy = parseList(JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null'));
    return [legacy, clone(legacy)];
  } catch {
    return [emptyList(), emptyList()];
  }
}

export const useStepsStore = defineStore('steps', () => {
  const profiles = useProfilesStore();
  const lists = ref<[StepsList, StepsList]>(load());
  /** List of the profile in use. */
  const list = computed(() => lists.value[profiles.active]);
  /** Snapshot taken before the last remove / clear / apply, for Undo. Memory only. */
  const undoSnapshot = ref<StepsList | null>(null);

  const hasSteps = computed(() => list.value.steps.length > 0);
  const count = computed(() => list.value.steps.length);
  const sortedSteps = computed(() => [...list.value.steps].sort((a, b) => a.offsetSeconds - b.offsetSeconds));

  watch(
    lists,
    (value) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 2, lists: value }));
      localStorage.setItem(LEGACY_KEY, JSON.stringify({ schemaVersion: 1, ...list.value }));
    },
    // Immediate: data migrated from the old shape is stored at once.
    { deep: true, immediate: true }
  );
  // An undo snapshot belongs to the profile it was taken in.
  watch(() => profiles.active, () => (undoSnapshot.value = null));

  /** Same list in both profiles while the "steps" group is linked. Called after every change. */
  function sync() {
    if (profiles.links.steps) lists.value[profiles.other] = clone(list.value);
  }

  function setList(value: StepsList) {
    lists.value[profiles.active] = value;
  }

  const differs = () => JSON.stringify(lists.value[0]) !== JSON.stringify(lists.value[1]);

  function copyToOther() {
    lists.value[profiles.other] = clone(list.value);
  }

  const remember = () => (undoSnapshot.value = clone(list.value));

  function addStep(input: StepInput): StepError[] {
    const errors = validateStep(input, list.value);
    if (!errors.length) {
      list.value.steps.push({ id: newStepId(), label: input.label.trim(), offsetSeconds: input.offsetSeconds });
      sync();
    }
    return errors;
  }

  function updateStep(id: string, input: StepInput): StepError[] {
    const errors = validateStep(input, list.value, id);
    const step = list.value.steps.find((s) => s.id === id);
    if (!errors.length && step) {
      step.label = input.label.trim();
      step.offsetSeconds = input.offsetSeconds;
      sync();
    }
    return errors;
  }

  function removeStep(id: string) {
    remember();
    list.value.steps = list.value.steps.filter((s) => s.id !== id);
    sync();
  }

  /** Empty label = back to the localized default. */
  function setSunriseLabel(label: string): StepError[] {
    const errors = validateSunriseLabel(label, list.value);
    if (!errors.length) {
      list.value.sunriseLabel = label.trim() || null;
      sync();
    }
    return errors;
  }

  function setName(name: string) {
    list.value.name = name.slice(0, NAME_MAX);
    sync();
  }

  /** Result of a paste or file import (already validated by previewMerge). */
  function apply(result: StepsList) {
    remember();
    setList(clone(result));
    sync();
  }

  function clearSteps() {
    remember();
    list.value.steps = [];
    sync();
  }

  function undo() {
    if (!undoSnapshot.value) return;
    setList(undoSnapshot.value);
    undoSnapshot.value = null;
    sync();
  }

  return {
    list,
    hasSteps,
    count,
    sortedSteps,
    differs,
    copyToOther,
    addStep,
    updateStep,
    removeStep,
    setSunriseLabel,
    setName,
    apply,
    clearSteps,
    undo
  };
});
