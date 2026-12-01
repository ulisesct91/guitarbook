import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createSongPreferencesService } from '../../practice/services/songPreferencesService.js';
import { createSongService } from '../../songs/services/songService.js';
import { createTagService } from '../../tags/services/tagService.js';
import { BACKUP_ERRORS, BackupFormatError, CONFLICT_RESOLUTIONS, createBackupService } from './backupService.js';

function createClock(start = Date.UTC(2026, 0, 1)) {
  let time = start;
  return () => new Date((time += 1000)).toISOString();
}

const SECTIONS = [
  {
    type: 'verse',
    lines: [
      {
        lyrics: 'Hola mundo',
        chords: [{ root: 'G', quality: '', bass: 'B', char_position: 0, anchor_text: 'Hola', anchor_start: 0, anchor_end: 4 }],
      },
    ],
  },
];

function createDevice() {
  const db = createDatabase(`test-${crypto.randomUUID()}`);
  const now = createClock();
  const songs = createSongService({ db, now });
  const preferences = createSongPreferencesService({ db, now });
  const backup = createBackupService({ db, songService: songs, now });
  const tags = createTagService({ db, now });
  return { db, songs, preferences, backup, tags };
}

let device;
let other;

beforeEach(() => {
  device = createDevice();
  other = createDevice();
});

afterEach(async () => {
  await device.db.delete();
  await other.db.delete();
});

async function roundTrip(from) {
  return JSON.stringify(await from.backup.exportBackup());
}

describe('exportBackup', () => {
  it('includes songs with content, deleted songs and practice preferences', async () => {
    const kept = await device.songs.createSong({ title: 'Kept', original_key: 'G', sections: SECTIONS });
    const deleted = await device.songs.createSong({ title: 'Deleted' });
    await device.songs.deleteSong(deleted.id);
    await device.preferences.updatePreferences(kept.id, { transpose_semitones: 2 });

    const file = await device.backup.exportBackup();
    expect(file).toMatchObject({ format: 'guitarbook-backup', version: 1 });
    const byTitle = Object.fromEntries(file.data.songs.map((song) => [song.title, song]));
    expect(byTitle.Kept.sections[0].lines[0].chords[0]).toMatchObject({ root: 'G', bass: 'B', anchor_text: 'Hola' });
    expect(byTitle.Kept.preferences).toEqual({ transpose_semitones: 2, notation: 'auto', font_size: 100, scroll_speed: 3 });
    expect(byTitle.Deleted.deleted_at).not.toBeNull();
    expect(byTitle.Kept).not.toHaveProperty('sync_status');
  });
});

describe('restoring on another device', () => {
  it('recreates every song exactly, including the trash', async () => {
    const song = await device.songs.createSong({ title: 'Song', artist: 'Band', original_key: 'Em', sections: SECTIONS });
    await device.songs.setFavorite(song.id, true);
    const trashed = await device.songs.createSong({ title: 'Old' });
    await device.songs.deleteSong(trashed.id);
    await device.preferences.updatePreferences(song.id, { font_size: 140 });

    const parsed = other.backup.parseBackup(await roundTrip(device));
    const preview = await other.backup.analyzeBackup(parsed);
    expect(preview.added.map((item) => item.title).sort()).toEqual(['Old', 'Song']);
    expect(preview.conflicts).toEqual([]);

    expect(await other.backup.importBackup(parsed)).toMatchObject({ added: 2, unchanged: 0, replaced: 0 });
    const original = await device.songs.getSong(song.id);
    const restored = await other.songs.getSong(song.id);
    expect(restored).toEqual({ ...original, sync_status: SYNC_STATUS.PENDING });
    expect(await other.songs.getSong(trashed.id)).toBeNull();
    expect(await other.songs.getSong(trashed.id, { includeDeleted: true })).toMatchObject({ title: 'Old' });
    expect((await other.preferences.getPreferences(song.id)).font_size).toBe(140);
  });

  it('skips songs that are already identical', async () => {
    await device.songs.createSong({ title: 'Same', sections: SECTIONS });
    const text = await roundTrip(device);
    const parsed = device.backup.parseBackup(text);
    expect((await device.backup.analyzeBackup(parsed)).unchanged).toHaveLength(1);
    expect(await device.backup.importBackup(parsed)).toMatchObject({ added: 0, unchanged: 1 });
  });
});

describe('conflicts', () => {
  async function createConflict() {
    const song = await device.songs.createSong({ title: 'Original', sections: SECTIONS });
    const parsed = device.backup.parseBackup(await roundTrip(device));
    const edited = await device.songs.updateSongMetadata(song.id, { title: 'Edited here' });
    return { song, parsed, edited };
  }

  it('reports songs that differ from the local version', async () => {
    const { song, parsed } = await createConflict();
    const preview = await device.backup.analyzeBackup(parsed);
    expect(preview.conflicts).toEqual([
      expect.objectContaining({ id: song.id, title: 'Original', localTitle: 'Edited here' }),
    ]);
  });

  it('keeps the local version by default', async () => {
    const { song, parsed, edited } = await createConflict();
    expect(await device.backup.importBackup(parsed)).toMatchObject({ keptLocal: 1 });
    expect(await device.songs.getSong(song.id)).toEqual(edited);
  });

  it('replaces the local version with a higher version number when asked', async () => {
    const { song, parsed, edited } = await createConflict();
    await device.backup.importBackup(parsed, { conflictResolution: CONFLICT_RESOLUTIONS.USE_BACKUP });
    const restored = await device.songs.getSong(song.id);
    expect(restored.title).toBe('Original');
    expect(restored.version).toBe(edited.version + 1);
    expect(restored.sync_status).toBe(SYNC_STATUS.PENDING);
  });

  it('keeps both versions as separate songs when asked', async () => {
    const { song, parsed, edited } = await createConflict();
    expect(await device.backup.importBackup(parsed, { conflictResolution: CONFLICT_RESOLUTIONS.KEEP_BOTH })).toMatchObject({
      copied: 1,
    });
    const songs = await device.songs.listSongs();
    expect(songs.map((item) => item.title)).toEqual(['Edited here', 'Original (copia)']);
    const copy = await device.songs.getSong(songs[1].id);
    expect(copy.id).not.toBe(song.id);
    expect(copy.sections[0].id).not.toBe(edited.sections[0].id);
    expect(copy.sections[0].lines[0].chords[0]).toMatchObject({ root: 'G', bass: 'B' });
    expect(await device.songs.getSong(song.id)).toEqual(edited);
  });
});

