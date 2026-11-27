import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createSongPreferencesService } from '../../features/practice/services/songPreferencesService.js';
import { createSongService } from '../../features/songs/services/songService.js';
import { createDatabase, SYNC_STATUS } from '../database/db.js';
import { createSupabaseTestDatabase } from '../supabase/testing/pgliteSupabase.js';
import { createRemoteSongApi, SyncNetworkError } from './remoteSongApi.js';
import { AccountMismatchError, CONFLICT_CHOICES, createSyncEngine } from './syncEngine.js';

// Two devices (separate IndexedDB databases) syncing through the real SQL
// functions running on PostgreSQL (PGlite).
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';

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

let server;

beforeAll(async () => {
  server = await createSupabaseTestDatabase([USER, OTHER_USER]);
});

afterAll(() => server.close());

const devices = [];

function createClock(start) {
  let time = start;
  return () => new Date((time += 1000)).toISOString();
}

function createDevice({ clockStart = Date.UTC(2026, 0, 1), remote } = {}) {
  const db = createDatabase(`device-${crypto.randomUUID()}`);
  const now = createClock(clockStart);
  const songs = createSongService({ db, now });
  const preferences = createSongPreferencesService({ db, now });
  const api = remote ?? createRemoteSongApi({ rpc: server.rpcAs(USER) });
  const engine = createSyncEngine({ db, songStore: songs, remote: api, now });
  const device = { db, songs, preferences, engine, sync: (userId = USER) => engine.sync(userId) };
  devices.push(device);
  return device;
}

let phone;
let laptop;

beforeEach(async () => {
  await server.pg.exec('truncate public.songs cascade');
  phone = createDevice();
  laptop = createDevice({ clockStart: Date.UTC(2026, 0, 2) });
});

afterEach(async () => {
  await Promise.all(devices.splice(0).map((device) => device.db.delete()));
});

const visible = (song) => song && { title: song.title, artist: song.artist, sections: song.sections };

describe('basic sync', () => {
  it('uploads local songs and downloads them on another device', async () => {
    const song = await phone.songs.createSong({ title: 'Wonderwall', artist: 'Oasis', original_key: 'F#m', sections: SECTIONS });
    expect(await phone.sync()).toMatchObject({ pushed: 1, errors: [] });
    expect(await phone.db.songs.get(song.id)).toMatchObject({ sync_status: SYNC_STATUS.SYNCED, synced_version: 1 });

    expect(await laptop.sync()).toMatchObject({ pulled: 1 });
    const downloaded = await laptop.songs.getSong(song.id);
    expect(visible(downloaded)).toEqual(visible(await phone.songs.getSong(song.id)));
    expect(downloaded).toMatchObject({ sync_status: SYNC_STATUS.SYNCED, version: 1, synced_version: 1 });
  });

  it('sends edits both ways', async () => {
    const song = await phone.songs.createSong({ title: 'Draft', sections: SECTIONS });
    await phone.sync();
    await laptop.sync();

    await laptop.songs.updateSongMetadata(song.id, { title: 'Final' });
    await laptop.sync();
    await phone.sync();
    expect((await phone.songs.getSong(song.id)).title).toBe('Final');

    await phone.songs.saveSongContent(song.id, [{ type: 'chorus', lines: [{ lyrics: 'Nuevo', chords: [] }] }]);
    await phone.sync();
    await laptop.sync();
    expect((await laptop.songs.getSong(song.id)).sections[0]).toMatchObject({ type: 'chorus', lines: [{ lyrics: 'Nuevo' }] });
  });

  it('propagates deletions to the trash and restorations', async () => {
    const song = await phone.songs.createSong({ title: 'Old' });
    await phone.sync();
    await laptop.sync();

    await phone.songs.deleteSong(song.id);
    await phone.sync();
    await laptop.sync();
    expect(await laptop.songs.getSong(song.id)).toBeNull();
    expect(await laptop.songs.getSong(song.id, { includeDeleted: true })).toMatchObject({ title: 'Old' });

    await laptop.songs.restoreSong(song.id);
    await laptop.sync();
    await phone.sync();
    expect(await phone.songs.getSong(song.id)).toMatchObject({ title: 'Old', deleted_at: null });
  });

  it('pages through many changes', async () => {
    for (let n = 1; n <= 130; n += 1) await phone.songs.createSong({ title: `Song ${n}` });
    await phone.sync();
    expect(await laptop.sync()).toMatchObject({ pulled: 130 });
    expect(await laptop.songs.listSongs()).toHaveLength(130);
    // Nothing new: a second round only re-reads the overlap window and changes nothing.
    expect(await laptop.sync()).toMatchObject({ pulled: 0, pushed: 0 });
  });
});

