import { createClient } from '@supabase/supabase-js';
import { SyncNetworkError, SyncServerError } from '../sync/remoteSongApi.js';
import { supabaseConfig } from './config.js';

// Loaded on demand (see app/syncBootstrap.js) so the Supabase client does not
// weigh on startup, and only when the project is configured.

export function createSupabaseClient() {
  return createClient(supabaseConfig.url, supabaseConfig.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      // Magic links are often opened from a mail app in another browser;
      // the implicit flow works there, PKCE would not.
      flowType: 'implicit',
    },
  });
}

function isNetworkFailure(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const message = `${error?.message ?? ''} ${error?.details ?? ''}`;
  return !error?.code && /fetch|network|load failed|timeout/i.test(message);
}

/** `rpc(name, params)` for the sync engine, with errors classified for retrying. */
export function createSupabaseRpc(client) {
  return async (name, params) => {
    let response;
    try {
      response = await client.rpc(name, params);
    } catch (error) {
      throw new SyncNetworkError(error);
    }
    const { data, error } = response;
    if (error) {
      if (isNetworkFailure(error)) throw new SyncNetworkError(error);
      throw new SyncServerError(error.message, { code: error.code, cause: error });
    }
    return data;
  };
}

export function createAuthService(client) {
  const toUser = (session) => (session?.user ? { id: session.user.id, email: session.user.email ?? null } : null);

  return {
    async getUser() {
      const { data } = await client.auth.getSession();
      return toUser(data.session);
    },
    onUserChange(callback) {
      const { data } = client.auth.onAuthStateChange((_event, session) => callback(toUser(session)));
      return () => data.subscription.unsubscribe();
    },
    async sendMagicLink(email) {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/settings` },
      });
      if (error) throw error;
    },
    /**
     * Password sign-in. Needed on iPhone: an app added to the home screen has
     * its own storage, and email links always open in the browser instead.
     */
    async signInWithPassword(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    /** Sets or changes the signed-in user's password. */
    async setPassword(password) {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
    },
    async signOut() {
      // Local scope: other devices stay signed in.
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
  };
}
