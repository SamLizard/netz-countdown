import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';

const REQUEST_TIMEOUT_MS = 2000;
const MAX_RETRIES = 3;

/**
 * Keeps the screen on while `enabled` is true and the page is visible.
 * iOS releases the lock when the app goes to the background, so it is requested again on return.
 */
export function useWakeLock(enabled: Ref<boolean>) {
  const supported = typeof navigator !== 'undefined' && typeof navigator.wakeLock?.request === 'function';
  const active = ref(false);
  const permissionDenied = ref(false);
  const trace = ref<string[]>([]);
  const started = performance.now();
  let sentinel: WakeLockSentinel | null = null;
  let mounted = false;
  let generation = 0;
  let requestTimer: number | undefined;
  let requestFromGesture = false;
  let retryTimer: number | undefined;
  let retries = 0;
  let lostFocus = false;
  const rearmOnFirstTap = ref(false);
  let rearming = false;
  const showPrompt = computed(() => supported && enabled.value && (rearmOnFirstTap.value || permissionDenied.value));

  function record(event: string) {
    const elapsed = ((performance.now() - started) / 1000).toFixed(1);
    trace.value = [...trace.value.slice(-15), `${elapsed}s ${event}`];
  }

  const canAcquire = () => mounted && supported && enabled.value && document.visibilityState === 'visible';

  function retry(reason: unknown) {
    if (!canAcquire() || retryTimer !== undefined) return;
    if (retries >= MAX_RETRIES) {
      console.warn('Screen wake lock unavailable after retries', reason);
      return;
    }
    retryTimer = window.setTimeout(() => {
      retryTimer = undefined;
      void acquire();
    }, 500 * 2 ** retries++);
  }

  function clearRequest() {
    window.clearTimeout(requestTimer);
    requestTimer = undefined;
    requestFromGesture = false;
  }

  function releaseLock(lock: WakeLockSentinel) {
    if (!lock.released) void lock.release().catch(error => console.warn('Screen wake lock release failed', error));
  }

  async function acquire(fromGesture = false) {
    if (!canAcquire() || rearming || (sentinel && !sentinel.released)) return;
    if (permissionDenied.value && !fromGesture) return;
    if (requestTimer !== undefined && (!fromGesture || requestFromGesture)) return;
    clearRequest();
    sentinel = null;
    active.value = false;
    requestFromGesture = fromGesture;
    const request = ++generation;
    record(fromGesture ? 'request: gesture' : 'request: automatic');
    // A request interrupted by iOS suspension may never settle.
    requestTimer = window.setTimeout(() => {
      generation++;
      clearRequest();
      record('timeout');
      if (permissionDenied.value) console.warn('Screen wake lock retry timed out');
      else retry('Request timed out');
    }, REQUEST_TIMEOUT_MS);
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (request !== generation || !canAcquire()) {
        releaseLock(lock);
        return;
      }
      clearRequest();
      permissionDenied.value = false;
      if (lock.released) {
        record('already released');
        retry('Browser returned a released lock');
        return;
      }
      sentinel = lock;
      active.value = true;
      if (fromGesture) rearmOnFirstTap.value = false;
      record('granted');
      lock.addEventListener('release', () => {
        if (sentinel !== lock) return;
        sentinel = null;
        active.value = false;
        record(rearming ? 'released for gesture' : 'released by browser');
        if (!rearming) retry('Browser released the lock');
      }, { once: true });
    } catch (error) {
      if (request !== generation) return;
      record(`request failed: ${error instanceof DOMException ? error.name : 'unknown'}`);
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        permissionDenied.value = true;
        console.warn('Screen wake lock permission denied', error);
      } else {
        retry(error);
      }
    } finally {
      if (request === generation) clearRequest();
    }
  }

  function cancelRetry() {
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
  }

  function release() {
    generation++;
    clearRequest();
    cancelRetry();
    rearming = false;
    lostFocus = false;
    const lock = sentinel;
    sentinel = null;
    active.value = false;
    if (lock && !lock.released) {
      record('release requested');
      releaseLock(lock);
    }
  }

  function sync() {
    cancelRetry();
    retries = 0;
    if (canAcquire()) void acquire();
    else release();
  }

  async function activate(event: MouseEvent) {
    if (!event.isTrusted || navigator.userActivation?.isActive === false || !canAcquire()) return;
    if (rearming || requestFromGesture) return;
    cancelRetry();
    retries = 0;
    const lock = sentinel;
    if (rearmOnFirstTap.value && lock && !lock.released) {
      // Unlike an automatic retry, a real tap can replace a launch lock even if iOS still reports it held.
      rearming = true;
      const request = ++generation;
      record('gesture: release launch lock');
      try {
        await lock.release();
      } catch (error) {
        if (request === generation) {
          rearming = false;
          record('gesture: release failed');
        }
        console.warn('Screen wake lock release failed', error);
        return;
      }
      if (request !== generation) return;
      rearming = false;
      if (sentinel === lock) sentinel = null;
      active.value = false;
    }
    void acquire(true);
  }

  function onVisibility() {
    record(`visibility: ${document.visibilityState}; ${active.value ? 'held' : 'not held'}`);
    sync();
  }

  function onPageHide() {
    record(`pagehide; ${active.value ? 'held' : 'not held'}`);
    release();
  }

  function onBlur() {
    lostFocus = true;
  }

  function onFocus() {
    if (lostFocus && !rearming) release();
    lostFocus = false;
    sync();
  }

  watch(enabled, (value) => {
    record(value ? 'wake lock enabled' : 'wake lock disabled');
    if (!value) {
      permissionDenied.value = false;
      rearmOnFirstTap.value = false;
    }
    sync();
  });
  onMounted(() => {
    mounted = true;
    rearmOnFirstTap.value = enabled.value && 'standalone' in navigator && navigator.standalone === true;
    record(`launch: ${enabled.value ? 'enabled' : 'disabled'}; ${document.visibilityState}`);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('click', activate, { capture: true });
    window.addEventListener('pageshow', sync);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pagehide', onPageHide);
    sync();
  });

  onUnmounted(() => {
    mounted = false;
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('click', activate, { capture: true });
    window.removeEventListener('pageshow', sync);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pagehide', onPageHide);
    release();
  });

  return { supported, active, permissionDenied, trace, showPrompt, activate };
}
