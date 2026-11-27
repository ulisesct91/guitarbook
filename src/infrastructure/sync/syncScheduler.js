import { AccountMismatchError, SYNC_STATE } from './syncTypes.js';

export { SYNC_STATE } from './syncTypes.js';

const DEFAULT_RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000];

/**
 * Decides when to sync: on request (debounced so a burst of edits makes one
 * round), never two rounds at once, and with growing delays after failures.
 * Knows nothing about the browser; triggers are wired by the caller.
 */
export function createSyncScheduler({
  runSync,
  onChange = () => {},
  isOnline = () => true,
  debounceMs = 1_500,
  retryDelaysMs = DEFAULT_RETRY_DELAYS_MS,
  setTimer = (callback, ms) => setTimeout(callback, ms),
  clearTimer = (id) => clearTimeout(id),
  now = () => new Date().toISOString(),
}) {
  let state = { status: SYNC_STATE.IDLE, lastSyncedAt: null, lastResult: null, error: null };
  let timer = null;
  let running = null;
  let rerun = false;
  let failures = 0;
  let stopped = false;

  function update(changes) {
    state = { ...state, ...changes };
    onChange(state);
  }

  function schedule(ms) {
    if (stopped) return;
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => {
      timer = null;
      run();
    }, ms);
  }

  async function run() {
    if (stopped) return undefined;
    if (running) {
      rerun = true;
      return running;
    }
    if (!isOnline()) {
      update({ status: SYNC_STATE.OFFLINE });
      return undefined;
    }

    update({ status: SYNC_STATE.SYNCING, error: null });
    running = (async () => {
      try {
        const result = await runSync();
        failures = 0;
        const hasErrors = result?.errors?.length > 0;
        update({
          status: hasErrors ? SYNC_STATE.ERROR : SYNC_STATE.IDLE,
          lastSyncedAt: now(),
          lastResult: result,
          error: hasErrors ? result.errors[0].error : null,
        });
      } catch (error) {
        if (error instanceof AccountMismatchError) {
          update({ status: SYNC_STATE.ACCOUNT_MISMATCH, error });
          return;
        }
        update({ status: error?.network ? SYNC_STATE.OFFLINE : SYNC_STATE.ERROR, error });
        const delay = retryDelaysMs[Math.min(failures, retryDelaysMs.length - 1)];
        failures += 1;
        schedule(delay);
      } finally {
        running = null;
        if (rerun) {
          rerun = false;
          schedule(0);
        }
      }
    })();
    return running;
  }

  return {
    /** Sync soon; repeated requests within the debounce window make one round. */
    request() {
      schedule(debounceMs);
    },
    /** Sync now (e.g. "Sync now" button, sign-in, back online). */
    syncNow() {
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
      return run();
    },
    getState: () => state,
    stop() {
      stopped = true;
      if (timer !== null) clearTimer(timer);
      timer = null;
    },
  };
}
