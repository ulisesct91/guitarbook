import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPlaylistService } from '../../features/playlists/services/playlistService.js';
import { createSongPreferencesService } from '../../features/practice/services/songPreferencesService.js';
import { createSongService } from '../../features/songs/services/songService.js';
import { createTagService } from '../../features/tags/services/tagService.js';
import { createDatabase, SYNC_STATUS } from '../database/db.js';
import { createSupabaseTestDatabase } from '../supabase/testing/pgliteSupabase.js';
import { createRemoteSongApi, SyncNetworkError } from './remoteSongApi.js';
import { AccountMismatchError, CONFLICT_CHOICES, createSyncEngine } from './syncEngine.js';
import { OutdatedServerSchemaError } from './syncTypes.js';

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
  const playlists = createPlaylistService({ db, now });
  const tags = createTagService({ db, now });
  const engine = createSyncEngine({ db, songStore: songs, playlistStore: playlists, tagStore: tags, remote: api, now });
  const device = { db, songs, preferences, playlists, tags, engine, sync: (userId = USER) => engine.sync(userId) };
  devices.push(device);
  return device;
}

let phone;
let laptop;

beforeEach(async () => {
  await server.pg.exec('truncate public.songs cascade');
  await server.pg.exec('truncate public.tags');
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
    device.engine = createSyncEngine({
      db: device.db,
      songStore: device.songs,
      playlistStore: device.playlists,
      tagStore: device.tags,
      remote: api,
    });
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

describe('playlists', () => {
  const songIdsOf = async (device, id) => (await device.playlists.getPlaylist(id)).entries.map((entry) => entry.songId);
  const createSongs = (device, ...titles) => Promise.all(titles.map((title) => device.songs.createSong({ title })));

  it('sync with their songs in order, including renames, reorders and deletions', async () => {
    const [a, b] = await createSongs(phone, 'A', 'B');
    const list = await phone.playlists.createPlaylist('Domingo', [a.id, b.id]);
    expect(await phone.sync()).toMatchObject({ playlistsPushed: 1, errors: [] });
    expect(await phone.db.playlists.get(list.id)).toMatchObject({ sync_status: SYNC_STATUS.SYNCED, synced_version: 1 });

    expect(await laptop.sync()).toMatchObject({ playlistsPulled: 1 });
    expect(await laptop.playlists.getPlaylist(list.id)).toMatchObject({ name: 'Domingo' });
    expect(await songIdsOf(laptop, list.id)).toEqual([a.id, b.id]);

    await laptop.playlists.moveSong(list.id, b.id, 0);
    await laptop.playlists.renamePlaylist(list.id, 'Misa del domingo');
    await laptop.sync();
    await phone.sync();
    expect(await phone.playlists.getPlaylist(list.id)).toMatchObject({ name: 'Misa del domingo' });
    expect(await songIdsOf(phone, list.id)).toEqual([b.id, a.id]);

    await phone.playlists.deletePlaylist(list.id);
    await phone.sync();
    await laptop.sync();
    expect(await laptop.playlists.getPlaylist(list.id)).toBeNull();
    expect(await laptop.playlists.getPlaylist(list.id, { includeDeleted: true })).not.toBeNull();
  });

  it('wait until the songs they contain are in the cloud', async () => {
    const api = createRemoteSongApi({ rpc: server.rpcAs(USER) });
    let rejectSongs = true;
    const device = createDevice({
      remote: {
        ...api,
        pushSong: async (...args) => {
          if (rejectSongs) throw new Error('rejected');
          return api.pushSong(...args);
        },
      },
    });
    const song = await device.songs.createSong({ title: 'New' });
    const list = await device.playlists.createPlaylist('Lista', [song.id]);
    expect(await device.sync()).toMatchObject({ playlistsPushed: 0 });
    expect(await device.db.playlists.get(list.id)).toMatchObject({ sync_status: SYNC_STATUS.PENDING });

    rejectSongs = false;
    expect(await device.sync()).toMatchObject({ pushed: 1, playlistsPushed: 1 });
    await laptop.sync();
    expect(await songIdsOf(laptop, list.id)).toEqual([song.id]);
  });

  it('merge changes pushed from two devices without losing songs', async () => {
    const [a, b, c] = await createSongs(phone, 'A', 'B', 'C');
    const list = await phone.playlists.createPlaylist('Ensayo', [a.id]);
    await phone.sync();
    await laptop.sync();

    await phone.playlists.addSongs(list.id, [b.id]);
    await laptop.playlists.addSongs(list.id, [c.id]);
    await laptop.playlists.removeSong(list.id, a.id);
    await phone.sync();
    await laptop.sync();
    await phone.sync();

    expect(await songIdsOf(laptop, list.id)).toEqual([b.id, c.id]);
    expect(await songIdsOf(phone, list.id)).toEqual([b.id, c.id]);
    expect(await laptop.db.playlists.get(list.id)).toMatchObject({ sync_status: SYNC_STATUS.SYNCED });
  });

  it('merge a rename from one device with songs added on another', async () => {
    const [a, b] = await createSongs(phone, 'A', 'B');
    const list = await phone.playlists.createPlaylist('Lista', [a.id]);
    await phone.sync();
    await laptop.sync();
    await phone.playlists.renamePlaylist(list.id, 'Renombrada');
    await phone.sync();
    await laptop.playlists.addSongs(list.id, [b.id]);
    await laptop.sync();
    await phone.sync();
    expect(await phone.playlists.getPlaylist(list.id)).toMatchObject({ name: 'Renombrada' });
    expect(await songIdsOf(phone, list.id)).toEqual([a.id, b.id]);
  });

  it('drop songs deleted permanently on any device', async () => {
    const [a, b] = await createSongs(phone, 'A', 'B');
    const list = await phone.playlists.createPlaylist('Lista', [a.id, b.id]);
    await phone.sync();
    await laptop.sync();
    await phone.songs.deleteSong(a.id);
    await phone.songs.purgeSong(a.id);
    await phone.sync();
    await laptop.sync();
    expect(await songIdsOf(laptop, list.id)).toEqual([b.id]);

    const tablet = createDevice();
    await tablet.sync();
    expect(await songIdsOf(tablet, list.id)).toEqual([b.id]);
  });

  it('follow a song that had to be kept as a copy', async () => {
    const song = await phone.songs.createSong({ title: 'Wanted' });
    const list = await phone.playlists.createPlaylist('Lista', [song.id]);
    await phone.songs.deleteSong(song.id);
    await phone.sync();
    await laptop.sync();
    await laptop.songs.restoreSong(song.id);
    await phone.songs.purgeSong(song.id);
    await phone.sync();
    await laptop.sync();

    const [rescued] = await laptop.songs.listSongs();
    expect(rescued.id).not.toBe(song.id);
    expect(await songIdsOf(laptop, list.id)).toEqual([rescued.id]);
    await laptop.sync();
    await phone.sync();
    expect(await songIdsOf(phone, list.id)).toEqual([rescued.id]);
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

describe('hymn numbers', () => {
  it('brings the hymnal and hymn number to the other device', async () => {
    const song = await phone.songs.createSong({ title: 'Cuán grande es Él', hymnal: 'Himnos congregacionales', hymn_number: 145 });
    await phone.sync();
    await laptop.sync();
    expect(await laptop.songs.getSong(song.id)).toMatchObject({ hymnal: 'Himnos congregacionales', hymn_number: 145 });

    await laptop.songs.updateSongMetadata(song.id, { hymn_number: 146 });
    await laptop.sync();
    await phone.sync();
    expect(await phone.songs.getSong(song.id)).toMatchObject({ hymn_number: 146, sync_status: SYNC_STATUS.SYNCED });
  });
});

describe('tags', () => {
  it('brings tags and the songs that carry them to the other device', async () => {
    const sunday = await phone.tags.createTag('Domingo');
    const easy = await phone.tags.createTag('Fácil');
    const song = await phone.songs.createSong({ title: 'Cuán grande es Él' });
    await phone.songs.setSongTags(song.id, [sunday.id, easy.id]);

    expect(await phone.sync()).toMatchObject({ pushed: 1, tagsPushed: 2, errors: [] });
    expect(await laptop.sync()).toMatchObject({ pulled: 1, tagsPulled: 2, errors: [] });

    expect((await laptop.tags.listTags()).map((tag) => tag.name)).toEqual(['Domingo', 'Fácil']);
    expect((await laptop.songs.getSong(song.id)).tag_ids).toEqual([sunday.id, easy.id].sort());
    expect(await laptop.db.tags.get(sunday.id)).toMatchObject({ sync_status: SYNC_STATUS.SYNCED, synced_version: 1 });
  });

  it('removing a tag from a song reaches the other device', async () => {
    const tag = await phone.tags.createTag('Domingo');
    const song = await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id] });
    await phone.sync();
    await laptop.sync();

    await laptop.songs.setSongTags(song.id, []);
    await laptop.sync();
    await phone.sync();
    expect((await phone.songs.getSong(song.id)).tag_ids).toEqual([]);
  });

  it('keeps the most recent change when a tag changed on both devices', async () => {
    const tag = await phone.tags.createTag('Domingo');
    await phone.sync();
    await laptop.sync();

    // The laptop clock runs a day ahead, so its rename is the most recent.
    await phone.tags.renameTag(tag.id, 'Dominical');
    await laptop.tags.renameTag(tag.id, 'Misa');
    await phone.sync();
    await laptop.sync();
    await phone.sync();

    expect((await phone.tags.listTags()).map((item) => item.name)).toEqual(['Misa']);
    expect((await laptop.tags.listTags()).map((item) => item.name)).toEqual(['Misa']);
    expect(await phone.db.tags.get(tag.id)).toMatchObject({ sync_status: SYNC_STATUS.SYNCED });
  });

  it('a deleted tag disappears on the other device while songs keep working', async () => {
    const tag = await phone.tags.createTag('Domingo');
    const song = await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id] });
    await phone.sync();
    await laptop.sync();

    await phone.tags.deleteTag(tag.id);
    await phone.sync();
    await laptop.sync();
    expect(await laptop.tags.listTags()).toEqual([]);
    expect(await laptop.songs.getSong(song.id)).toMatchObject({ title: 'Himno' });
  });
});

