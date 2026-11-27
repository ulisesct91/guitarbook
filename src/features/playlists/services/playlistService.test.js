import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createSongService } from '../../songs/services/songService.js';
import {
  createPlaylistService,
  ENTRY_STATUS,
  InvalidPlaylistNameError,
  normalizePlaylistName,
  PlaylistNotFoundError,
} from './playlistService.js';

function createClock(start = Date.UTC(2026, 0, 1)) {
  let time = start;
  return () => new Date((time += 1000)).toISOString();
}

let db;
let playlists;
let songs;
let a;
let b;
let c;

beforeEach(async () => {
  db = createDatabase(`test-${crypto.randomUUID()}`);
  const now = createClock();
  playlists = createPlaylistService({ db, now });
  songs = createSongService({ db, now });
  a = await songs.createSong({ title: 'A' });
  b = await songs.createSong({ title: 'B' });
  c = await songs.createSong({ title: 'C' });
});

afterEach(() => db.delete());

const ids = (playlist) => playlist.entries.map((entry) => entry.songId);

describe('names', () => {
  it('trims and collapses spaces', () => {
    expect(normalizePlaylistName('  Canciones   del domingo ')).toBe('Canciones del domingo');
  });

  it('rejects empty names', async () => {
    expect(() => normalizePlaylistName('   ')).toThrow(InvalidPlaylistNameError);
    await expect(playlists.createPlaylist('')).rejects.toThrow(InvalidPlaylistNameError);
  });
});

describe('creating and editing', () => {
  it('creates a pending playlist at version 1', async () => {
    const created = await playlists.createPlaylist('Para practicar', [a.id, b.id]);
    expect(created).toMatchObject({ name: 'Para practicar', version: 1, synced_version: null, sync_status: SYNC_STATUS.PENDING });
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([a.id, b.id]);
  });

  it('renames, bumping the version only when the name changes', async () => {
    const created = await playlists.createPlaylist('Fáciles');
    await playlists.renamePlaylist(created.id, 'Fáciles');
    expect((await playlists.getPlaylist(created.id)).version).toBe(1);
    await playlists.renamePlaylist(created.id, 'Muy fáciles');
    expect(await playlists.getPlaylist(created.id)).toMatchObject({ name: 'Muy fáciles', version: 2 });
  });

  it('adds songs at the end without duplicates', async () => {
    const created = await playlists.createPlaylist('Lista', [a.id]);
    await playlists.addSongs(created.id, [b.id, a.id, c.id]);
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([a.id, b.id, c.id]);
  });

  it('removes a song from the list without touching the song', async () => {
    const created = await playlists.createPlaylist('Lista', [a.id, b.id]);
    await playlists.removeSong(created.id, a.id);
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([b.id]);
    expect(await songs.getSong(a.id)).not.toBeNull();
  });

  it('moves songs to a new position', async () => {
    const created = await playlists.createPlaylist('Lista', [a.id, b.id, c.id]);
    await playlists.moveSong(created.id, c.id, 0);
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([c.id, a.id, b.id]);
    await playlists.moveSong(created.id, c.id, 99);
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([a.id, b.id, c.id]);
  });

  it('fails clearly for unknown playlists', async () => {
    await expect(playlists.renamePlaylist('nope', 'X')).rejects.toThrow(PlaylistNotFoundError);
  });
});

describe('deleting', () => {
  it('moves playlists to the trash and restores them with their songs', async () => {
    const created = await playlists.createPlaylist('Temporal', [a.id]);
    await playlists.deletePlaylist(created.id);
    expect(await playlists.getPlaylist(created.id)).toBeNull();
    expect(await playlists.listPlaylists()).toEqual([]);
    expect(await playlists.listPlaylists({ includeDeleted: true })).toHaveLength(1);

    await playlists.restorePlaylist(created.id);
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([a.id]);
  });
});

describe('entries', () => {
  it('shows songs in the trash and hides permanently deleted ones', async () => {
    const created = await playlists.createPlaylist('Lista', [a.id, b.id, 'not-downloaded']);
    await songs.deleteSong(a.id);
    const entries = (await playlists.getPlaylist(created.id)).entries;
    expect(entries.map((entry) => entry.status)).toEqual([ENTRY_STATUS.IN_TRASH, ENTRY_STATUS.AVAILABLE, ENTRY_STATUS.MISSING]);
    expect((await playlists.listPlaylists())[0].songCount).toBe(1);

    await songs.purgeSong(a.id);
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([b.id, 'not-downloaded']);
  });

  it('lists playlists by name and finds the ones containing a song', async () => {
    const sunday = await playlists.createPlaylist('Domingo', [a.id]);
    const easy = await playlists.createPlaylist('Fáciles', [a.id, b.id]);
    await playlists.createPlaylist('Bossa', [c.id]);
    expect((await playlists.listPlaylists()).map((playlist) => playlist.name)).toEqual(['Bossa', 'Domingo', 'Fáciles']);
    expect((await playlists.getPlaylistIdsForSong(a.id)).sort()).toEqual([sunday.id, easy.id].sort());
  });

  it('points playlists to a song kept under a new id', async () => {
    const created = await playlists.createPlaylist('Lista', [a.id, b.id]);
    await playlists.replaceSongReference(a.id, c.id);
    expect(await playlists.getPlaylist(created.id)).toMatchObject({ version: 2 });
    expect(ids(await playlists.getPlaylist(created.id))).toEqual([c.id, b.id]);
  });
});
