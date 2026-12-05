export const DEFAULT_FINAL_SECONDS = 20;
export const MIN_FINAL_SECONDS = 1;
export const MAX_FINAL_SECONDS = 1800;

/** Allowed range for the "refresh while sunrise is far" step, in seconds. */
export const FAR_REFRESH_MIN = 1;
export const FAR_REFRESH_MAX = 3600;

export function clampFarRefresh(value: unknown): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(FAR_REFRESH_MAX, Math.max(FAR_REFRESH_MIN, n)) : 60;
}

export function validFinalSeconds(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_FINAL_SECONDS && value <= MAX_FINAL_SECONDS
    ? value
    : DEFAULT_FINAL_SECONDS;
}
