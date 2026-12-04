import { liveQuery } from 'dexie';
import { getPlaylistService } from '../features/playlists/services/playlistService.js';
import { getSongService } from '../features/songs/services/songService.js';
import { getTagService } from '../features/tags/services/tagService.js';
import { getDatabase, SYNC_STATUS } from '../infrastructure/database/db.js';
import { createAuthService, createSupabaseClient, createSupabaseRpc } from '../infrastructure/supabase/supabaseServices.js';
import { createRemoteSongApi } from '../infrastructure/sync/remoteSongApi.js';
import { createSyncEngine } from '../infrastructure/sync/syncEngine.js';
import { createSyncScheduler } from '../infrastructure/sync/syncScheduler.js';
import { AUTH_STATUS, useSyncStore } from '../store/syncStore.js';

const PERIODIC_SYNC_MS = 5 * 60_000;

/**
 * Wires cloud sync: Supabase auth, the sync engine and the scheduler, plus
 * the browser triggers (local changes, back online, app visible again, and a
 * periodic pull). Loaded lazily and only when Supabase is configured; the
 * app works fully without it. Returns a function that stops everything.
 */
export async function startSync({
  db = getDatabase(),
  songStore = getSongService(),
  playlistStore = getPlaylistService(),
  tagStore = getTagService(),
} = {}) {
  const client = createSupabaseClient();
  const auth = createAuthService(client);
  const remote = createRemoteSongApi({ rpc: createSupabaseRpc(client) });
  const engine = createSyncEngine({ db, songStore, playlistStore, tagStore, remote });
  const setStore = useSyncStore.setState;
  let user = null;

  const scheduler = createSyncScheduler({
    runSync: () => engine.sync(user.id),
    onChange: (sync) => setStore({ sync }),
    isOnline: () => navigator.onLine,
  });
  const syncIfSignedIn = () => (user ? scheduler.syncNow() : Promise.resolve());

  const pending = liveQuery(async () => {
    const songs = await db.songs.where('sync_status').equals(SYNC_STATUS.PENDING).count();
    const preferences = await db.song_preferences.where('sync_status').equals(SYNC_STATUS.PENDING).count();
    const playlists = await db.playlists.where('sync_status').equals(SYNC_STATUS.PENDING).count();
    const tags = await db.tags.where('sync_status').equals(SYNC_STATUS.PENDING).count();
    return songs + preferences + playlists + tags;
  }).subscribe({
    next: (count) => {
      setStore({ pendingCount: count });
      if (user && count > 0) scheduler.request();
    },
    error: (error) => console.error('Pending changes could not be observed', error),
  });

  const conflicts = liveQuery(() => db.sync_conflicts.count()).subscribe({
    next: (count) => setStore({ conflictCount: count }),
    error: (error) => console.error('Sync conflicts could not be observed', error),
  });

  function setUser(next) {
    const signedIn = Boolean(next) && next.id !== user?.id;
    user = next;
    setStore({ user, authStatus: user ? AUTH_STATUS.SIGNED_IN : AUTH_STATUS.SIGNED_OUT });
    if (signedIn) scheduler.syncNow();
  }

  const unsubscribeAuth = auth.onUserChange(setUser);
  setUser(await auth.getUser());

  const onOnline = () => syncIfSignedIn();
  const onVisible = () => document.visibilityState === 'visible' && syncIfSignedIn();
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisible);
  const interval = setInterval(() => document.visibilityState === 'visible' && syncIfSignedIn(), PERIODIC_SYNC_MS);

  setStore({
    controller: {
      sendMagicLink: (email) => auth.sendMagicLink(email),
      signInWithPassword: (email, password) => auth.signInWithPassword(email, password),
      setPassword: (password) => auth.setPassword(password),
      signOut: () => auth.signOut(),
      syncNow: syncIfSignedIn,
      listConflicts: () => engine.listConflicts(),
      resolveConflict: async (songId, choice) => {
        await engine.resolveConflict(songId, choice);
        scheduler.request();
      },
    },
  });

  return () => {
    scheduler.stop();
    pending.unsubscribe();
    conflicts.unsubscribe();
    unsubscribeAuth();
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisible);
    clearInterval(interval);
    setStore({ controller: null });
  };
}
