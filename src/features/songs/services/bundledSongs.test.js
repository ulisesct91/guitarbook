import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { HYMNAL_FORMAT, installBundledSongs } from './bundledSongs.js';
import { createSongService } from './songService.js';

const shipped = JSON.parse(readFileSync('public/himnario.json', 'utf8'));
const ID_A = 'aaaaaaaa-1111-5111-8111-111111111111';
const ID_B = 'bbbbbbbb-2222-5222-8222-222222222222';
const hymnal = {
  format: HYMNAL_FORMAT,
  generated_at: '2026-12-30T00:00:00.000Z',
  songs: [
    { id: ID_A, title: 'Himno A', hymn_number: 7, sections: [{ type: 'verse', lines: ['Uno', 'Dos'] }] },
    { id: ID_B, title: 'Himno B', sections: [{ type: 'chorus', lines: ['Tres'] }] },
  ],
};

let db;
let songService;
const install = (loadHymnal = async () => hymnal) => installBundledSongs({ db, songService, loadHymnal });

beforeEach(() => {
  db = createDatabase(`test-${crypto.randomUUID()}`);
  songService = createSongService({ db });
});
afterEach(() => db.delete());

describe('installBundledSongs', () => {
  it('adds the songs without anything to upload', async () => {
    expect(await install()).toBe(2);
    const song = await songService.getSong(ID_A);
    expect(song).toMatchObject({ title: 'Himno A', hymn_number: 7, tag_ids: [], sync_status: SYNC_STATUS.BUNDLED });
    expect(song.sections[0].lines.map((line) => line.lyrics)).toEqual(['Uno', 'Dos']);
  });

  it('never touches stored songs, nor brings back deleted ones', async () => {
    await songService.writeSongAggregate(
      { id: ID_A, title: 'Mi versión', version: 3, created_at: hymnal.generated_at, updated_at: hymnal.generated_at },
      [],
    );
    expect(await install()).toBe(1);
    expect(await songService.getSong(ID_A)).toMatchObject({ title: 'Mi versión', version: 3 });

    await songService.deleteSong(ID_B);
    await songService.purgeSong(ID_B);
    expect(await install()).toBe(0);
    expect(await songService.getSong(ID_B, { includeDeleted: true })).toBeNull();
  });

  it('tries again on the next start when the download fails', async () => {
    await expect(install(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
    expect(await install()).toBe(2);
  });

  it('installs the shipped hymnal, with no chords or tags', async () => {
    expect(await install(async () => shipped)).toBe(shipped.songs.length);
    expect(await db.chord_events.count()).toBe(0);
    expect(await db.tags.count()).toBe(0);
    expect((await songService.listSongs()).every((song) => song.tag_ids.length === 0 && !song.is_favorite)).toBe(true);
  });
});
