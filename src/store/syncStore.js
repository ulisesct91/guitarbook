import { create } from 'zustand';
import { isSupabaseConfigured } from '../infrastructure/supabase/config.js';
import { SYNC_STATE } from '../infrastructure/sync/syncTypes.js';

export const AUTH_STATUS = Object.freeze({
  /** Cloud sync is not configured for this build (.env). */
  UNAVAILABLE: 'unavailable',
  LOADING: 'loading',
  SIGNED_OUT: 'signed-out',
  SIGNED_IN: 'signed-in',
});

/**
 * Account and cloud sync state. `controller` holds the actions once the sync
 * module has loaded (sendMagicLink, signInWithPassword, setPassword, signOut, syncNow, listConflicts,
 * resolveConflict); it stays null when sync is unavailable.
 */
export const useSyncStore = create(() => ({
  authStatus: isSupabaseConfigured ? AUTH_STATUS.LOADING : AUTH_STATUS.UNAVAILABLE,
  user: null,
  sync: { status: SYNC_STATE.IDLE, lastSyncedAt: null, error: null, lastResult: null },
  pendingCount: 0,
  conflictCount: 0,
  controller: null,
}));
