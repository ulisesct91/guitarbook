import { stableIdFromText, withPositionalIds } from '../../utils/stableId.js';
import { SYNC_STATUS } from '../database/db.js';

const BATCH_SIZE = 100;

/**
 * Sync of the songs that come with the app. Every device installs them with
 * the same ids, but song ids are unique across all accounts in the cloud, so
 * only one account can own them. Any other account gets its own ids, derived
 * from the user so that all of that user's devices agree.
 *
 * They are uploaded only once the account needs them (edited, in a playlist
 * or with practice settings): a full copy per user would be wasteful.
 */
export function createBundledSongSync({ db, songStore, playlistStore }) {
  const tables = [
    db.songs,
    db.song_sections,
    db.song_lines,
    db.chord_events,
    db.song_preferences,
    db.playlists,
    db.playlist_songs,
  ];

  async function movePreferences(fromId, toId) {
    const preferences = await db.song_preferences.get(fromId);
    if (preferences && !(await db.song_preferences.get(toId))) await db.song_preferences.put({ ...preferences, song_id: toId });
  }

  async function giveAccountId(songId, accountId) {
    const song = await songStore.getSong(songId, { includeDeleted: true });
    if (!song?.bundled || song.sync_status === SYNC_STATUS.CONFLICT) return;
    // Another device of this account may have uploaded its copy already; an
    // edit made here still has to go through conflict detection.
    const alreadyHere = await db.songs.get(accountId);
    if (!alreadyHere || song.sync_status === SYNC_STATUS.PENDING) {
      await songStore.writeSongAggregate({ ...song, id: accountId }, withPositionalIds(accountId, song.sections), {
        syncStatus: song.sync_status,
        syncedVersion: null,
      });
    }
    await movePreferences(songId, accountId);
    await playlistStore.replaceSongReference(songId, accountId);
    await songStore.removeSongLocally(songId);
  }

  /**
   * Run after a pull: bundled songs this account owns in the cloud have been
   * replaced by its copy, so the ones left belong to nobody or to another
   * account. `skipIds` are songs whose download failed: still undecided.
   */
  async function adopt(userId, skipIds) {
    const skipped = new Set(skipIds);
    const ids = await db.songs
      .filter((song) => song.bundled && song.sync_status !== SYNC_STATUS.CONFLICT && !skipped.has(song.id))
      .primaryKeys();
    // Hashing is asynchronous outside IndexedDB, which would end a transaction.
    const accountIds = await Promise.all(ids.map((id) => stableIdFromText(`${userId}:${id}`)));
    for (let start = 0; start < ids.length; start += BATCH_SIZE) {
      await db.transaction('rw', tables, async () => {
        for (let index = start; index < Math.min(start + BATCH_SIZE, ids.length); index += 1) {
          await giveAccountId(ids[index], accountIds[index]);
        }
      });
    }
  }

  /** Queues the untouched songs that pending playlists or practice settings refer to. */
  async function queueReferenced() {
    await db.transaction('rw', tables, async () => {
      const pendingPreferences = await db.song_preferences.where('sync_status').equals(SYNC_STATUS.PENDING).primaryKeys();
      const pendingPlaylists = await db.playlists.where('sync_status').equals(SYNC_STATUS.PENDING).primaryKeys();
      const entries = await db.playlist_songs.where('playlist_id').anyOf(pendingPlaylists).toArray();
      const ids = [...new Set([...pendingPreferences, ...entries.map((entry) => entry.song_id)])];
      const songs = await db.songs.bulkGet(ids);
      const queued = songs.filter((song) => song?.sync_status === SYNC_STATUS.BUNDLED && !song.bundled);
      await db.songs.bulkPut(queued.map((song) => ({ ...song, sync_status: SYNC_STATUS.PENDING })));
    });
  }

  return { adopt, queueReferenced };
}
