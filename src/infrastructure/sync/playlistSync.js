import { SYNC_STATUS } from '../database/db.js';

const PLAYLIST_CURSOR_KEY = 'playlists_cursor';
const PAGE_SIZE = 100;
const PULL_OVERLAP_MS = 60_000;

const sameList = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);

/** What two devices can disagree on for a playlist. */
export function toPlaylistState(playlist, songIds) {
  return { name: playlist.name, deleted_at: playlist.deleted_at ?? null, updated_at: playlist.updated_at, songIds };
}

/**
 * Merges a playlist changed on this device and on another one.
 *
 * With `base` (the last synced state) it is a three-way merge: each side
 * keeps the changes it made. Without it, nothing is removed: songs from both
 * sides are kept. A song is never lost from a list because of a conflict;
 * when both sides changed the same field, the most recent change wins.
 */
export function mergePlaylists({ base, local, remote }) {
  const newer = local.updated_at > remote.updated_at ? local : remote;
  const mergeField = (field) => {
    if (base) {
      if (local[field] === base[field]) return remote[field];
      if (remote[field] === base[field]) return local[field];
    }
    return newer[field];
  };

  // Keeping a playlist alive beats deleting it unless both sides deleted it.
  let deletedAt;
  if (base && (local.deleted_at ?? null) === (base.deleted_at ?? null)) deletedAt = remote.deleted_at;
  else if (base && (remote.deleted_at ?? null) === (base.deleted_at ?? null)) deletedAt = local.deleted_at;
  else deletedAt = local.deleted_at && remote.deleted_at ? remote.deleted_at : null;

  let songIds;
  if (base && sameList(remote.songIds, base.songIds)) songIds = local.songIds;
  else if (base && sameList(local.songIds, base.songIds)) songIds = remote.songIds;
  else {
    const baseIds = new Set(base?.songIds ?? []);
    const localIds = new Set(local.songIds);
    const removedHere = new Set((base?.songIds ?? []).filter((id) => !localIds.has(id)));
    songIds = remote.songIds.filter((id) => !removedHere.has(id));
    for (const id of local.songIds) if (!baseIds.has(id) && !songIds.includes(id)) songIds.push(id);
  }

  return { name: mergeField('name'), deleted_at: deletedAt ?? null, songIds };
}

function sameState(a, b) {
  return a.name === b.name && (a.deleted_at ?? null) === (b.deleted_at ?? null) && sameList(a.songIds, b.songIds);
}

/**
 * Playlist half of the sync round, run after songs so the songs a playlist
 * refers to are already in the cloud.
 */
export function createPlaylistSync({ db, playlistStore, remote, getState, setState, now }) {
  async function storeRemote(item) {
    const remotePlaylist = item.playlist;
    await playlistStore.writePlaylistAggregate(
      remotePlaylist,
      item.song_ids,
      {
        syncStatus: SYNC_STATUS.SYNCED,
        syncedVersion: remotePlaylist.version,
        syncedSnapshot: toPlaylistState(remotePlaylist, item.song_ids),
      },
    );
  }

  /** Both sides changed: store the merge as a new local version based on the remote one. */
  async function mergeWithRemote(local, item) {
    const remoteState = toPlaylistState(item.playlist, item.song_ids);
    const merged = mergePlaylists({
      base: local.playlist.synced_snapshot ?? null,
      local: toPlaylistState(local.playlist, local.songIds),
      remote: remoteState,
    });
    if (sameState(merged, remoteState)) {
      await storeRemote(item);
      return false;
    }
    await playlistStore.writePlaylistAggregate(
      {
        ...local.playlist,
        name: merged.name,
        deleted_at: merged.deleted_at,
        version: Math.max(local.playlist.version, item.playlist.version) + 1,
        updated_at: now(),
      },
      merged.songIds,
      { syncStatus: SYNC_STATUS.PENDING, syncedVersion: item.playlist.version, syncedSnapshot: remoteState },
    );
    return true;
  }

  async function applyRemote(item) {
    const local = await playlistStore.getPlaylistAggregate(item.playlist.id);
    if (!local) return storeRemote(item);
    if (item.playlist.version <= (local.playlist.synced_version ?? 0)) return undefined;
    if (local.playlist.sync_status === SYNC_STATUS.SYNCED) return storeRemote(item);
    return mergeWithRemote(local, item);
  }

  async function markPushed(playlistId, pushed) {
    await db.transaction('rw', db.playlists, async () => {
      const current = await db.playlists.get(playlistId);
      if (!current) return;
      const unchanged = current.version === pushed.playlist.version;
      await db.playlists.put({
        ...current,
        synced_version: pushed.playlist.version,
        synced_snapshot: toPlaylistState(pushed.playlist, pushed.songIds),
        sync_status: unchanged ? SYNC_STATUS.SYNCED : current.sync_status,
      });
    });
  }

  /** Songs created here must be uploaded before a playlist can refer to them. */
  async function isReadyToPush(songIds) {
    const songs = await db.songs.bulkGet(songIds);
    return songs.every((song) => !song || song.purged_at || (song.synced_version !== null && song.synced_version !== undefined));
  }

  async function pushOne(playlistId) {
    // A refused upload is merged and retried once; a second refusal waits for the next round.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const local = await playlistStore.getPlaylistAggregate(playlistId);
      if (!local || local.playlist.sync_status !== SYNC_STATUS.PENDING) return false;
      if (!(await isReadyToPush(local.songIds))) return false;
      const { playlist, songIds } = local;
      const result = await remote.pushPlaylist(
        {
          id: playlist.id,
          name: playlist.name,
          version: playlist.version,
          created_at: playlist.created_at,
          updated_at: playlist.updated_at,
          deleted_at: playlist.deleted_at ?? null,
        },
        songIds,
        playlist.synced_version ?? null,
      );
      if (result.status === 'ok') {
        await markPushed(playlistId, local);
        return true;
      }
      const stillPending = await mergeWithRemote(local, result.remote);
      if (!stillPending) return false;
    }
    return false;
  }

  async function push(summary, errors) {
    const pending = await db.playlists.where('sync_status').equals(SYNC_STATUS.PENDING).toArray();
    for (const playlist of pending) {
      try {
        if (await pushOne(playlist.id)) summary.playlistsPushed += 1;
      } catch (error) {
        if (error?.network) throw error;
        errors.push({ playlistId: playlist.id, error });
      }
    }
  }

  async function pull(summary) {
    const saved = await getState(PLAYLIST_CURSOR_KEY);
    let cursor = saved ? { at: new Date(Date.parse(saved.at) - PULL_OVERLAP_MS).toISOString(), id: null } : { at: null, id: null };
    let newest = saved;
    for (;;) {
      const page = await remote.pullPlaylists(cursor, PAGE_SIZE);
      for (const item of page) {
        const before = await db.playlists.get(item.playlist.id);
        await applyRemote(item);
        const after = await db.playlists.get(item.playlist.id);
        if (!before || before.synced_version !== after?.synced_version) summary.playlistsPulled += 1;
      }
      if (page.length === 0) break;
      const last = page.at(-1).playlist;
      cursor = { at: last.server_updated_at, id: last.id };
      if (!newest || last.server_updated_at > newest.at) newest = { at: last.server_updated_at };
      await setState(PLAYLIST_CURSOR_KEY, newest);
      if (page.length < PAGE_SIZE) break;
    }
  }

  return { push, pull };
}
