import { useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { SYNC_STATE } from '../../../infrastructure/sync/syncTypes.js';
import { AUTH_STATUS, useSyncStore } from '../../../store/syncStore.js';
import { formatDateTime } from './backupMessages.js';
import SyncConflicts from './SyncConflicts.jsx';

export default function SyncSection() {
  const authStatus = useSyncStore((state) => state.authStatus);

  return (
    <section className="settings-section" aria-labelledby="sync-title">
      <h2 id="sync-title" className="settings-section__title">
        Sincronización
      </h2>
      {authStatus === AUTH_STATUS.UNAVAILABLE && (
        <p className="settings-section__text">
          La sincronización entre dispositivos no está configurada. Tus canciones se guardan solo en este dispositivo; usa la
          copia de seguridad para llevarlas a otro.
        </p>
      )}
      {authStatus === AUTH_STATUS.LOADING && <p className="settings-section__meta">Comprobando tu cuenta…</p>}
      {authStatus === AUTH_STATUS.SIGNED_OUT && <SignInForm />}
      {authStatus === AUTH_STATUS.SIGNED_IN && <SignedInPanel />}
    </section>
  );
}

function getSignInErrorMessage(error) {
  if (error?.status === 429) return 'Has pedido varios correos seguidos. Espera un minuto y vuelve a intentarlo.';
  if (!navigator.onLine) return 'Sin conexión. Conéctate a internet para iniciar sesión.';
  const detail = error?.message ? ` (${error.message})` : '';
  return `No se pudo enviar el correo. Revisa el email e inténtalo de nuevo.${detail}`;
}

function getCodeErrorMessage(error) {
  if (!navigator.onLine) return 'Sin conexión. Conéctate a internet para iniciar sesión.';
  if (error?.status === 403 || error?.status === 400 || /expired|invalid/i.test(error?.message ?? '')) {
    return 'El código no es válido o caducó. Revisa el último correo o pide uno nuevo.';
  }
  const detail = error?.message ? ` (${error.message})` : '';
  return `No se pudo iniciar sesión.${detail}`;
}

const CODE_PATTERN = /^\d{6,10}$/;

function SignInForm() {
  const controller = useSyncStore((state) => state.controller);
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', error: null });

  async function sendEmail(event) {
    event?.preventDefault();
    setState({ status: 'sending', error: null });
    try {
      await controller.sendMagicLink(email.trim());
      setState({ status: 'sent', error: null });
    } catch (error) {
      console.error(error);
      setState({ status: 'idle', error });
    }
  }

  if (state.status === 'sent') {
    return (
      <CodeForm
        email={email.trim()}
        onResend={sendEmail}
        onChangeEmail={() => setState({ status: 'idle', error: null })}
      />
    );
  }

  return (
    <>
      <p className="settings-section__text">
        Inicia sesión para tener tus canciones en todos tus dispositivos. Sin conexión todo sigue funcionando y se sincroniza
        al volver.
      </p>
      <form className="sign-in-form" onSubmit={sendEmail}>
        <div className="form-field sign-in-form__field">
          <label htmlFor="sign-in-email">Email</label>
          <input
            id="sign-in-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <button type="submit" className="button button--primary" disabled={!controller || state.status === 'sending'}>
          {state.status === 'sending' ? 'Enviando…' : 'Continuar'}
        </button>
      </form>
      {state.error && <StatusMessage variant="error">{getSignInErrorMessage(state.error)}</StatusMessage>}
    </>
  );
}

/** Second step: type the code from the email (works inside the home-screen app), or open the link. */
function CodeForm({ email, onResend, onChangeEmail }) {
  const controller = useSyncStore((state) => state.controller);
  const [code, setCode] = useState('');
  const [state, setState] = useState({ status: 'idle', error: null });
  const cleanCode = code.replace(/\D/g, '');

  async function verify(event) {
    event.preventDefault();
    setState({ status: 'verifying', error: null });
    try {
      await controller.verifyEmailCode(email, cleanCode);
      // The auth listener switches this section to the signed-in panel.
    } catch (error) {
      console.error(error);
      setState({ status: 'idle', error });
    }
  }

  return (
    <>
      <p className="settings-section__text">
        Te enviamos un correo a <strong>{email}</strong>. Escribe aquí el código que contiene, o abre el enlace en este
        dispositivo.
      </p>
      <form className="sign-in-form" onSubmit={verify}>
        <div className="form-field sign-in-form__field">
          <label htmlFor="sign-in-code">Código del correo</label>
          <input
            id="sign-in-code"
            className="sign-in-form__code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={12}
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>
        <button
          type="submit"
          className="button button--primary"
          disabled={!CODE_PATTERN.test(cleanCode) || state.status === 'verifying'}
        >
          {state.status === 'verifying' ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      {state.error && <StatusMessage variant="error">{getCodeErrorMessage(state.error)}</StatusMessage>}
      <div className="settings-section__actions">
        <button type="button" className="button button--quiet" onClick={() => onResend()}>
          Enviar otro correo
        </button>
        <button type="button" className="button button--quiet" onClick={onChangeEmail}>
          Usar otro email
        </button>
      </div>
    </>
  );
}

function describeSyncState(sync, pendingCount) {
  switch (sync.status) {
    case SYNC_STATE.SYNCING:
      return { text: 'Sincronizando…' };
    case SYNC_STATE.OFFLINE:
      return { text: 'Sin conexión. Tus cambios se guardan aquí y se sincronizarán al volver.' };
    case SYNC_STATE.ACCOUNT_MISMATCH:
      return {
        error: true,
        text: 'Este dispositivo ya sincroniza con otra cuenta. Para no mezclar canciones, la sincronización está en pausa: cierra sesión y entra con la cuenta anterior.',
      };
    case SYNC_STATE.ERROR:
      return { error: true, text: 'Algunos cambios no se pudieron sincronizar. Se volverá a intentar automáticamente.' };
    default:
      if (pendingCount > 0) return { text: 'Hay cambios pendientes de sincronizar.' };
      return { text: sync.lastSyncedAt ? `Sincronizado · ${formatDateTime(sync.lastSyncedAt)}` : 'Sincronizado.' };
  }
}

function SignedInPanel() {
  const { user, sync, pendingCount, controller } = useSyncStore();
  const [signOutError, setSignOutError] = useState(false);
  const status = describeSyncState(sync, pendingCount);

  return (
    <>
      <p className="settings-section__text">
        Conectado como <strong>{user.email}</strong>
      </p>
      <p className={`sync-status ${status.error ? 'sync-status--error' : ''}`} role="status">
        {status.text}
      </p>
      <div className="settings-section__actions">
        <button
          type="button"
          className="button"
          disabled={sync.status === SYNC_STATE.SYNCING || sync.status === SYNC_STATE.ACCOUNT_MISMATCH}
          onClick={() => controller.syncNow()}
        >
          Sincronizar ahora
        </button>
        <button
          type="button"
          className="button button--quiet"
          onClick={async () => {
            try {
              setSignOutError(false);
              await controller.signOut();
            } catch (error) {
              console.error(error);
              setSignOutError(true);
            }
          }}
        >
          Cerrar sesión
        </button>
      </div>
      <p className="settings-section__meta">Al cerrar sesión, tus canciones siguen en este dispositivo.</p>
      {signOutError && <StatusMessage variant="error">No se pudo cerrar la sesión. Inténtalo de nuevo.</StatusMessage>}
      <SyncConflicts />
    </>
  );
}
