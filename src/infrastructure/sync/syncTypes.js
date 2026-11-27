// Shared by the sync engine, the scheduler and the UI state, kept apart so the
// UI does not load the whole engine.

export const SYNC_STATE = Object.freeze({
  IDLE: 'idle',
  SYNCING: 'syncing',
  OFFLINE: 'offline',
  ERROR: 'error',
  ACCOUNT_MISMATCH: 'account-mismatch',
});

export const CONFLICT_CHOICES = Object.freeze({
  KEEP_LOCAL: 'keep-local',
  KEEP_REMOTE: 'keep-remote',
  KEEP_BOTH: 'keep-both',
});

/** The device holds songs synced with another account; syncing would mix them. */
export class AccountMismatchError extends Error {
  constructor(ownerId, userId) {
    super(`This device syncs with account ${ownerId}, not ${userId}`);
    this.name = 'AccountMismatchError';
  }
}
