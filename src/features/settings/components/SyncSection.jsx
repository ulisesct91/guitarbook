import { useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { SYNC_STATE } from '../../../infrastructure/sync/syncTypes.js';
import { AUTH_STATUS, useSyncStore } from '../../../store/syncStore.js';
import { formatDateTime } from './backupMessages.js';
import SyncConflicts from './SyncConflicts.jsx';
import { describeSyncError } from '../services/syncErrorDetails.js';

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

const MIN_PASSWORD_LENGTH = 8;

const SIGN_IN_METHOD = Object.freeze({ PASSWORD: 'password', EMAIL_LINK: 'email-link' });

function getSignInErrorMessage(error) {
  if (error?.status === 429) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.';
  if (!navigator.onLine) return 'Sin conexión. Conéctate a internet para iniciar sesión.';
  const detail = error?.message ? ` (${error.message})` : '';
  return `No se pudo enviar el enlace. Revisa el email e inténtalo de nuevo.${detail}`;
}

function getPasswordSignInErrorMessage(error) {
  if (!navigator.onLine) return 'Sin conexión. Conéctate a internet para iniciar sesión.';
  if (error?.status === 429) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.';
  if (error?.status === 400 || /invalid login/i.test(error?.message ?? '')) {
    return 'Email o contraseña incorrectos. Si aún no tienes contraseña, entra con el enlace por correo y créala en Ajustes.';
  }
  const detail = error?.message ? ` (${error.message})` : '';
  return `No se pudo iniciar sesión.${detail}`;
}

function SignInForm() {
  const [method, setMethod] = useState(SIGN_IN_METHOD.PASSWORD);

  return (
    <>
      <p className="settings-section__text">
        Inicia sesión para tener tus canciones en todos tus dispositivos. Sin conexión todo sigue funcionando y se sincroniza
        al volver.
      </p>
      <fieldset className="segmented sign-in-method">
        <legend className="visually-hidden">Forma de iniciar sesión</legend>
        <div className="segmented__options">
          {[
            [SIGN_IN_METHOD.PASSWORD, 'Con contraseña'],
            [SIGN_IN_METHOD.EMAIL_LINK, 'Con enlace por correo'],
          ].map(([value, label]) => (
            <label key={value} className="segmented__option">
              <input
                type="radio"
                name="sign-in-method"
                value={value}
                checked={method === value}
                onChange={() => setMethod(value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {method === SIGN_IN_METHOD.PASSWORD ? <PasswordSignInForm /> : <EmailLinkForm />}
    </>
  );
}

function PasswordSignInForm() {
  const controller = useSyncStore((state) => state.controller);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState({ status: 'idle', error: null });

  async function submit(event) {
    event.preventDefault();
    setState({ status: 'signing-in', error: null });
    try {
      await controller.signInWithPassword(email.trim(), password);
      // The auth listener switches this section to the signed-in panel.
    } catch (error) {
      console.error(error);
      setState({ status: 'idle', error });
    }
  }

  return (
    <>
      <form className="sign-in-form" onSubmit={submit}>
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
        <div className="form-field sign-in-form__field">
          <label htmlFor="sign-in-password">Contraseña</label>
          <input
            id="sign-in-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <button type="submit" className="button button--primary" disabled={!controller || state.status === 'signing-in'}>
          {state.status === 'signing-in' ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      {state.error && <StatusMessage variant="error">{getPasswordSignInErrorMessage(state.error)}</StatusMessage>}
      <p className="settings-section__meta">
        ¿Sin contraseña todavía? Entra con el enlace por correo (desde el navegador) y créala en Ajustes.
      </p>
    </>
  );
}

function EmailLinkForm() {
  const controller = useSyncStore((state) => state.controller);
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', error: null });

  async function submit(event) {
    event.preventDefault();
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
      <StatusMessage title="Revisa tu correo">
        Te enviamos un enlace a {email.trim()}. Se abrirá en el navegador: en iPhone, la app de la pantalla de inicio no
        recibe la sesión del enlace, así que crea allí una contraseña para entrar desde la app.
      </StatusMessage>
    );
  }

  return (
    <>
      <form className="sign-in-form" onSubmit={submit}>
        <div className="form-field sign-in-form__field">
          <label htmlFor="sign-in-link-email">Email</label>
          <input
            id="sign-in-link-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <button type="submit" className="button button--primary" disabled={!controller || state.status === 'sending'}>
          {state.status === 'sending' ? 'Enviando…' : 'Enviar enlace'}
        </button>
      </form>
      {state.error && <StatusMessage variant="error">{getSignInErrorMessage(state.error)}</StatusMessage>}
    </>
  );
}

function getSetPasswordErrorMessage(error) {
  if (!navigator.onLine) return 'Sin conexión. Conéctate a internet para guardar la contraseña.';
  if (/reauthenticat|recent/i.test(error?.message ?? '')) {
    return 'Por seguridad, cierra sesión, vuelve a entrar con el enlace por correo y guarda la contraseña enseguida.';
  }
  if (/same/i.test(error?.message ?? '')) return 'Esa ya es tu contraseña actual.';
  const detail = error?.message ? ` (${error.message})` : '';
  return `No se pudo guardar la contraseña.${detail}`;
}

/** Create or change the password used to sign in from the home-screen app. */
function PasswordSection() {
  const controller = useSyncStore((state) => state.controller);
  const email = useSyncStore((state) => state.user?.email ?? '');
  const [password, setPassword] = useState('');
  const [state, setState] = useState({ status: 'idle', error: null });
  const tooShort = password.length < MIN_PASSWORD_LENGTH;

  async function submit(event) {
    event.preventDefault();
    setState({ status: 'saving', error: null });
    try {
      await controller.setPassword(password);
      setPassword('');
      setState({ status: 'saved', error: null });
    } catch (error) {
      console.error(error);
      setState({ status: 'idle', error });
    }
  }

  return (
    <>
      <h3 className="settings-section__subtitle">Contraseña</h3>
      <p className="settings-section__text">
        Úsala para entrar desde la app de la pantalla de inicio del iPhone, donde los enlaces del correo no funcionan.
      </p>
      <form className="sign-in-form" onSubmit={submit}>
        {/* Lets password managers store the new password under the right account. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <div className="form-field sign-in-form__field">
          <label htmlFor="new-password">Nueva contraseña</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (state.status === 'saved') setState({ status: 'idle', error: null });
            }}
          />
        </div>
        <button type="submit" className="button" disabled={tooShort || state.status === 'saving'}>
          {state.status === 'saving' ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
      <p className="settings-section__meta">Mínimo {MIN_PASSWORD_LENGTH} caracteres.</p>
      {state.status === 'saved' && (
        <StatusMessage title="Contraseña guardada">Ya puedes entrar con tu email y esta contraseña.</StatusMessage>
      )}
      {state.error && <StatusMessage variant="error">{getSetPasswordErrorMessage(state.error)}</StatusMessage>}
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
  const errorDetails = sync.status === SYNC_STATE.ERROR ? describeSyncError(sync) : null;

  return (
    <>
      <p className="settings-section__text">
        Conectado como <strong>{user.email}</strong>
      </p>
      <p className={`sync-status ${status.error ? 'sync-status--error' : ''}`} role="status">
        {status.text}
      </p>
      {errorDetails && (
        <div className="settings-section__meta sync-status__details">
          {errorDetails.summary && <p>{errorDetails.summary}</p>}
          <p>
            Detalle: <code>{errorDetails.message}</code>
          </p>
          {errorDetails.hint && <p>{errorDetails.hint}</p>}
        </div>
      )}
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
      <PasswordSection />
      <SyncConflicts />
    </>
  );
}