describe('repair of fields dropped by an outdated server', () => {
  const REPAIR_KEY = 'song_fields_repaired_v1';

  // What the server did before the tags and hymn-number migrations: it kept
  // the song but not those fields, and the device still marked it as synced.
  async function syncWithOutdatedServer(device) {
    await device.sync();
    await server.pg.exec("update public.songs set tag_ids = '{}', hymnal = null, hymn_number = null");
    await device.db.sync_state.delete(REPAIR_KEY);
  }

  it('uploads the tags and hymn numbers again so the other device gets them', async () => {
    const tag = await phone.tags.createTag('Domingo');
    const tagged = await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id], hymnal: 'Himnario', hymn_number: 12 });
    const plain = await phone.songs.createSong({ title: 'Sin etiquetas' });
    await syncWithOutdatedServer(phone);

    expect(await phone.sync()).toMatchObject({ repaired: 1, pushed: 1, errors: [] });
    await laptop.sync();
    expect(await laptop.songs.getSong(tagged.id)).toMatchObject({ tag_ids: [tag.id], hymnal: 'Himnario', hymn_number: 12 });
    expect(await laptop.songs.getSong(plain.id)).toMatchObject({ tag_ids: [] });
    expect(await phone.db.songs.get(tagged.id)).toMatchObject({ sync_status: SYNC_STATUS.SYNCED });
  });

  it('keeps newer changes made on another device and adds the missing fields', async () => {
    const tag = await phone.tags.createTag('Domingo');
    const song = await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id] });
    await syncWithOutdatedServer(phone);
    await laptop.sync();
    await laptop.songs.updateSongMetadata(song.id, { title: 'Himno nuevo' });
    await laptop.sync();

    expect(await phone.sync()).toMatchObject({ repaired: 1, conflicts: 0, errors: [] });
    await laptop.sync();
    for (const device of [phone, laptop]) {
      expect(await device.songs.getSong(song.id)).toMatchObject({ title: 'Himno nuevo', tag_ids: [tag.id] });
    }
  });

  it('runs only once per device', async () => {
    const tag = await phone.tags.createTag('Domingo');
    await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id] });
    await syncWithOutdatedServer(phone);
    await phone.sync();

    await server.pg.exec("update public.songs set tag_ids = '{}'");
    expect(await phone.sync()).toMatchObject({ repaired: 0, pushed: 0 });
  });
});

