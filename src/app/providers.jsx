import { useEffect } from 'react';
import { ensureBundledSongs } from '../features/songs/services/bundledSongs.js';
import { useAppliedTheme } from '../hooks/useAppliedTheme.js';
import { isSupabaseConfigured } from '../infrastructure/supabase/config.js';
import { AUTH_STATUS, useSyncStore } from '../store/syncStore.js';

export default function AppProviders({ children }) {
  useAppliedTheme();
  useBundledSongs();
  useCloudSync();
  return children;
}

function useBundledSongs() {
  useEffect(() => {
    ensureBundledSongs();
  }, []);
}

/** Starts cloud sync in the background when configured; the app never waits for it. */
function useCloudSync() {
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let stop = null;
    let cancelled = false;
    // The bundled songs go first, so the first sync already settles their ids.
    Promise.all([import('./syncBootstrap.js'), ensureBundledSongs()])
      .then(([module]) => module)
      .then(({ startSync }) => startSync())
      .then((stopSync) => {
        if (cancelled) stopSync();
        else stop = stopSync;
      })
      .catch((error) => {
        console.error('Cloud sync could not start', error);
        useSyncStore.setState({ authStatus: AUTH_STATUS.UNAVAILABLE });
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
}
