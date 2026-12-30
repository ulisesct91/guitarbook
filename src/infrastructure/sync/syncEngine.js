import { SYNC_STATUS } from '../database/db.js';
import { createBundledSongSync } from './bundledSongSync.js';
import { createPlaylistSync } from './playlistSync.js';
import { createSongFieldRepair } from './songFieldRepair.js';
import { createTagSync } from './tagSync.js';
import { AccountMismatchError, CONFLICT_CHOICES, OutdatedServerSchemaError } from './syncTypes.js';

export { AccountMismatchError, CONFLICT_CHOICES } from './syncTypes.js';

const SONG_CURSOR_KEY = 'songs_cursor';
const PREFERENCES_CURSOR_KEY = 'preferences_cursor';
const SONG_RETRY_KEY = 'songs_retry_ids';
// Version of the cloud schema this app needs (see sync_schema_version() in the
// migrations). Bump both together when the synced data gains a field.
const REQUIRED_SCHEMA_VERSION = 5;
const OWNER_KEY = 'owner';
const PAGE_SIZE = 100;
// Server timestamps come from each transaction's start, so a slow transaction
// can commit a change stamped slightly before the cursor. Pulls re-read a
// short window; applying a change twice is harmless.
const PULL_OVERLAP_MS = 60_000;

const SONG_FIELDS = [
  'title',
  'artist',
  'original_key',
  'category',
  'hymnal',
  'hymn_number',
  'is_favorite',
  'tag_ids',
  'version',
  'created_at',
  'updated_at',
  'deleted_at',
];
const PREFERENCE_FIELDS = ['transpose_semitones', 'notation', 'font_size', 'scroll_speed'];

function pick(object, fields) {
  return Object.fromEntries(fields.map((field) => [field, object[field] ?? null]));
}

/**
 * The song as sent to the cloud. Songs stored before a field existed (tags,
 * hymn numbers) lack it: it is left out, so the server keeps its own value. A
 * null would erase it, and is not even accepted as a tag list.
 */
function toRemoteSong(song) {
  return Object.fromEntries(['id', ...SONG_FIELDS].filter((field) => song[field] !== undefined).map((field) => [field, song[field]]));
}

function plainSections(sections) {
  return sections.map((section) => ({
    id: section.id,
    type: section.type,
    name: section.name ?? null,
    lines: section.lines.map((line) => ({
      id: line.id,
      lyrics: line.lyrics,
      chords: line.chords.map((chord) => ({
        id: chord.id,
        root: chord.root,
        quality: chord.quality ?? '',
        bass: chord.bass ?? null,
        char_position: chord.char_position,
        anchor_text: chord.anchor_text ?? null,
        anchor_start: chord.anchor_start ?? null,
        anchor_end: chord.anchor_end ?? null,
      })),
    })),
  }));
}

/** What the user sees of a song; used to avoid conflicts for identical edits. */
function fingerprint(song, sections) {
  return JSON.stringify({
    ...pick(song, ['title', 'artist', 'original_key', 'category', 'hymnal', 'hymn_number', 'is_favorite']),
    tag_ids: [...(song.tag_ids ?? [])].sort(),
    deleted: Boolean(song.deleted_at),
    sections: plainSections(sections),
  });
}

/** No local changes: the cloud copy can replace it. */
function isUntouched(song) {
  return song.sync_status === SYNC_STATUS.SYNCED || song.sync_status === SYNC_STATUS.BUNDLED;
}

function shiftTimestamp(iso, ms) {
  return new Date(Date.parse(iso) - ms).toISOString();
}

/**
 * Two-way sync between the local database and the cloud.
 *
 * 1. Push: pending songs are uploaded as whole aggregates with the remote
 *    version they were based on; the server refuses if it changed meanwhile.
 * 2. Pull: remote changes after a cursor are applied when the local copy has
 *    no pending edits. If both sides changed, the remote copy is kept aside
 *    as a conflict and the user decides; nothing is overwritten silently.
 *
 * `songStore`, `playlistStore` and `tagStore` are the local services, `remote` the cloud API.
 */
