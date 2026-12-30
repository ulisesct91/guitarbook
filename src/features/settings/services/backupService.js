import { getDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createId as defaultCreateId } from '../../../utils/createId.js';
import { normalizePreferenceChanges } from '../../practice/utils/practiceSettings.js';
import { EDITABLE_SONG_FIELDS, normalizeSongContent, normalizeSongMetadata } from '../../songs/services/songModel.js';
import { getSongService } from '../../songs/services/songService.js';
import { normalizeTagName } from '../../tags/services/tagService.js';

export const BACKUP_FORMAT = 'guitarbook-backup';
export const BACKUP_VERSION = 1;

/** What to do with songs that exist on both sides but differ. */
export const CONFLICT_RESOLUTIONS = Object.freeze({
  KEEP_LOCAL: 'keep-local',
  USE_BACKUP: 'use-backup',
  KEEP_BOTH: 'keep-both',
});

export const BACKUP_ERRORS = Object.freeze({
  NOT_JSON: 'not-json',
  NOT_A_BACKUP: 'not-a-backup',
  NEWER_VERSION: 'newer-version',
  INVALID_SONG: 'invalid-song',
  INVALID_PLAYLIST: 'invalid-playlist',
  INVALID_TAG: 'invalid-tag',
});

export class BackupFormatError extends Error {
  constructor(code, detail = null) {
    super(`Invalid backup (${code})${detail ? `: ${detail}` : ''}`);
    this.name = 'BackupFormatError';
    this.code = code;
    this.detail = detail;
  }
}

const PREFERENCE_FIELDS = ['transpose_semitones', 'notation', 'font_size', 'scroll_speed'];

function isTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function pick(object, fields) {
  return Object.fromEntries(fields.filter((field) => object[field] !== undefined).map((field) => [field, object[field]]));
}

/** Sections without storage fields (song_id, position...), as in the backup file. */
function toPlainSections(sections) {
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
        quality: chord.quality,
        bass: chord.bass ?? null,
        char_position: chord.char_position,
        anchor_text: chord.anchor_text ?? null,
        anchor_start: chord.anchor_start ?? null,
        anchor_end: chord.anchor_end ?? null,
      })),
    })),
  }));
}

/** What the user sees of a song; versions and timestamps are ignored. */
function songFingerprint(song) {
  return JSON.stringify({
    ...pick(song, EDITABLE_SONG_FIELDS),
    deleted: Boolean(song.deleted_at),
    sections: toPlainSections(song.sections),
  });
}

function validateSong(input, createId) {
  const label = typeof input?.title === 'string' && input.title.trim() ? input.title.trim() : String(input?.id ?? '?');
  try {
    if (!input || typeof input !== 'object') throw new Error('not an object');
    if (typeof input.id !== 'string' || input.id === '') throw new Error('missing id');
    if (!Number.isInteger(input.version) || input.version < 1) throw new Error('invalid version');
    if (!isTimestamp(input.created_at) || !isTimestamp(input.updated_at)) throw new Error('invalid timestamps');
    if (input.deleted_at !== null && input.deleted_at !== undefined && !isTimestamp(input.deleted_at)) {
      throw new Error('invalid deleted_at');
    }
    const metadata = normalizeSongMetadata(pick(input, EDITABLE_SONG_FIELDS));
    const sections = normalizeSongContent(input.sections ?? [], createId);
    const preferences = input.preferences ? normalizePreferenceChanges(pick(input.preferences, PREFERENCE_FIELDS)) : null;
    return {
      id: input.id,
      ...metadata,
      version: input.version,
      created_at: input.created_at,
      updated_at: input.updated_at,
      deleted_at: input.deleted_at ?? null,
      sections: toPlainSections(sections),
      preferences,
    };
  } catch (error) {
    throw new BackupFormatError(BACKUP_ERRORS.INVALID_SONG, `${label}: ${error.message}`);
  }
}

function validatePlaylist(input) {
  const valid =
    input &&
    typeof input.id === 'string' &&
    typeof input.name === 'string' &&
    input.name.trim() !== '' &&
    Array.isArray(input.song_ids) &&
    input.song_ids.every((id) => typeof id === 'string');
  if (!valid) throw new BackupFormatError(BACKUP_ERRORS.INVALID_PLAYLIST, String(input?.name ?? input?.id ?? '?'));
  return {
    id: input.id,
    name: input.name.trim(),
    created_at: isTimestamp(input.created_at) ? input.created_at : null,
    updated_at: isTimestamp(input.updated_at) ? input.updated_at : null,
    deleted_at: isTimestamp(input.deleted_at) ? input.deleted_at : null,
    song_ids: [...new Set(input.song_ids)],
  };
}

