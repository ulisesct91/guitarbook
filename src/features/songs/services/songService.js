import { liveQuery } from 'dexie';
import { getDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createId as defaultCreateId } from '../../../utils/createId.js';
import { EDITABLE_SONG_FIELDS, normalizeSongContent, normalizeSongMetadata } from './songModel.js';

export class SongNotFoundError extends Error {
  constructor(id) {
    super(`Song not found: ${id}`);
    this.name = 'SongNotFoundError';
    this.songId = id;
  }
}

export class VersionConflictError extends Error {
  constructor(id, expectedVersion, actualVersion) {
    super(`Song ${id} changed: expected version ${expectedVersion}, found ${actualVersion}`);
    this.name = 'VersionConflictError';
    this.songId = id;
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}

const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true, ignorePunctuation: true });

function byPosition(a, b) {
  return a.position - b.position;
}

function groupBy(items, getKey) {
  const groups = new Map();
  for (const item of items) {
    const key = getKey(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

/**
 * Local-first song persistence. A song and its sections, lines and chord
 * events form one aggregate: every change bumps the song's `version` and
 * marks it pending so the sync layer can upload it as a unit.
 */
export function createSongService({
  db = getDatabase(),
  now = () => new Date().toISOString(),
  createId = defaultCreateId,
} = {}) {
  const contentTables = [db.song_sections, db.song_lines, db.chord_events];

  function toRows(songId, sections) {
    const rows = { sections: [], lines: [], chords: [] };
    sections.forEach((section, sectionIndex) => {
      rows.sections.push({ id: section.id, song_id: songId, type: section.type, name: section.name, position: sectionIndex });
      section.lines.forEach((line, lineIndex) => {
        rows.lines.push({ id: line.id, section_id: section.id, song_id: songId, lyrics: line.lyrics, position: lineIndex });
        line.chords.forEach((chord, chordIndex) => {
          rows.chords.push({ ...chord, line_id: line.id, song_id: songId, position: chordIndex });
        });
      });
    });
    return rows;
  }

  async function writeContent(songId, sections) {
    const rows = toRows(songId, sections);
    await Promise.all(contentTables.map((table) => table.where('song_id').equals(songId).delete()));
    await db.song_sections.bulkAdd(rows.sections);
    await db.song_lines.bulkAdd(rows.lines);
    await db.chord_events.bulkAdd(rows.chords);
  }

  async function readContent(songId) {
    const [sections, lines, chords] = await Promise.all(
      contentTables.map((table) => table.where('song_id').equals(songId).toArray()),
    );

    const chordsByLine = groupBy(chords.sort(byPosition), (chord) => chord.line_id);
    const linesBySection = groupBy(lines.sort(byPosition), (line) => line.section_id);

    return sections.sort(byPosition).map((section) => ({
      ...section,
      lines: (linesBySection.get(section.id) ?? []).map((line) => ({
        ...line,
        chords: chordsByLine.get(line.id) ?? [],
      })),
    }));
  }

  async function loadSongForWrite(id, expectedVersion, { allowDeleted = false } = {}) {
    const song = await db.songs.get(id);
    if (!song || song.purged_at || (song.deleted_at && !allowDeleted)) throw new SongNotFoundError(id);
    if (expectedVersion !== undefined && expectedVersion !== song.version) {
      throw new VersionConflictError(id, expectedVersion, song.version);
    }
    return song;
  }

  function nextRevision(song, changes) {
    return {
      ...song,
      ...changes,
      version: song.version + 1,
      updated_at: now(),
      sync_status: SYNC_STATUS.PENDING,
    };
  }

  function inWriteTransaction(callback) {
    return db.transaction('rw', db.songs, ...contentTables, callback);
  }

  async function getSong(id, { includeDeleted = false } = {}) {
    return db.transaction('r', db.songs, ...contentTables, async () => {
      const song = await db.songs.get(id);
      if (!song || song.purged_at || (song.deleted_at && !includeDeleted)) return null;
      return { ...song, sections: await readContent(id) };
    });
  }

  async function listSongs({ includeDeleted = false } = {}) {
    const songs = await db.songs.toArray();
    return songs
      .filter((song) => !song.purged_at && (includeDeleted || !song.deleted_at))
      .sort((a, b) => titleCollator.compare(a.title, b.title));
  }

  async function createSong(input = {}) {
    const metadata = normalizeSongMetadata(input);
    const sections = normalizeSongContent(input.sections ?? [], createId);
    const timestamp = now();
    const song = {
      id: createId(),
      user_id: null,
      ...metadata,
      version: 1,
      created_at: timestamp,
      updated_at: timestamp,
      deleted_at: null,
      synced_version: null,
      purged_at: null,
      sync_status: SYNC_STATUS.PENDING,
    };

    await inWriteTransaction(async () => {
      await db.songs.add(song);
      await writeContent(song.id, sections);
    });
    return getSong(song.id);
  }

  async function updateSongMetadata(id, changes, { expectedVersion } = {}) {
    const metadata = normalizeSongMetadata(changes, { partial: true });
    await inWriteTransaction(async () => {
      const song = await loadSongForWrite(id, expectedVersion);
      await db.songs.put(nextRevision(song, metadata));
    });
    return getSong(id);
  }

  /** Replaces all sections, lines and chord events of a song atomically. */
  async function saveSongContent(id, sections, { expectedVersion } = {}) {
    const normalized = normalizeSongContent(sections, createId);
    await inWriteTransaction(async () => {
      const song = await loadSongForWrite(id, expectedVersion);
      await writeContent(id, normalized);
      await db.songs.put(nextRevision(song, {}));
    });
    return getSong(id);
  }

  function setFavorite(id, isFavorite, options) {
    return updateSongMetadata(id, { is_favorite: isFavorite }, options);
  }

  /** Replaces the song's tags (none, one or several). */
  function setSongTags(id, tagIds, options) {
    return updateSongMetadata(id, { tag_ids: tagIds }, options);
  }

  /** Puts a tag on a song or takes it off, based on the stored tags (safe for quick taps). */
  async function setSongTag(id, tagId, present) {
    await inWriteTransaction(async () => {
      const song = await loadSongForWrite(id);
      const current = song.tag_ids ?? [];
      if (current.includes(tagId) === present) return;
      const next = present ? [...current, tagId] : current.filter((existing) => existing !== tagId);
      await db.songs.put(nextRevision(song, normalizeSongMetadata({ tag_ids: next }, { partial: true })));
    });
    return getSong(id);
  }

  /** Soft delete: the song and its content stay stored and can be restored. */
  async function deleteSong(id, { expectedVersion } = {}) {
    await inWriteTransaction(async () => {
      const song = await loadSongForWrite(id, expectedVersion);
      await db.songs.put(nextRevision(song, { deleted_at: now() }));
    });
  }

  async function restoreSong(id) {
    await inWriteTransaction(async () => {
      const song = await loadSongForWrite(id, undefined, { allowDeleted: true });
      if (song.deleted_at) await db.songs.put(nextRevision(song, { deleted_at: null }));
    });
    return getSong(id);
  }

  /**
   * Writes a complete song (record plus content) as given, e.g. from a
   * backup. Metadata and content are validated; identity, version and
   * timestamps are kept, and the song is marked pending for sync. Runs
   * inside the caller's transaction when there is one.
   */
  async function writeSongAggregate(record, sections, { syncStatus = SYNC_STATUS.PENDING, syncedVersion } = {}) {
    const metadata = normalizeSongMetadata(Object.fromEntries(EDITABLE_SONG_FIELDS.map((field) => [field, record[field]])));
    const content = normalizeSongContent(sections, createId);
    const song = {
      id: record.id,
      user_id: record.user_id ?? null,
      ...metadata,
      version: record.version,
      created_at: record.created_at,
      updated_at: record.updated_at,
      deleted_at: record.deleted_at ?? null,
      synced_version: syncedVersion === undefined ? (record.synced_version ?? null) : syncedVersion,
      purged_at: null,
      sync_status: syncStatus,
    };
    await inWriteTransaction(async () => {
      await db.songs.put(song);
      await writeContent(song.id, content);
    });
    return song;
  }

  /**
   * Adds the songs that come with the app, skipping every id already stored
   * (trash included). `bundled` stays on the record while its id is still the
   * one shared by all users; see infrastructure/sync/bundledSongSync.js.
   */
  async function addBundledSongs(songs, timestamp) {
    return inWriteTransaction(async () => {
      const stored = await db.songs.bulkGet(songs.map((song) => song.id));
      const missing = songs.filter((_, index) => !stored[index]);
      const rows = { songs: [], sections: [], lines: [] };
      for (const { id, sections, ...fields } of missing) {
        rows.songs.push({
          id,
          user_id: null,
          ...normalizeSongMetadata(fields),
          version: 1,
          created_at: timestamp,
          updated_at: timestamp,
          deleted_at: null,
          synced_version: null,
          purged_at: null,
          bundled: true,
          sync_status: SYNC_STATUS.BUNDLED,
        });
        const content = toRows(id, normalizeSongContent(sections, createId));
        rows.sections.push(...content.sections);
        rows.lines.push(...content.lines);
      }
      await db.songs.bulkAdd(rows.songs);
      await db.song_sections.bulkAdd(rows.sections);
      await db.song_lines.bulkAdd(rows.lines);
      return missing.length;
    });
  }

  /**
   * Stores a copy of a song under new ids (song, sections, lines, chords), as
   * a new song that has never been synced. Returns the new song's id.
   */
  async function copySongAggregate(record, sections, overrides = {}) {
    const timestamp = now();
    const id = createId();
    const copiedSections = sections.map((section) => ({
      ...section,
      id: createId(),
      lines: section.lines.map((line) => ({
        ...line,
        id: createId(),
        chords: line.chords.map((chord) => ({ ...chord, id: createId() })),
      })),
    }));
    await writeSongAggregate(
      { ...record, id, version: 1, created_at: timestamp, updated_at: timestamp, ...overrides },
      copiedSections,
      { syncedVersion: null },
    );
    return id;
  }

  /** Removes every local trace of a song (no tombstone). */
  async function removeSongLocally(id) {
    await db.transaction('rw', db.songs, ...contentTables, db.song_preferences, db.playlist_songs, async () => {
      await Promise.all(contentTables.map((table) => table.where('song_id').equals(id).delete()));
      await db.song_preferences.delete(id);
      await db.playlist_songs.where('song_id').equals(id).delete();
      await db.songs.delete(id);
    });
  }

  /**
   * Permanently deletes a song from the trash, only on the user's explicit
   * request. A song that was never uploaded is removed at once; a synced
   * one keeps a local tombstone until the deletion reaches the cloud, so it
   * cannot come back from another device.
   */
  async function purgeSong(id) {
    const song = await db.songs.get(id);
    if (!song || song.purged_at) return;
    if (!song.deleted_at) throw new Error('Only songs in the trash can be deleted permanently');
    if (song.synced_version === null || song.synced_version === undefined) {
      await removeSongLocally(id);
      return;
    }
    await db.transaction('rw', db.songs, ...contentTables, db.song_preferences, db.playlist_songs, async () => {
      await Promise.all(contentTables.map((table) => table.where('song_id').equals(id).delete()));
      await db.song_preferences.delete(id);
      await db.playlist_songs.where('song_id').equals(id).delete();
      await db.songs.put({ ...song, purged_at: now(), sync_status: SYNC_STATUS.PENDING });
    });
  }

  /** Lyrics of every song as ordered lines, keyed by song id; for searching. */
  async function listSongLyrics() {
    return db.transaction('r', db.song_sections, db.song_lines, async () => {
      const [sections, lines] = await Promise.all([db.song_sections.toArray(), db.song_lines.toArray()]);
      const linesBySection = groupBy(lines.sort(byPosition), (line) => line.section_id);
      const lyricsBySong = new Map();
      for (const section of sections.sort(byPosition)) {
        const songLines = lyricsBySong.get(section.song_id) ?? [];
        for (const line of linesBySection.get(section.id) ?? []) if (line.lyrics) songLines.push(line.lyrics);
        lyricsBySong.set(section.song_id, songLines);
      }
      return lyricsBySong;
    });
  }

  /** Observables re-emit whenever the underlying records change, also across tabs. */
  function observeSongList(options) {
    return liveQuery(() => listSongs(options));
  }

  function observeSong(id, options) {
    return liveQuery(() => getSong(id, options));
  }

  function observeSongLyrics() {
    return liveQuery(listSongLyrics);
  }

  return {
    getSong,
    listSongs,
    observeSong,
    observeSongList,
    listSongLyrics,
    observeSongLyrics,
    createSong,
    updateSongMetadata,
    saveSongContent,
    setFavorite,
    setSongTags,
    setSongTag,
    deleteSong,
    restoreSong,
    purgeSong,
    writeSongAggregate,
    addBundledSongs,
    copySongAggregate,
    removeSongLocally,
  };
}

let defaultSongService = null;

export function getSongService() {
  defaultSongService ??= createSongService();
  return defaultSongService;
}