export function createSyncEngine({ db, songStore, playlistStore, tagStore, remote, now = () => new Date().toISOString() }) {
  async function getState(key) {
    return (await db.sync_state.get(key))?.value ?? null;
  }

  function setState(key, value) {
    return db.sync_state.put({ key, value });
  }

  async function claimDevice(userId) {
    const owner = await getState(OWNER_KEY);
    if (owner && owner !== userId) throw new AccountMismatchError(owner, userId);
    if (!owner) await setState(OWNER_KEY, userId);
  }

  async function recordConflict(localSong, remoteItem) {
    await db.transaction('rw', db.songs, db.sync_conflicts, async () => {
      const current = await db.songs.get(localSong.id);
      if (!current) return;
      await db.sync_conflicts.put({ song_id: localSong.id, remote: remoteItem, detected_at: now() });
      await db.songs.put({ ...current, sync_status: SYNC_STATUS.CONFLICT });
    });
  }

  /** Stores a remote song as the synced local copy. */
  function storeRemote(item) {
    return songStore.writeSongAggregate(item.song, item.sections, {
      syncStatus: SYNC_STATUS.SYNCED,
      syncedVersion: item.song.version,
    });
  }

  /**
   * Stores a remote song only if the local copy is still the one that was
   * inspected. An edit made meanwhile stays pending; its upload is then
   * refused and handled as a conflict instead of being overwritten here.
   */
  function storeRemoteOver(inspected, item) {
    return db.transaction('rw', db.songs, db.song_sections, db.song_lines, db.chord_events, async () => {
      const current = await db.songs.get(inspected.id);
      if (current && (current.version !== inspected.version || current.sync_status !== inspected.sync_status)) return false;
      await storeRemote(item);
      return true;
    });
  }

  /**
   * Keeps a local song the cloud no longer accepts under its id (purged on
   * another device) as a new song, so local work is never lost.
   */
  async function rescueAsNewSong(localSong) {
    const full = await songStore.getSong(localSong.id, { includeDeleted: true });
    if (full) {
      const newId = await songStore.copySongAggregate(full, full.sections, { title: full.title, deleted_at: full.deleted_at });
      await playlistStore.replaceSongReference(localSong.id, newId);
    }
    await songStore.removeSongLocally(localSong.id);
  }

  async function applyRemoteSong(item) {
    const remoteSong = item.song;
    const local = await db.songs.get(remoteSong.id);

    if (remoteSong.purged_at) {
      if (!local) return;
      const hasLocalWork = !isUntouched(local) && !local.purged_at;
      if (hasLocalWork) await rescueAsNewSong(local);
      else await songStore.removeSongLocally(local.id);
      await db.sync_conflicts.delete(local.id);
      return;
    }

    if (!local) {
      await storeRemote(item);
      return;
    }
    if (remoteSong.version <= (local.synced_version ?? 0)) return;
    if (isUntouched(local)) {
      await storeRemoteOver(local, item);
      return;
    }
    if (local.purged_at) {
      // Purged here, changed elsewhere: the purge is refused when pushed; keep the remote copy.
      await storeRemote(item);
      return;
    }

    const localFull = await songStore.getSong(local.id, { includeDeleted: true });
    if (localFull && fingerprint(localFull, localFull.sections) === fingerprint(remoteSong, item.sections)) {
      // Both sides made the same change.
      await storeRemoteOver(local, item);
      return;
    }
    await recordConflict(local, item);
  }

  async function markPushed(songId, pushedVersion) {
    await db.transaction('rw', db.songs, async () => {
      const current = await db.songs.get(songId);
      if (!current) return;
      // Edits made while uploading stay pending for the next round.
      const unchanged = current.version === pushedVersion;
      await db.songs.put({
        ...current,
        synced_version: pushedVersion,
        sync_status: unchanged ? SYNC_STATUS.SYNCED : current.sync_status,
      });
    });
  }

  async function handlePushConflict(songId) {
    const [item] = await remote.getSongs([songId]);
    const local = await db.songs.get(songId);
    if (!local) return;
    if (item) await applyRemoteSong(item);
    else await rescueAsNewSong(local);
  }

  async function pushSong(record) {
    if (record.purged_at) {
      const result = await remote.purgeSong(record.id, record.synced_version);
      if (result.status === 'ok') await songStore.removeSongLocally(record.id);
      else await handlePushConflict(record.id);
      return result.status;
    }

    const song = await songStore.getSong(record.id, { includeDeleted: true });
    if (!song) return 'skipped';
    const result = await remote.pushSong(
      toRemoteSong(song),
      plainSections(song.sections),
      record.synced_version ?? null,
    );
    if (result.status === 'ok') await markPushed(song.id, song.version);
    else if (result.status === 'purged') await rescueAsNewSong(record);
    else await handlePushConflict(song.id);
    return result.status;
  }

  async function pushPreferences(summary, errors) {
    const pending = await db.song_preferences.where('sync_status').equals(SYNC_STATUS.PENDING).toArray();
    for (const preferences of pending) {
      const song = await db.songs.get(preferences.song_id);
      // Preferences need the song in the cloud first.
      if (!song || song.synced_version === null || song.synced_version === undefined || song.purged_at) continue;
      try {
        await remote.pushPreferences({ song_id: preferences.song_id, ...pick(preferences, PREFERENCE_FIELDS), updated_at: preferences.updated_at });
        await db.transaction('rw', db.song_preferences, async () => {
          const current = await db.song_preferences.get(preferences.song_id);
          if (current?.updated_at === preferences.updated_at) {
            await db.song_preferences.put({ ...current, sync_status: SYNC_STATUS.SYNCED });
          }
        });
        summary.preferencesPushed += 1;
      } catch (error) {
        if (error?.network) throw error;
        errors.push({ songId: preferences.song_id, error });
      }
    }
  }

  /** `attempted` collects the ids tried in this round, so a second pass does not repeat them. */
  async function pushSongs(summary, errors, attempted) {
    const pending = await db.songs.where('sync_status').equals(SYNC_STATUS.PENDING).toArray();
    for (const record of pending) {
      // Its id may belong to another account until the bundled songs are adopted.
      if (record.bundled || attempted.has(record.id)) continue;
      attempted.add(record.id);
      try {
        const status = await pushSong(record);
        if (status === 'ok') summary.pushed += 1;
        // A refused upload is only a conflict if the versions really differ.
        else if ((await db.songs.get(record.id))?.sync_status === SYNC_STATUS.CONFLICT) summary.conflicts += 1;
      } catch (error) {
        // A network failure stops the round; a bad song must not block the others.
        if (error?.network) throw error;
        errors.push({ songId: record.id, error });
      }
    }
  }

  async function applyPulledSong(item, summary) {
    const before = await db.songs.get(item.song.id);
    await applyRemoteSong(item);
    const after = await db.songs.get(item.song.id);
    if (after?.sync_status === SYNC_STATUS.CONFLICT && before?.sync_status !== SYNC_STATUS.CONFLICT) summary.conflicts += 1;
    else if (!before || before.synced_version !== after?.synced_version) summary.pulled += 1;
  }

  /**
   * A remote song this device cannot store (e.g. written by a newer app
   * version) must not stop the songs after it: it is reported, remembered
   * and fetched again on the next rounds.
   */
  async function applyPulledSongs(items, summary, errors, failed) {
    for (const item of items) {
      try {
        await applyPulledSong(item, summary);
        failed.delete(item.song.id);
      } catch (error) {
        if (error?.network) throw error;
        failed.add(item.song.id);
        errors.push({ songId: item.song.id, error });
      }
    }
  }

  async function pullSongs(summary, errors) {
    const retryIds = (await getState(SONG_RETRY_KEY)) ?? [];
    const failed = new Set();
    if (retryIds.length > 0) await applyPulledSongs(await remote.getSongs(retryIds), summary, errors, failed);
    await setState(SONG_RETRY_KEY, [...failed]);

    const saved = await getState(SONG_CURSOR_KEY);
    let cursor = saved ? { at: shiftTimestamp(saved.at, PULL_OVERLAP_MS), id: null } : { at: null, id: null };
    let newest = saved;

    for (;;) {
      const page = await remote.pullSongs(cursor, PAGE_SIZE);
      await applyPulledSongs(page, summary, errors, failed);
      // Failed songs are saved before the cursor moves past them.
      await setState(SONG_RETRY_KEY, [...failed]);
      if (page.length === 0) break;
      const last = page.at(-1).song;
      cursor = { at: last.server_updated_at, id: last.id };
      if (!newest || last.server_updated_at > newest.at) newest = { at: last.server_updated_at };
      await setState(SONG_CURSOR_KEY, newest);
      if (page.length < PAGE_SIZE) break;
    }
  }

  async function pullPreferences() {
    const since = await getState(PREFERENCES_CURSOR_KEY);
    const rows = await remote.pullPreferences(since ? shiftTimestamp(since, PULL_OVERLAP_MS) : null);
    let newest = since;
    for (const row of rows) {
      await db.transaction('rw', db.songs, db.song_preferences, async () => {
        if (!(await db.songs.get(row.song_id))) return;
        const local = await db.song_preferences.get(row.song_id);
        // Last writer wins, by the time the preference was changed.
        if (local && local.updated_at >= row.updated_at) return;
        await db.song_preferences.put({
          ...local,
          song_id: row.song_id,
          ...pick(row, PREFERENCE_FIELDS),
          updated_at: row.updated_at,
          sync_status: SYNC_STATUS.SYNCED,
        });
      });
      if (!newest || row.server_updated_at > newest) newest = row.server_updated_at;
    }
    if (newest) await setState(PREFERENCES_CURSOR_KEY, newest);
  }

  const playlistSync = createPlaylistSync({ db, playlistStore, remote, getState, setState, now });
  const tagSync = createTagSync({ db, tagStore, remote, getState, setState, now });
  const bundledSongSync = createBundledSongSync({ db, songStore, playlistStore });
  const songFieldRepair = createSongFieldRepair({ db, songStore, remote, getState, setState });

  /**
   * One full round: push, then pull. Network errors reject (the scheduler
   * retries later); per-song problems are reported in `errors`.
   */
  async function checkServerSchema() {
    const version = await remote.getSchemaVersion();
    if (!(version >= REQUIRED_SCHEMA_VERSION)) throw new OutdatedServerSchemaError(version, REQUIRED_SCHEMA_VERSION);
  }

  async function sync(userId) {
    await claimDevice(userId);
    // A server missing a column would accept songs and drop that field silently.
    await checkServerSchema();
    const summary = {
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      preferencesPushed: 0,
      playlistsPushed: 0,
      playlistsPulled: 0,
      tagsPushed: 0,
      tagsPulled: 0,
    };
    const errors = [];
    summary.repaired = await songFieldRepair.run();
    const attempted = new Set();
    await pushSongs(summary, errors, attempted);
    await pullSongs(summary, errors);
    await bundledSongSync.adopt(userId, (await getState(SONG_RETRY_KEY)) ?? []);
    await bundledSongSync.queueReferenced();
    // Bundled songs edited or used here can be uploaded now that their ids are settled.
    await pushSongs(summary, errors, attempted);
    await pushPreferences(summary, errors);
    await pullPreferences();
    await playlistSync.push(summary, errors);
    await playlistSync.pull(summary);
    await tagSync.push(summary, errors);
    await tagSync.pull(summary);
    return { ...summary, errors };
  }

  async function listConflicts() {
    const conflicts = await db.sync_conflicts.toArray();
    const result = [];
    for (const conflict of conflicts) {
      const local = await songStore.getSong(conflict.song_id, { includeDeleted: true });
      if (local) result.push({ songId: conflict.song_id, local, remote: conflict.remote, detectedAt: conflict.detected_at });
    }
    return result;
  }

  /** Applies the user's decision for a conflicted song. The next sync uploads the result. */
  async function resolveConflict(songId, choice) {
    const conflict = await db.sync_conflicts.get(songId);
    const local = await songStore.getSong(songId, { includeDeleted: true });
    if (!conflict || !local) return;
    const remoteItem = conflict.remote;
    const remoteVersion = remoteItem.song.version;

    if (choice === CONFLICT_CHOICES.KEEP_REMOTE) {
      await storeRemote(remoteItem);
    } else if (choice === CONFLICT_CHOICES.KEEP_LOCAL) {
      // Rebase the local copy on the remote version so the upload is accepted.
      await songStore.writeSongAggregate(
        { ...local, version: Math.max(local.version, remoteVersion) + 1, updated_at: now() },
        local.sections,
        { syncStatus: SYNC_STATUS.PENDING, syncedVersion: remoteVersion },
      );
    } else if (choice === CONFLICT_CHOICES.KEEP_BOTH) {
      await songStore.copySongAggregate(local, local.sections, { title: `${local.title} (este dispositivo)` });
      await storeRemote(remoteItem);
    } else {
      throw new TypeError(`Unknown conflict choice: ${choice}`);
    }
    await db.sync_conflicts.delete(songId);
  }

  return { sync, listConflicts, resolveConflict };
}
