import { useEffect } from 'react';

/**
 * Keeps the screen on while `active` (hands are on the guitar, not the phone).
 * The browser drops the lock when the page is hidden, so it is requested
 * again when the page becomes visible. Unsupported browsers are ignored.
 */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null;
    let cancelled = false;

    const request = async () => {
      try {
        const acquired = await navigator.wakeLock.request('screen');
        if (cancelled) acquired.release();
        else lock = acquired;
      } catch {
        // Denied (battery saver, permissions): practice still works.
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') request();
    };

    request();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