describe('conflicts', () => {
  async function editOnBothDevices() {
    const song = await phone.songs.createSong({ title: 'Shared', sections: SECTIONS });
    await phone.sync();
    await laptop.sync();
    await phone.songs.updateSongMetadata(song.id, { title: 'Edited on phone' });
    await laptop.songs.updateSongMetadata(song.id, { title: 'Edited on laptop' });
    await phone.sync();
    const result = await laptop.sync();
    return { song, result };
  }

  it('never overwrites a newer remote version and keeps both copies aside', async () => {
    const { song, result } = await editOnBothDevices();
    expect(result.conflicts).toBe(1);
    expect(await laptop.db.songs.get(song.id)).toMatchObject({ title: 'Edited on laptop', sync_status: SYNC_STATUS.CONFLICT });

    const [conflict] = await laptop.engine.listConflicts();
    expect(conflict.local.title).toBe('Edited on laptop');
    expect(conflict.remote.song.title).toBe('Edited on phone');

    // While unresolved, nothing is uploaded and the phone keeps its version.
    await laptop.sync();
    await phone.sync();
    expect((await phone.songs.getSong(song.id)).title).toBe('Edited on phone');
  });

  it('keeps the local version when chosen and uploads it', async () => {
    const { song } = await editOnBothDevices();
    await laptop.engine.resolveConflict(song.id, CONFLICT_CHOICES.KEEP_LOCAL);
    expect(await laptop.sync()).toMatchObject({ pushed: 1, conflicts: 0 });
    await phone.sync();
    expect((await phone.songs.getSong(song.id)).title).toBe('Edited on laptop');
    expect(await laptop.engine.listConflicts()).toEqual([]);
  });

  it('keeps the remote version when chosen', async () => {
    const { song } = await editOnBothDevices();
    await laptop.engine.resolveConflict(song.id, CONFLICT_CHOICES.KEEP_REMOTE);
    expect(await laptop.db.songs.get(song.id)).toMatchObject({ title: 'Edited on phone', sync_status: SYNC_STATUS.SYNCED });
    expect(await laptop.sync()).toMatchObject({ pushed: 0, conflicts: 0 });
  });

  it('keeps both versions when chosen', async () => {
    const { song } = await editOnBothDevices();
    await laptop.engine.resolveConflict(song.id, CONFLICT_CHOICES.KEEP_BOTH);
    await laptop.sync();
    await phone.sync();
    const titles = (await phone.songs.listSongs()).map((item) => item.title);
    expect(titles).toEqual(['Edited on laptop (este dispositivo)', 'Edited on phone']);
    expect((await phone.songs.getSong(song.id)).title).toBe('Edited on phone');
  });

  it('does not report a conflict when both devices made the same change', async () => {
    const song = await phone.songs.createSong({ title: 'Same' });
    await phone.sync();
    await laptop.sync();
    await phone.songs.setFavorite(song.id, true);
    await laptop.songs.setFavorite(song.id, true);
    await phone.sync();
    expect(await laptop.sync()).toMatchObject({ conflicts: 0 });
    expect(await laptop.db.songs.get(song.id)).toMatchObject({ is_favorite: true, sync_status: SYNC_STATUS.SYNCED });
  });

  it('keeps edits made while an upload is in flight', async () => {
    const api = createRemoteSongApi({ rpc: server.rpcAs(USER) });
    let device;
    const racing = {
      ...api,
      pushSong: async (...args) => {
        const result = await api.pushSong(...args);
        await device.songs.updateSongMetadata(args[0].id, { title: 'Typed during upload' });
        return result;
      },
    };
    device = createDevice({ remote: racing });
    const song = await device.songs.createSong({ title: 'Uploading' });
    await device.sync();
    expect(await device.db.songs.get(song.id)).toMatchObject({ sync_status: SYNC_STATUS.PENDING, synced_version: 1, version: 2 });

    await phone.sync();
    expect((await phone.songs.getSong(song.id)).title).toBe('Uploading');
    device.engine = createSyncEngine({ db: device.db, songStore: device.songs, remote: api });
    await device.engine.sync(USER);
    await phone.sync();
    expect((await phone.songs.getSong(song.id)).title).toBe('Typed during upload');
  });
});

