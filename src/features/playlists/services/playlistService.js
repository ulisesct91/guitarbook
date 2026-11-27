import { liveQuery } from 'dexie';
import { getDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createId as defaultCreateId } from '../../../utils/createId.js';

export const PLAYLIST_NAME_MAX_LENGTH = 80;

export class PlaylistNotFoundError extends Error {
  constructor(id) {
    super(`Playlist not found: ${id}`);
    this.name = 'PlaylistNotFoundError';
    this.playlistId = id;
  }
}

export class InvalidPlaylistNameError extends Error {
  constructor() {
    super('A playlist needs a name');
    this.name = 'InvalidPlaylistNameError';
  }
}

const nameCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function normalizePlaylistName(name) {
  const trimmed = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed) throw new InvalidPlaylistNameError();
  return trimmed.slice(0, PLAYLIST_NAME_MAX_LENGTH);
}

/** Song states a playlist entry can show. */
export const ENTRY_STATUS = Object.freeze({
  AVAILABLE: 'available',
  /** The song is in the trash; restoring it brings it back to the list. */
  IN_TRASH: 'in-trash',
  /** Not on this device yet (e.g. still downloading from another device). */
  MISSING: 'missing',
});

/**
 * Local-first playlists. A playlist and its ordered song ids form one
 * aggregate: every change bumps `version` and marks it pending for sync.
 * Removing a song from a playlist never touches the song itself.
 */