function validateTag(input) {
  try {
    if (!input || typeof input.id !== 'string' || input.id === '') throw new Error('missing id');
    return {
      id: input.id,
      name: normalizeTagName(input.name),
      created_at: isTimestamp(input.created_at) ? input.created_at : null,
      updated_at: isTimestamp(input.updated_at) ? input.updated_at : null,
      deleted_at: isTimestamp(input.deleted_at) ? input.deleted_at : null,
    };
  } catch {
    throw new BackupFormatError(BACKUP_ERRORS.INVALID_TAG, String(input?.name ?? input?.id ?? '?'));
  }
}

/**
 * JSON backup and restore of everything stored on this device. Restoring
 * adds what is missing, skips what is identical and never overwrites a
 * different local song unless the user chooses to.
 */
export function createBackupService({
  db = getDatabase(),
  songService = getSongService(),
  now = () => new Date().toISOString(),
  createId = defaultCreateId,
} = {}) {
  const allTables = [
    db.songs,
    db.song_sections,
    db.song_lines,
    db.chord_events,
    db.playlists,
    db.playlist_songs,
    db.song_preferences,
    db.tags,
  ];

  async function exportBackup() {
    return db.transaction('r', allTables, async () => {
      const records = await db.songs.toArray();
      const songs = [];
      for (const record of records) {
        const song = await songService.getSong(record.id, { includeDeleted: true });
        const preferences = await db.song_preferences.get(record.id);
        songs.push({
          ...pick(song, ['id', ...EDITABLE_SONG_FIELDS, 'version', 'created_at', 'updated_at', 'deleted_at']),
          sections: toPlainSections(song.sections),
          preferences: preferences ? pick(preferences, PREFERENCE_FIELDS) : null,
        });
      }

      const entries = await db.playlist_songs.toArray();
      const playlists = (await db.playlists.toArray()).map((playlist) => ({
        ...pick(playlist, ['id', 'name', 'created_at', 'updated_at', 'deleted_at']),
        song_ids: entries
          .filter((entry) => entry.playlist_id === playlist.id)
          .sort((a, b) => a.position - b.position)
          .map((entry) => entry.song_id),
      }));

      const tags = (await db.tags.toArray()).map((tag) => pick(tag, ['id', 'name', 'created_at', 'updated_at', 'deleted_at']));

      return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at: now(), data: { songs, playlists, tags } };
    });
  }

  /** Parses and validates a backup file's text. Throws BackupFormatError. */
  function parseBackup(text) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new BackupFormatError(BACKUP_ERRORS.NOT_JSON);
    }
    if (!raw || raw.format !== BACKUP_FORMAT || !Number.isInteger(raw.version) || typeof raw.data !== 'object') {
      throw new BackupFormatError(BACKUP_ERRORS.NOT_A_BACKUP);
    }
    if (raw.version > BACKUP_VERSION) throw new BackupFormatError(BACKUP_ERRORS.NEWER_VERSION);
    if (!Array.isArray(raw.data?.songs)) throw new BackupFormatError(BACKUP_ERRORS.NOT_A_BACKUP);

    const songs = raw.data.songs.map((song) => validateSong(song, createId));
    const ids = new Set();
    for (const song of songs) {
      if (ids.has(song.id)) throw new BackupFormatError(BACKUP_ERRORS.INVALID_SONG, `${song.title}: duplicated id`);
      ids.add(song.id);
    }
    const playlists = (raw.data.playlists ?? []).map(validatePlaylist);
    // Backups made before tags existed have none.
    const tags = (raw.data.tags ?? []).map(validateTag);
    return { exportedAt: isTimestamp(raw.exported_at) ? raw.exported_at : null, songs, playlists, tags };
  }

  async function classifySongs(backup) {
    const result = { added: [], unchanged: [], conflicts: [] };
    for (const incoming of backup.songs) {
      const local = await songService.getSong(incoming.id, { includeDeleted: true });
      // An untouched song that came with the app holds no user data: the backup's copy replaces it.
      if (!local || local.sync_status === SYNC_STATUS.BUNDLED) result.added.push(incoming);
      else if (songFingerprint(local) === songFingerprint(incoming)) result.unchanged.push(incoming);
      else result.conflicts.push({ local, incoming });
    }
    return result;
  }