describe('safeguards', () => {
  it('an outdated app that does not send tags or hymn numbers does not erase them', async () => {
    const tag = await phone.tags.createTag('Domingo');
    const song = await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id], hymnal: 'Himnario', hymn_number: 7 });
    await phone.sync();

    // What an app version from before tags and hymn numbers uploads.
    const [{ song: remote, sections }] = await createRemoteSongApi({ rpc: server.rpcAs(USER) }).getSongs([song.id]);
    const { tag_ids: _tags, hymnal: _hymnal, hymn_number: _number, ...oldPayload } = remote;
    const result = await server.rpcAs(USER)('push_song', {
      p_song: { ...oldPayload, title: 'Himno editado', version: remote.version + 1 },
      p_sections: sections,
      p_base_version: remote.version,
    });
    expect(result).toMatchObject({ status: 'ok' });

    await laptop.sync();
    expect(await laptop.songs.getSong(song.id)).toMatchObject({
      title: 'Himno editado',
      tag_ids: [tag.id],
      hymnal: 'Himnario',
      hymn_number: 7,
    });
  });

  it('does not sync with a cloud database that misses migrations', async () => {
    const api = createRemoteSongApi({ rpc: server.rpcAs(USER) });
    const device = createDevice({ remote: { ...api, getSchemaVersion: async () => 4 } });
    const song = await device.songs.createSong({ title: 'Himno' });

    await expect(device.sync()).rejects.toBeInstanceOf(OutdatedServerSchemaError);
    expect(await device.db.songs.get(song.id)).toMatchObject({ sync_status: SYNC_STATUS.PENDING, synced_version: null });
  });

  it('a remote song this device cannot store does not block the others and is retried', async () => {
    const broken = await phone.songs.createSong({ title: 'A' });
    await phone.songs.createSong({ title: 'B' });
    await phone.sync();
    await server.pg.query("update public.songs set original_key = 'not a key' where id = $1", [broken.id]);

    const result = await laptop.sync();
    expect(result.errors).toEqual([expect.objectContaining({ songId: broken.id })]);
    expect((await laptop.songs.listSongs()).map((song) => song.title)).toEqual(['B']);
    expect(await laptop.db.sync_state.get('songs_retry_ids')).toMatchObject({ value: [broken.id] });

    await server.pg.query("update public.songs set original_key = 'G' where id = $1", [broken.id]);
    expect(await laptop.sync()).toMatchObject({ errors: [] });
    expect(await laptop.songs.getSong(broken.id)).toMatchObject({ title: 'A', original_key: 'G' });
    expect(await laptop.db.sync_state.get('songs_retry_ids')).toMatchObject({ value: [] });
  });
});