export function createPlaylistService({
  db = getDatabase(),
  now = () => new Date().toISOString(),
  createId = defaultCreateId,
} = {}) {
  async function readSongIds(playlistId) {
    const entries = await db.playlist_songs.where('playlist_id').equals(playlistId).toArray();
    return entries.sort((a, b) => a.position - b.position).map((entry) => entry.song_id);
  }

  async function writeSongIds(playlistId, songIds) {
    await db.playlist_songs.where('playlist_id').equals(playlistId).delete();
    await db.playlist_songs.bulkAdd(
      [...new Set(songIds)].map((songId, position) => ({ playlist_id: playlistId, song_id: songId, position })),
    );
  }

  async function loadForWrite(id) {
    const playlist = await db.playlists.get(id);
    if (!playlist) throw new PlaylistNotFoundError(id);
    return playlist;
  }

  /** Applies a change as a new local version, pending upload. */
  function change(id, mutate) {
    return db.transaction('rw', db.playlists, db.playlist_songs, async () => {
      const playlist = await loadForWrite(id);
      const songIds = await readSongIds(id);
      const result = mutate({ playlist, songIds });
      if (!result) return playlist;
      const next = {
        ...playlist,
        ...result.fields,
        version: (playlist.version ?? 1) + 1,
        updated_at: now(),
        sync_status: SYNC_STATUS.PENDING,
      };
      await db.playlists.put(next);
      if (result.songIds) await writeSongIds(id, result.songIds);
      return next;
    });
  }

  async function createPlaylist(name, songIds = []) {
    const timestamp = now();
    const playlist = {
      id: createId(),
      user_id: null,
      name: normalizePlaylistName(name),
      version: 1,
      synced_version: null,
      created_at: timestamp,
      updated_at: timestamp,
      deleted_at: null,
      sync_status: SYNC_STATUS.PENDING,
    };
    await db.transaction('rw', db.playlists, db.playlist_songs, async () => {
      await db.playlists.add(playlist);
      await writeSongIds(playlist.id, songIds);
    });
    return playlist;
  }

  function renamePlaylist(id, name) {
    const normalized = normalizePlaylistName(name);
    return change(id, ({ playlist }) => (playlist.name === normalized ? null : { fields: { name: normalized } }));
  }

  function deletePlaylist(id) {
    return change(id, ({ playlist }) => (playlist.deleted_at ? null : { fields: { deleted_at: now() } }));
  }

  function restorePlaylist(id) {
    return change(id, ({ playlist }) => (playlist.deleted_at ? { fields: { deleted_at: null } } : null));
  }

  /** Appends songs that are not in the playlist yet, keeping their order. */
  function addSongs(id, songIdsToAdd) {
    return change(id, ({ songIds }) => {
      const added = songIdsToAdd.filter((songId) => !songIds.includes(songId));
      return added.length > 0 ? { songIds: [...songIds, ...added] } : null;
    });
  }

  function removeSong(id, songId) {
    return change(id, ({ songIds }) => (songIds.includes(songId) ? { songIds: songIds.filter((item) => item !== songId) } : null));
  }

  /** Moves a song to `toIndex` (clamped to the list bounds). */
  function moveSong(id, songId, toIndex) {
    return change(id, ({ songIds }) => {
      const from = songIds.indexOf(songId);
      if (from === -1) return null;
      const to = Math.max(0, Math.min(songIds.length - 1, toIndex));
      if (from === to) return null;
      const reordered = [...songIds];
      reordered.splice(from, 1);
      reordered.splice(to, 0, songId);
      return { songIds: reordered };
    });
  }

  async function describeEntries(songIds) {
    const songs = await db.songs.bulkGet(songIds);
    return songIds
      .map((songId, index) => ({ songId, song: songs[index] }))
      .filter(({ song }) => !song?.purged_at)
      .map(({ songId, song }) => ({
        songId,
        status: !song ? ENTRY_STATUS.MISSING : song.deleted_at ? ENTRY_STATUS.IN_TRASH : ENTRY_STATUS.AVAILABLE,
        song: song ? { id: song.id, title: song.title, artist: song.artist, original_key: song.original_key } : null,
      }));
  }

  /** A playlist with its entries in order, or null. Deleted ones only with includeDeleted. */
  async function getPlaylist(id, { includeDeleted = false } = {}) {
    const playlist = await db.playlists.get(id);
    if (!playlist || (playlist.deleted_at && !includeDeleted)) return null;
    return { ...playlist, entries: await describeEntries(await readSongIds(id)) };
  }

  /** Playlists sorted by name, each with the number of songs that can be played. */
  async function listPlaylists({ includeDeleted = false } = {}) {
    const playlists = (await db.playlists.toArray()).filter((playlist) => includeDeleted || !playlist.deleted_at);
    const result = [];
    for (const playlist of playlists) {
      const entries = await describeEntries(await readSongIds(playlist.id));
      const songCount = entries.filter((entry) => entry.status === ENTRY_STATUS.AVAILABLE).length;
      result.push({ ...playlist, songCount });
    }
    return result.sort((a, b) => nameCollator.compare(a.name, b.name));
  }

  /** Ids of the (non-deleted) playlists that contain a song. */
  async function getPlaylistIdsForSong(songId) {
    const entries = await db.playlist_songs.where('song_id').equals(songId).toArray();
    const playlists = await db.playlists.bulkGet(entries.map((entry) => entry.playlist_id));
    return playlists.filter((playlist) => playlist && !playlist.deleted_at).map((playlist) => playlist.id);
  }

  // Used by sync and backups.

  async function getPlaylistAggregate(id) {
    const playlist = await db.playlists.get(id);
    return playlist ? { playlist, songIds: await readSongIds(id) } : null;
  }

  function writePlaylistAggregate(playlist, songIds, { syncStatus = SYNC_STATUS.PENDING, syncedVersion, syncedSnapshot } = {}) {
    return db.transaction('rw', db.playlists, db.playlist_songs, async () => {
      await db.playlists.put({
        user_id: null,
        deleted_at: null,
        ...playlist,
        synced_version: syncedVersion !== undefined ? syncedVersion : (playlist.synced_version ?? null),
        // Last synced state, the base for merging changes made on two devices.
        synced_snapshot: syncedSnapshot !== undefined ? syncedSnapshot : (playlist.synced_snapshot ?? null),
        sync_status: syncStatus,
      });
      await writeSongIds(playlist.id, songIds);
    });
  }

  /**
   * A song now lives under a new id (kept as a copy during sync): playlists
   * point to the new id in the same position, as a new local version.
   */
  async function replaceSongReference(oldSongId, newSongId) {
    const entries = await db.playlist_songs.where('song_id').equals(oldSongId).toArray();
    for (const entry of entries) {
      await change(entry.playlist_id, ({ songIds }) => ({
        songIds: songIds.map((songId) => (songId === oldSongId ? newSongId : songId)),
      }));
    }
  }

  return {
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    restorePlaylist,
    addSongs,
    removeSong,
    moveSong,
    getPlaylist,
    listPlaylists,
    getPlaylistIdsForSong,
    getPlaylistAggregate,
    writePlaylistAggregate,
    replaceSongReference,
    observePlaylist: (id, options) => liveQuery(() => getPlaylist(id, options)),
    observePlaylistList: (options) => liveQuery(() => listPlaylists(options)),
    observePlaylistIdsForSong: (songId) => liveQuery(() => getPlaylistIdsForSong(songId)),
  };
}

let defaultPlaylistService = null;

export function getPlaylistService() {
  defaultPlaylistService ??= createPlaylistService();
  return defaultPlaylistService;
}
