import { useRegisterSW } from 'virtual:pwa-register/react';

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Registers the service worker and tells the user when the app is ready to
 * work offline or when a new version is waiting. Updating is the user's
 * choice so a song is never reloaded mid-practice or mid-edit.
 */
export default function AppUpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // An installed app can stay open for days: look for a new version regularly, not only at launch.
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;
      const checkForUpdate = () => {
        if (navigator.onLine) registration.update().catch(() => {});
      };
      setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
    },
    onRegisterError: (error) => console.error('Offline support could not be enabled', error),
  });

  if (!offlineReady && !needRefresh) return null;

  const dismiss = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  return (
    <div className="app-toast" role="status">
      <p className="app-toast__text">
        {needRefresh ? 'Hay una nueva versión de ICIAR himnario.' : 'ICIAR himnario ya funciona sin conexión.'}
      </p>
      <div className="app-toast__actions">
        {needRefresh && (
          <button type="button" className="button button--primary" onClick={() => updateServiceWorker(true)}>
            Actualizar
          </button>
        )}
        <button type="button" className="button button--quiet" onClick={dismiss}>
          {needRefresh ? 'Más tarde' : 'Entendido'}
        </button>
      </div>
    </div>
  );
}
