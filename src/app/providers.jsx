import { useEffect } from 'react';
import { useAppliedTheme } from '../hooks/useAppliedTheme.js';
import { isSupabaseConfigured } from '../infrastructure/supabase/config.js';
import { AUTH_STATUS, useSyncStore } from '../store/syncStore.js';

export default function AppProviders({ children }) {
  useAppliedTheme();
  useCloudSync();
  return children;
}

/** Starts cloud sync in the background when configured; the app never waits for it. */
function useCloudSync() {
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let stop = null;
    let cancelled = false;
    import('./syncBootstrap.js')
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
