import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { createPlaylistService } from '../../features/playlists/services/playlistService.js';
import { createSongPreferencesService } from '../../features/practice/services/songPreferencesService.js';
import { HYMNAL_FORMAT, installBundledSongs } from '../../features/songs/services/bundledSongs.js';
import { createSongService } from '../../features/songs/services/songService.js';
import { createTagService } from '../../features/tags/services/tagService.js';
import { createDatabase, SYNC_STATUS } from '../database/db.js';
import { createSupabaseTestDatabase } from '../supabase/testing/pgliteSupabase.js';
import { createRemoteSongApi } from './remoteSongApi.js';
import { createSyncEngine } from './syncEngine.js';

const OWNER = '11111111-1111-4111-8111-111111111111';
const GUEST = '22222222-2222-4222-8222-222222222222';
const ID_A = 'aaaaaaaa-1111-5111-8111-111111111111';
const ID_B = 'bbbbbbbb-2222-5222-8222-222222222222';
const hymnal = {
  format: HYMNAL_FORMAT,
  generated_at: '2026-01-01T00:00:00.000Z',
  songs: [
    { id: ID_A, title: 'Himno A', sections: [{ type: 'verse', lines: ['Uno', 'Dos'] }] },
    { id: ID_B, title: 'Himno B', sections: [{ type: 'verse', lines: ['Tres'] }] },
  ],
};
const WITH_CHORD = [{ type: 'verse', lines: [{ lyrics: 'Uno', chords: [{ root: 'G', quality: '', char_position: 0 }] }] }];

let server;
const databases = [];

beforeAll(async () => {
  server = await createSupabaseTestDatabase([OWNER, GUEST]);
});
afterAll(() => server.close());
beforeEach(() => server.pg.exec('truncate public.songs, public.playlists cascade'));
afterEach(() => Promise.all(databases.splice(0).map((db) => db.delete())));

async function createDevice(userId, { bundled = true } = {}) {
  const db = createDatabase(`bundled-${crypto.randomUUID()}`);
  databases.push(db);
  const songs = createSongService({ db });
  const playlists = createPlaylistService({ db });
  const remote = createRemoteSongApi({ rpc: server.rpcAs(userId) });
  const engine = createSyncEngine({ db, songStore: songs, playlistStore: playlists, tagStore: createTagService({ db }), remote });
  if (bundled) await installBundledSongs({ db, songService: songs, loadHymnal: async () => hymnal });
  return { db, songs, playlists, preferences: createSongPreferencesService({ db }), engine, sync: () => engine.sync(userId) };
}

/** The owner's cloud already has the original of song A, with chords. */
async function uploadOriginal() {
  const device = await createDevice(OWNER, { bundled: false });
  const timestamp = '2025-12-01T00:00:00.000Z';
  await device.songs.writeSongAggregate({ id: ID_A, title: 'Himno A', version: 2, created_at: timestamp, updated_at: timestamp }, WITH_CHORD);
  await device.sync();
}

const byTitle = async (device, title) => (await device.songs.listSongs()).filter((song) => song.title === title);

it('the owner gets their own copy, with chords and without duplicates', async () => {
  await uploadOriginal();
  const device = await createDevice(OWNER);
  expect(await device.sync()).toMatchObject({ conflicts: 0, errors: [] });
  expect(await device.songs.listSongs()).toHaveLength(2);
  const song = await device.songs.getSong(ID_A);
  expect(song).toMatchObject({ sync_status: SYNC_STATUS.SYNCED });
  expect(song.sections[0].lines[0].chords).toHaveLength(1);
});

it('an owner edit made before signing in is a conflict, not an overwrite', async () => {
  await uploadOriginal();
  const device = await createDevice(OWNER);
  await device.songs.updateSongMetadata(ID_A, { artist: 'Otro' });
  expect(await device.sync()).toMatchObject({ conflicts: 1, errors: [] });
  expect(await device.engine.listConflicts()).toHaveLength(1);
});

it('another account can edit the same song and sees it once on every device', async () => {
  await uploadOriginal();
  const phone = await createDevice(GUEST);
  const laptop = await createDevice(GUEST);
  await phone.songs.updateSongMetadata(ID_A, { artist: 'Antes de entrar' });
  expect(await phone.sync()).toMatchObject({ pushed: 1, conflicts: 0, errors: [] });
  expect(await laptop.sync()).toMatchObject({ conflicts: 0, errors: [] });

  for (const device of [phone, laptop]) {
    expect(await device.songs.listSongs()).toHaveLength(2);
    expect(await byTitle(device, 'Himno A')).toMatchObject([{ artist: 'Antes de entrar', sync_status: SYNC_STATUS.SYNCED }]);
  }
  // Edits after signing in, on a song that was never uploaded.
  const [songB] = await byTitle(laptop, 'Himno B');
  await laptop.songs.saveSongContent(songB.id, WITH_CHORD);
  expect(await laptop.sync()).toMatchObject({ pushed: 1, errors: [] });
  expect(await phone.sync()).toMatchObject({ pulled: 1, conflicts: 0, errors: [] });
  expect((await phone.songs.getSong(songB.id)).sections[0].lines[0].chords).toHaveLength(1);

  const { rows } = await server.pg.query('select artist from public.songs where id = $1', [ID_A]);
  expect(rows).toEqual([{ artist: null }]);
});

it('uploads only the songs used in playlists or with practice settings', async () => {
  const phone = await createDevice(GUEST);
  const playlist = await phone.playlists.createPlaylist('Domingo', [ID_A]);
  await phone.playlists.addSongs(playlist.id, [ID_A]);
  await phone.preferences.updatePreferences(ID_A, { transpose_semitones: 2 });
  expect(await phone.sync()).toMatchObject({ pushed: 1, preferencesPushed: 1, playlistsPushed: 1, errors: [] });

  const laptop = await createDevice(GUEST);
  expect(await laptop.sync()).toMatchObject({ playlistsPulled: 1, errors: [] });
  expect((await laptop.playlists.getPlaylist(playlist.id)).entries).toMatchObject([{ status: 'available', song: { title: 'Himno A' } }]);
  const [songA] = await byTitle(laptop, 'Himno A');
  expect(await laptop.preferences.getPreferences(songA.id)).toMatchObject({ transpose_semitones: 2 });
  expect(await laptop.songs.listSongs()).toHaveLength(2);
});