async function countNewTags(backup) {
    const existing = await db.tags.bulkGet(backup.tags.map((tag) => tag.id));
    return backup.tags.filter((tag, index) => !existing[index] && !tag.deleted_at).length;
  }

  /** Preview of what restoring would do, for the confirmation dialog. */
  async function analyzeBackup(backup) {
    const songs = await db.transaction('r', allTables, () => classifySongs(backup));
    const existingPlaylists = new Set((await db.playlists.toArray()).map((playlist) => playlist.id));
    return {
      exportedAt: backup.exportedAt,
      added: songs.added.map((song) => ({ id: song.id, title: song.title, deleted: Boolean(song.deleted_at) })),
      unchanged: songs.unchanged.map((song) => ({ id: song.id, title: song.title })),
      conflicts: songs.conflicts.map(({ local, incoming }) => ({
        id: incoming.id,
        title: incoming.title,
        localTitle: local.title,
        localUpdatedAt: local.updated_at,
        backupUpdatedAt: incoming.updated_at,
      })),
      newPlaylists: backup.playlists.filter((playlist) => !existingPlaylists.has(playlist.id)).length,
      newTags: await countNewTags(backup),
    };
  }

  async function writePreferences(songId, preferences) {
    if (!preferences) return;
    const stored = await db.song_preferences.get(songId);
    await db.song_preferences.put({ ...stored, ...preferences, song_id: songId, updated_at: now(), sync_status: SYNC_STATUS.PENDING });
  }

  /**
   * Restores a parsed backup in one transaction: if anything fails, nothing
   * changes. Songs are re-classified inside the transaction so edits made
   * after the preview are never overwritten unnoticed.
   */
  async function importBackup(backup, { conflictResolution = CONFLICT_RESOLUTIONS.KEEP_LOCAL } = {}) {
    if (!Object.values(CONFLICT_RESOLUTIONS).includes(conflictResolution)) {
      throw new TypeError(`Unknown conflict resolution: ${conflictResolution}`);
    }

    return db.transaction('rw', allTables, async () => {
      const summary = { added: 0, unchanged: 0, replaced: 0, copied: 0, keptLocal: 0, playlistsAdded: 0, tagsAdded: 0 };

      // Tags first: restored songs refer to them. Existing tags are left as they are.
      for (const tag of backup.tags) {
        if (await db.tags.get(tag.id)) continue;
        const timestamp = now();
        await db.tags.add({
          id: tag.id,
          user_id: null,
          name: tag.name,
          version: 1,
          synced_version: null,
          created_at: tag.created_at ?? timestamp,
          updated_at: tag.updated_at ?? timestamp,
          deleted_at: tag.deleted_at,
          sync_status: SYNC_STATUS.PENDING,
        });
        if (!tag.deleted_at) summary.tagsAdded += 1;
      }
      const songs = await classifySongs(backup);
      summary.unchanged = songs.unchanged.length;

      for (const incoming of songs.added) {
        await songService.writeSongAggregate(incoming, incoming.sections);
        await writePreferences(incoming.id, incoming.preferences);
        summary.added += 1;
      }

      for (const { local, incoming } of songs.conflicts) {
        if (conflictResolution === CONFLICT_RESOLUTIONS.KEEP_LOCAL) {
          summary.keptLocal += 1;
        } else if (conflictResolution === CONFLICT_RESOLUTIONS.USE_BACKUP) {
          // A newer version number keeps optimistic concurrency and sync consistent.
          const version = Math.max(local.version, incoming.version) + 1;
          await songService.writeSongAggregate({ ...incoming, version, updated_at: now() }, incoming.sections, {
            syncedVersion: local.synced_version ?? null,
          });
          await writePreferences(incoming.id, incoming.preferences);
          summary.replaced += 1;
        } else {
          const id = await songService.copySongAggregate(incoming, incoming.sections, {
            title: `${incoming.title} (copia)`,
          });
          await writePreferences(id, incoming.preferences);
          summary.copied += 1;
        }
      }

      for (const playlist of backup.playlists) {
        if (await db.playlists.get(playlist.id)) continue;
        const timestamp = now();
        await db.playlists.add({
          id: playlist.id,
          user_id: null,
          name: playlist.name,
          version: 1,
          synced_version: null,
          synced_snapshot: null,
          created_at: playlist.created_at ?? timestamp,
          updated_at: playlist.updated_at ?? timestamp,
          deleted_at: playlist.deleted_at,
          sync_status: SYNC_STATUS.PENDING,
        });
        const existing = await db.songs.bulkGet(playlist.song_ids);
        const entries = playlist.song_ids
          .filter((_, index) => existing[index])
          .map((songId, position) => ({ playlist_id: playlist.id, song_id: songId, position }));
        await db.playlist_songs.bulkAdd(entries);
        summary.playlistsAdded += 1;
      }

      return summary;
    });
  }

  return { exportBackup, parseBackup, analyzeBackup, importBackup };
}

let defaultBackupService = null;

export function getBackupService() {
  defaultBackupService ??= createBackupService();
  return defaultBackupService;
}