describe('permanent deletion', () => {
  it('removes the song on every device', async () => {
    const song = await phone.songs.createSong({ title: 'Gone', sections: SECTIONS });
    await phone.sync();
    await laptop.sync();
    await phone.songs.deleteSong(song.id);
    await phone.songs.purgeSong(song.id);
    expect(await phone.songs.getSong(song.id, { includeDeleted: true })).toBeNull();

    await phone.sync();
    expect(await phone.db.songs.get(song.id)).toBeUndefined();
    await laptop.sync();
    expect(await laptop.db.songs.get(song.id)).toBeUndefined();
    expect(await laptop.db.song_lines.where('song_id').equals(song.id).count()).toBe(0);
  });

  it('removes never-synced songs immediately', async () => {
    const song = await phone.songs.createSong({ title: 'Local only' });
    await phone.songs.deleteSong(song.id);
    await phone.songs.purgeSong(song.id);
    expect(await phone.db.songs.get(song.id)).toBeUndefined();
  });

  it('keeps a song restored on another device as a new song', async () => {
    const song = await phone.songs.createSong({ title: 'Wanted', sections: SECTIONS });
    await phone.sync();
    await laptop.sync();
    await phone.songs.deleteSong(song.id);
    await phone.sync();
    await laptop.sync();

    await laptop.songs.restoreSong(song.id);
    await phone.songs.purgeSong(song.id);
    await phone.sync();
    await laptop.sync();

    const [rescued] = await laptop.songs.listSongs();
    expect(rescued).toMatchObject({ title: 'Wanted' });
    expect(rescued.id).not.toBe(song.id);
    expect((await laptop.songs.getSong(rescued.id)).sections[0].lines[0].lyrics).toBe('Hola mundo');
  });

  it('refuses to purge a song that changed elsewhere and keeps the newer copy', async () => {
    const song = await phone.songs.createSong({ title: 'Keep me' });
    await phone.sync();
    await laptop.sync();
    await phone.songs.deleteSong(song.id);
    await phone.sync();
    await laptop.sync();
    await laptop.songs.restoreSong(song.id);
    await laptop.songs.updateSongMetadata(song.id, { title: 'Still needed' });
    await laptop.sync();

    await phone.songs.purgeSong(song.id);
    await phone.sync();
    expect(await phone.songs.getSong(song.id)).toMatchObject({ title: 'Still needed', sync_status: SYNC_STATUS.SYNCED });
  });
});

describe('practice preferences', () => {
  it('sync with the most recent change winning', async () => {
    const song = await phone.songs.createSong({ title: 'Prefs' });
    await phone.sync();
    await laptop.sync();

    await phone.preferences.updatePreferences(song.id, { transpose_semitones: 2 });
    await laptop.preferences.updatePreferences(song.id, { transpose_semitones: -3 }); // later clock
    await phone.sync();
    await laptop.sync();
    await phone.sync();
    expect((await phone.preferences.getPreferences(song.id)).transpose_semitones).toBe(-3);
    expect((await laptop.preferences.getPreferences(song.id)).transpose_semitones).toBe(-3);
  });

  it('wait until their song is in the cloud', async () => {
    const song = await phone.songs.createSong({ title: 'Prefs first' });
    await phone.preferences.updatePreferences(song.id, { font_size: 150 });
    await phone.sync();
    await laptop.sync();
    expect((await laptop.preferences.getPreferences(song.id)).font_size).toBe(150);
  });
});

describe('failures', () => {
  it('keeps everything pending when the server cannot be reached', async () => {
    const offline = createDevice({
      remote: createRemoteSongApi({
        rpc: async () => {
          throw new SyncNetworkError(new TypeError('Failed to fetch'));
        },
      }),
    });
    const song = await offline.songs.createSong({ title: 'Offline' });
    await expect(offline.sync()).rejects.toBeInstanceOf(SyncNetworkError);
    expect(await offline.db.songs.get(song.id)).toMatchObject({ sync_status: SYNC_STATUS.PENDING, synced_version: null });
  });

  it('reports a song the server rejects without blocking the others', async () => {
    await phone.songs.writeSongAggregate(
      { id: 'not-a-uuid', title: 'Broken id', version: 1, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
      [],
    );
    await phone.songs.createSong({ title: 'Fine' });
    const result = await phone.sync();
    expect(result.pushed).toBe(1);
    expect(result.errors).toEqual([expect.objectContaining({ songId: 'not-a-uuid' })]);
    expect(await phone.db.songs.get('not-a-uuid')).toMatchObject({ sync_status: SYNC_STATUS.PENDING });
  });

  it('refuses to mix songs from different accounts on one device', async () => {
    await phone.songs.createSong({ title: 'Mine' });
    await phone.sync(USER);
    await expect(phone.sync(OTHER_USER)).rejects.toBeInstanceOf(AccountMismatchError);
  });
});
