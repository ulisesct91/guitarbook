import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncNetworkError } from './remoteSongApi.js';
import { AccountMismatchError } from './syncEngine.js';
import { SYNC_STATE, createSyncScheduler } from './syncScheduler.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(options = {}) {
  const states = [];
  const runSync = options.runSync ?? vi.fn(async () => ({ pushed: 0, pulled: 0, conflicts: 0, errors: [] }));
  const scheduler = createSyncScheduler({
    runSync,
    onChange: (state) => states.push(state.status),
    debounceMs: 1000,
    retryDelaysMs: [5000, 20000],
    now: () => '2026-01-01T00:00:00.000Z',
    ...options,
  });
  return { scheduler, runSync, states };
}

describe('createSyncScheduler', () => {
  it('debounces bursts of requests into one round', async () => {
    const { scheduler, runSync } = setup();
    scheduler.request();
    scheduler.request();
    await vi.advanceTimersByTimeAsync(500);
    scheduler.request();
    expect(runSync).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(runSync).toHaveBeenCalledTimes(1);
    expect(scheduler.getState()).toMatchObject({ status: SYNC_STATE.IDLE, lastSyncedAt: '2026-01-01T00:00:00.000Z' });
  });

  it('never runs two rounds at once and repeats once for changes made meanwhile', async () => {
    let finish;
    const runSync = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    const { scheduler } = setup({ runSync });
    scheduler.syncNow();
    scheduler.syncNow();
    scheduler.syncNow();
    expect(runSync).toHaveBeenCalledTimes(1);
    finish({ errors: [] });
    await vi.advanceTimersByTimeAsync(0);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('retries network failures with growing delays and reports offline', async () => {
    const runSync = vi.fn(async () => {
      throw new SyncNetworkError(new TypeError('Failed to fetch'));
    });
    const { scheduler } = setup({ runSync });
    await scheduler.syncNow();
    expect(scheduler.getState().status).toBe(SYNC_STATE.OFFLINE);
    await vi.advanceTimersByTimeAsync(4999);
    expect(runSync).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(runSync).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(20000);
    expect(runSync).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(20000);
    expect(runSync).toHaveBeenCalledTimes(4);
  });

  it('does not try while the browser is offline', async () => {
    const { scheduler, runSync } = setup({ isOnline: () => false });
    await scheduler.syncNow();
    expect(runSync).not.toHaveBeenCalled();
    expect(scheduler.getState().status).toBe(SYNC_STATE.OFFLINE);
  });

  it('stops retrying when the device belongs to another account', async () => {
    const runSync = vi.fn(async () => {
      throw new AccountMismatchError('a', 'b');
    });
    const { scheduler } = setup({ runSync });
    await scheduler.syncNow();
    expect(scheduler.getState().status).toBe(SYNC_STATE.ACCOUNT_MISMATCH);
    await vi.advanceTimersByTimeAsync(60000);
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('reports songs the server rejected as an error without retrying in a loop', async () => {
    const runSync = vi.fn(async () => ({ errors: [{ songId: 'x', error: new Error('bad') }] }));
    const { scheduler } = setup({ runSync });
    await scheduler.syncNow();
    expect(scheduler.getState()).toMatchObject({ status: SYNC_STATE.ERROR });
    await vi.advanceTimersByTimeAsync(60000);
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('does nothing after stop', async () => {
    const { scheduler, runSync } = setup();
    scheduler.request();
    scheduler.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(runSync).not.toHaveBeenCalled();
  });
});
