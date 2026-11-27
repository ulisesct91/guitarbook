import { useRegisterSW } from 'virtual:pwa-register/react';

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
        {needRefresh ? 'Hay una nueva versión de GuitarBook.' : 'GuitarBook ya funciona sin conexión.'}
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