describe('parseBackup', () => {
  const backupWith = (songs) => JSON.stringify({ format: 'guitarbook-backup', version: 1, data: { songs, playlists: [] } });
  const validSong = {
    id: 's1',
    title: 'Song',
    version: 1,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    sections: SECTIONS,
  };

  function expectError(text, code) {
    try {
      device.backup.parseBackup(text);
    } catch (error) {
      expect(error).toBeInstanceOf(BackupFormatError);
      expect(error.code).toBe(code);
      return;
    }
    throw new Error('expected parseBackup to throw');
  }

  it('rejects files that are not GuitarBook backups', () => {
    expectError('not json', BACKUP_ERRORS.NOT_JSON);
    expectError('{"songs": []}', BACKUP_ERRORS.NOT_A_BACKUP);
    expectError(JSON.stringify({ format: 'guitarbook-backup', version: 99, data: { songs: [] } }), BACKUP_ERRORS.NEWER_VERSION);
  });

  it('rejects invalid songs and names them', () => {
    expectError(backupWith([{ ...validSong, title: '' }]), BACKUP_ERRORS.INVALID_SONG);
    expectError(backupWith([{ ...validSong, version: 0 }]), BACKUP_ERRORS.INVALID_SONG);
    expectError(backupWith([validSong, validSong]), BACKUP_ERRORS.INVALID_SONG);
    const badChord = structuredClone(validSong);
    badChord.sections[0].lines[0].chords[0].anchor_text = 'Chau';
    expect(() => device.backup.parseBackup(backupWith([badChord]))).toThrow(
      expect.objectContaining({ code: BACKUP_ERRORS.INVALID_SONG, detail: expect.stringMatching(/^Song: /) }),
    );
  });

  it('accepts a valid minimal backup', () => {
    expect(device.backup.parseBackup(backupWith([validSong])).songs).toHaveLength(1);
  });
});

describe('atomicity', () => {
  it('writes nothing when one song fails during the restore', async () => {
    const parsed = device.backup.parseBackup(
      JSON.stringify({
        format: 'guitarbook-backup',
        version: 1,
        data: {
          songs: [1, 2].map((n) => ({
            id: `s${n}`,
            title: `Song ${n}`,
            version: 1,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: '2026-01-01T00:00:00.000Z',
            sections: [],
          })),
        },
      }),
    );
    const failing = createBackupService({
      db: device.db,
      songService: {
        ...device.songs,
        writeSongAggregate: async (record, sections) => {
          if (record.id === 's2') throw new Error('disk full');
          return device.songs.writeSongAggregate(record, sections);
        },
      },
    });
    await expect(failing.importBackup(parsed)).rejects.toThrow('disk full');
    expect(await device.songs.listSongs({ includeDeleted: true })).toEqual([]);
  });
});

describe('playlists', () => {
  it('restores missing playlists with the songs that exist', async () => {
    const song = await device.songs.createSong({ title: 'Song' });
    const text = JSON.stringify({
      format: 'guitarbook-backup',
      version: 1,
      data: {
        songs: (await device.backup.exportBackup()).data.songs,
        playlists: [{ id: 'p1', name: 'Domingo', song_ids: [song.id, 'missing'] }],
      },
    });
    const parsed = other.backup.parseBackup(text);
    expect(await other.backup.importBackup(parsed)).toMatchObject({ added: 1, playlistsAdded: 1 });
    expect(await other.db.playlist_songs.toArray()).toEqual([{ playlist_id: 'p1', song_id: song.id, position: 0 }]);
    expect(await other.db.playlists.get('p1')).toMatchObject({ version: 1, synced_version: null, sync_status: 'pending' });
    expect(await other.backup.importBackup(parsed)).toMatchObject({ playlistsAdded: 0 });
  });

  it('backs up tags and the tags of each song, restoring the missing ones', async () => {
    const sunday = await device.tags.createTag('Domingo');
    const old = await device.tags.createTag('Vieja');
    await device.tags.deleteTag(old.id);
    await device.songs.createSong({ title: 'Himno', tag_ids: [sunday.id] });

    const parsed = other.backup.parseBackup(await roundTrip(device));
    expect(await other.backup.analyzeBackup(parsed)).toMatchObject({ newTags: 1 });
    expect(await other.backup.importBackup(parsed)).toMatchObject({ added: 1, tagsAdded: 1 });
    expect((await other.tags.listTags()).map((tag) => tag.name)).toEqual(['Domingo']);
    const [song] = await other.songs.listSongs();
    expect(song.tag_ids).toEqual([sunday.id]);
    expect(await other.backup.importBackup(parsed)).toMatchObject({ tagsAdded: 0, unchanged: 1 });
  });

  it('accepts backups made before tags existed', async () => {
    const text = JSON.stringify({ format: 'guitarbook-backup', version: 1, data: { songs: [] } });
    expect(other.backup.parseBackup(text).tags).toEqual([]);
  });
});