describe('songs saved before tags and hymn numbers existed', () => {
  const LATER_FIELDS = ['tag_ids', 'hymnal', 'hymn_number'];

  async function forgetLaterFields(device, songId) {
    const stored = await device.db.songs.get(songId);
    await device.db.songs.put(Object.fromEntries(Object.entries(stored).filter(([field]) => !LATER_FIELDS.includes(field))));
  }

  it('uploads them, both new and edited or deleted later', async () => {
    const song = await phone.songs.createSong({ title: 'Antigua', sections: SECTIONS });
    await forgetLaterFields(phone, song.id);
    expect(await phone.sync()).toMatchObject({ pushed: 1, errors: [] });

    await phone.songs.deleteSong(song.id);
    expect(await phone.sync()).toMatchObject({ pushed: 1, errors: [] });
    await laptop.sync();
    expect(await laptop.songs.getSong(song.id, { includeDeleted: true })).toMatchObject({ title: 'Antigua', deleted_at: expect.any(String) });
  });

  it('keeps the tags and hymn number the cloud already has', async () => {
    const tag = await phone.tags.createTag('Domingo');
    const song = await phone.songs.createSong({ title: 'Himno', tag_ids: [tag.id], hymnal: 'Himnario', hymn_number: 7 });
    await phone.sync();
    await forgetLaterFields(phone, song.id);
    await phone.songs.updateSongMetadata(song.id, { title: 'Himno editado' });
    expect(await phone.sync()).toMatchObject({ pushed: 1, errors: [] });

    await laptop.sync();
    expect(await laptop.songs.getSong(song.id)).toMatchObject({
      title: 'Himno editado',
      tag_ids: [tag.id],
      hymnal: 'Himnario',
      hymn_number: 7,
    });
  });
});
