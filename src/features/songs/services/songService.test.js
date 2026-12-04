import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { createSongService, SongNotFoundError, VersionConflictError } from './songService.js';
import { SongValidationError } from './songModel.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function createClock(start = Date.UTC(2026, 0, 1)) {
  let time = start;
  return () => new Date((time += 1000)).toISOString();
}

function sampleSections() {
  return [
    {
      type: 'verse',
      lines: [
        {
          lyrics: 'Hello darkness my old friend',
          chords: [
            { root: 'A', quality: 'm', bass: null, char_position: 0, anchor_text: 'Hello', anchor_start: 0, anchor_end: 5 },
            { root: 'G', quality: '', bass: 'B', char_position: 6, anchor_text: 'darkness', anchor_start: 6, anchor_end: 14 },
          ],
        },
        { lyrics: "I've come to talk with you again", chords: [] },
      ],
    },
    {
      type: 'instrumental',
      lines: [{ lyrics: '', chords: [{ root: 'C', quality: 'maj7', char_position: 0 }] }],
    },
  ];
}

let db;
let service;

beforeEach(() => {
  db = createDatabase(`test-${crypto.randomUUID()}`);
  service = createSongService({ db, now: createClock() });
});

afterEach(() => db.delete());

describe('createSong', () => {
  it('stores metadata with version, timestamps and pending sync status', async () => {
    const song = await service.createSong({ title: '  The Sound of Silence ', artist: 'Simon & Garfunkel', original_key: 'A minor', category: 'Folk' });

    expect(song).toMatchObject({
      title: 'The Sound of Silence',
      artist: 'Simon & Garfunkel',
      original_key: 'Am',
      category: 'Folk',
      is_favorite: false,
      version: 1,
      deleted_at: null,
      user_id: null,
      sync_status: SYNC_STATUS.PENDING,
      sections: [],
    });
    expect(song.id).toMatch(UUID_PATTERN);
    expect(song.created_at).toBe(song.updated_at);
  });

  it('persists sections, lines and chord events in order with UUIDs', async () => {
    const created = await service.createSong({ title: 'Silence', sections: sampleSections() });
    const loaded = await service.getSong(created.id);

    expect(loaded).toEqual(created);
    expect(loaded.sections.map((section) => section.type)).toEqual(['verse', 'instrumental']);
    expect(loaded.sections[0].lines.map((line) => line.lyrics)).toEqual([
      'Hello darkness my old friend',
      "I've come to talk with you again",
    ]);

    const [am, gOverB] = loaded.sections[0].lines[0].chords;
    expect(am).toMatchObject({ root: 'A', quality: 'm', bass: null, anchor_text: 'Hello', position: 0 });
    expect(gOverB).toMatchObject({ root: 'G', quality: '', bass: 'B', char_position: 6, position: 1 });

    const lineStartChord = loaded.sections[1].lines[0].chords[0];
    expect(lineStartChord).toMatchObject({ anchor_text: null, anchor_start: null, anchor_end: null });

    const ids = [
      ...loaded.sections.map((s) => s.id),
      ...loaded.sections.flatMap((s) => s.lines.map((l) => l.id)),
      ...loaded.sections.flatMap((s) => s.lines.flatMap((l) => l.chords.map((c) => c.id))),
    ];
    ids.forEach((id) => expect(id).toMatch(UUID_PATTERN));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('stores lyrics and chords separately, without padding spaces', async () => {
    const song = await service.createSong({ title: 'Silence', sections: sampleSections() });
    const lines = await db.song_lines.where('song_id').equals(song.id).toArray();
    const chords = await db.chord_events.where('song_id').equals(song.id).toArray();

    expect(lines.find((line) => line.position === 0 && line.lyrics.startsWith('Hello')).lyrics).toBe(
      'Hello darkness my old friend',
    );
    expect(chords).toHaveLength(3);
  });

  it.each([
    [{ title: '' }, 'title'],
    [{ title: 'X', original_key: 'H' }, 'original_key'],
    [{ title: 'X', is_favorite: 'yes' }, 'is_favorite'],
    [{ title: 'X', rating: 5 }, 'rating'],
    [{ title: 'X', sections: [{ type: 'solo', lines: [] }] }, 'sections[0].type'],
    [{ title: 'X', sections: [{ type: 'custom', lines: [] }] }, 'sections[0].name'],
    [{ title: 'X', sections: [{ type: 'verse', lines: [{ lyrics: 'a\nb' }] }] }, 'sections[0].lines[0].lyrics'],
  ])('rejects invalid input %j', async (input, path) => {
    const error = await service.createSong(input).catch((caught) => caught);
    expect(error).toBeInstanceOf(SongValidationError);
    expect(error.issues.map((issue) => issue.path)).toContain(path);
    expect(await db.songs.count()).toBe(0);
  });

  it.each([
    [{ root: 'H', quality: '', char_position: 0 }, 'invalid chord'],
    [{ root: 'G', quality: 'foo', char_position: 0 }, 'invalid quality'],
    [{ root: 'G', quality: '', char_position: 99 }, 'position outside the line'],
    [{ root: 'G', quality: '', char_position: 0, anchor_text: 'Hola', anchor_start: 0, anchor_end: 5 }, 'mismatched anchor'],
    [{ root: 'G', quality: '', char_position: 0, anchor_text: 'Hello' }, 'incomplete anchor'],
    [{ root: 'G', quality: '', char_position: 7, anchor_text: 'Hello', anchor_start: 0, anchor_end: 5 }, 'position outside anchor'],
  ])('rejects chord event %j (%s)', async (chord) => {
    const sections = [{ type: 'verse', lines: [{ lyrics: 'Hello darkness', chords: [chord] }] }];
    await expect(service.createSong({ title: 'X', sections })).rejects.toBeInstanceOf(SongValidationError);
    expect(await db.songs.count()).toBe(0);
  });

  it('rejects duplicated ids', async () => {
    const sections = [
      { id: 'same', type: 'verse', lines: [] },
      { id: 'same', type: 'chorus', lines: [] },
    ];
    await expect(service.createSong({ title: 'X', sections })).rejects.toBeInstanceOf(SongValidationError);
  });
});

describe('reading songs', () => {
  it('returns null for unknown songs', async () => {
    expect(await service.getSong('missing')).toBeNull();
  });

  it('lists songs by title, excluding deleted ones', async () => {
    await service.createSong({ title: 'zombie' });
    const deleted = await service.createSong({ title: 'Hurt' });
    await service.createSong({ title: 'Ángel' });
    await service.createSong({ title: 'Blackbird' });
    await service.deleteSong(deleted.id);

    expect((await service.listSongs()).map((song) => song.title)).toEqual(['Ángel', 'Blackbird', 'zombie']);
    expect(await service.listSongs({ includeDeleted: true })).toHaveLength(4);
  });

  it('lists the lyrics of every song in order, for searching', async () => {
    const song = await service.createSong({
      title: 'Con letra',
      sections: [
        { type: 'chorus', lines: [{ lyrics: 'Segunda parte' }] },
        { type: 'verse', lines: [{ lyrics: 'Primera línea' }, { lyrics: '' }, { lyrics: 'otra línea' }] },
      ],
    });
    const empty = await service.createSong({ title: 'Sin letra' });

    const lyrics = await service.listSongLyrics();
    expect(lyrics.get(song.id)).toEqual(['Segunda parte', 'Primera línea', 'otra línea']);
    expect(lyrics.has(empty.id)).toBe(false);
  });
});

describe('updating songs', () => {
  it('updates metadata, bumps version and keeps content', async () => {
    const created = await service.createSong({ title: 'Silence', sections: sampleSections() });
    await db.songs.update(created.id, { sync_status: SYNC_STATUS.SYNCED });

    const updated = await service.updateSongMetadata(created.id, { original_key: 'Bm', artist: '' });

    expect(updated).toMatchObject({ title: 'Silence', original_key: 'Bm', artist: null, version: 2 });
    expect(updated.sync_status).toBe(SYNC_STATUS.PENDING);
    expect(updated.updated_at > created.updated_at).toBe(true);
    expect(updated.created_at).toBe(created.created_at);
    expect(updated.sections).toEqual(created.sections);
  });

  it('toggles favorites', async () => {
    const song = await service.createSong({ title: 'Silence' });
    expect((await service.setFavorite(song.id, true)).is_favorite).toBe(true);
    expect((await service.setFavorite(song.id, false)).is_favorite).toBe(false);
  });

  it('replaces content atomically, keeping provided ids', async () => {
    const created = await service.createSong({ title: 'Silence', sections: sampleSections() });
    const [verse] = created.sections;
    const keptChord = verse.lines[0].chords[1];

    const updated = await service.saveSongContent(created.id, [
      { id: verse.id, type: 'chorus', name: 'Coro final', lines: [{ id: verse.lines[0].id, lyrics: verse.lines[0].lyrics, chords: [keptChord] }] },
    ]);

    expect(updated.version).toBe(2);
    expect(updated.sections).toHaveLength(1);
    expect(updated.sections[0]).toMatchObject({ id: verse.id, type: 'chorus', name: 'Coro final' });
    expect(updated.sections[0].lines[0].chords).toEqual([{ ...keptChord, position: 0 }]);
    expect(await db.song_lines.where('song_id').equals(created.id).count()).toBe(1);
    expect(await db.chord_events.where('song_id').equals(created.id).count()).toBe(1);
  });

  it('leaves content untouched when new content is invalid', async () => {
    const created = await service.createSong({ title: 'Silence', sections: sampleSections() });
    await expect(service.saveSongContent(created.id, [{ type: 'nope', lines: [] }])).rejects.toBeInstanceOf(
      SongValidationError,
    );
    expect(await service.getSong(created.id)).toEqual(created);
  });

  it('rolls back the whole save when a write fails mid-transaction', async () => {
    const other = await service.createSong({ title: 'Other', sections: sampleSections() });
    const created = await service.createSong({ title: 'Silence', sections: sampleSections() });
    const clashingId = other.sections[0].lines[0].chords[0].id;

    const lines = [{ lyrics: 'G', chords: [{ id: clashingId, root: 'G', quality: '', char_position: 0 }] }];
    await expect(service.saveSongContent(created.id, [{ type: 'verse', lines }])).rejects.toThrow();

    expect(await service.getSong(created.id)).toEqual(created);
    expect(await service.getSong(other.id)).toEqual(other);
  });

  it('rejects writes with a stale expected version', async () => {
    const song = await service.createSong({ title: 'Silence', sections: sampleSections() });
    await service.updateSongMetadata(song.id, { title: 'Edited elsewhere' }, { expectedVersion: 1 });

    const error = await service
      .saveSongContent(song.id, [], { expectedVersion: 1 })
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(VersionConflictError);
    expect(error).toMatchObject({ expectedVersion: 1, actualVersion: 2 });
    expect((await service.getSong(song.id)).sections).toEqual(song.sections);
  });

  it('rejects updates to unknown or deleted songs', async () => {
    await expect(service.updateSongMetadata('missing', { title: 'X' })).rejects.toBeInstanceOf(SongNotFoundError);
    const song = await service.createSong({ title: 'Silence' });
    await service.deleteSong(song.id);
    await expect(service.saveSongContent(song.id, [])).rejects.toBeInstanceOf(SongNotFoundError);
  });
});

describe('soft deletion', () => {
  it('hides deleted songs but keeps all their data', async () => {
    const song = await service.createSong({ title: 'Silence', sections: sampleSections() });
    await service.deleteSong(song.id);

    expect(await service.getSong(song.id)).toBeNull();
    const stored = await service.getSong(song.id, { includeDeleted: true });
    expect(stored.deleted_at).not.toBeNull();
    expect(stored.version).toBe(2);
    expect(stored.sync_status).toBe(SYNC_STATUS.PENDING);
    expect(stored.sections).toEqual(song.sections);
  });

  it('restores deleted songs', async () => {
    const song = await service.createSong({ title: 'Silence', sections: sampleSections() });
    await service.deleteSong(song.id);
    const restored = await service.restoreSong(song.id);

    expect(restored).toMatchObject({ deleted_at: null, version: 3 });
    expect(restored.sections).toEqual(song.sections);
  });
});

describe('writeSongAggregate', () => {
  it('stores a complete song keeping its identity, version and timestamps', async () => {
    const record = {
      id: 'song-1',
      title: 'Imported',
      artist: null,
      original_key: 'G',
      category: null,
      is_favorite: true,
      version: 7,
      created_at: '2025-01-01T00:00:00.000Z',
      updated_at: '2025-02-01T00:00:00.000Z',
      deleted_at: null,
    };
    await service.writeSongAggregate(record, sampleSections());
    const stored = await service.getSong('song-1');
    expect(stored).toMatchObject({ ...record, sync_status: SYNC_STATUS.PENDING });
    expect(stored.sections[0].lines[0].chords.map((chord) => chord.root)).toEqual(['A', 'G']);
  });

  it('rejects invalid songs without writing anything', async () => {
    const record = { id: 'bad', title: '', version: 1, created_at: 'x', updated_at: 'x' };
    await expect(service.writeSongAggregate(record, [])).rejects.toThrow(SongValidationError);
    expect(await db.songs.get('bad')).toBeUndefined();
  });
});

describe('permanent deletion', () => {
  it('only deletes songs that are in the trash', async () => {
    const song = await service.createSong({ title: 'Active' });
    await expect(service.purgeSong(song.id)).rejects.toThrow(/trash/);
    expect(await service.getSong(song.id)).not.toBeNull();
  });

  it('removes a never-synced song and all its content at once', async () => {
    const song = await service.createSong({ title: 'Local', sections: sampleSections() });
    await service.deleteSong(song.id);
    await service.purgeSong(song.id);
    expect(await db.songs.get(song.id)).toBeUndefined();
    expect(await db.song_lines.where('song_id').equals(song.id).count()).toBe(0);
    expect(await db.chord_events.where('song_id').equals(song.id).count()).toBe(0);
  });

  it('keeps a hidden tombstone for synced songs until the cloud confirms', async () => {
    const song = await service.createSong({ title: 'Synced', sections: sampleSections() });
    await db.songs.update(song.id, { synced_version: 1, sync_status: SYNC_STATUS.SYNCED });
    await service.deleteSong(song.id);
    await service.purgeSong(song.id);
    expect(await db.songs.get(song.id)).toMatchObject({ sync_status: SYNC_STATUS.PENDING, purged_at: expect.any(String) });
    expect(await db.song_lines.where('song_id').equals(song.id).count()).toBe(0);
    expect(await service.getSong(song.id, { includeDeleted: true })).toBeNull();
    expect(await service.listSongs({ includeDeleted: true })).toEqual([]);
    await expect(service.restoreSong(song.id)).rejects.toThrow(SongNotFoundError);
  });
});

describe('copySongAggregate', () => {
  it('stores a copy with new ids for the song and all its content', async () => {
    const song = await service.createSong({ title: 'Original', sections: sampleSections() });
    const copyId = await service.copySongAggregate(song, song.sections, { title: 'Copy' });
    const copy = await service.getSong(copyId);
    expect(copy).toMatchObject({ title: 'Copy', version: 1, synced_version: null, sync_status: SYNC_STATUS.PENDING });
    const ids = (s) => s.sections.flatMap((section) => [section.id, ...section.lines.flatMap((line) => [line.id, ...line.chords.map((c) => c.id)])]);
    expect(ids(copy).some((id) => ids(song).includes(id))).toBe(false);
    expect(copy.sections[0].lines[0].chords.map((chord) => chord.root)).toEqual(['A', 'G']);
  });
});

describe('observing songs', () => {
  function collect(observable) {
    const values = [];
    const waiters = [];
    const subscription = observable.subscribe({
      next: (value) => {
        values.push(value);
        waiters.splice(0).forEach((resolve) => resolve());
      },
      error: (error) => {
        throw error;
      },
    });
    const waitFor = async (predicate) => {
      while (!predicate(values.at(-1))) await new Promise((resolve) => waiters.push(resolve));
      return values.at(-1);
    };
    return { waitFor, unsubscribe: () => subscription.unsubscribe() };
  }

  it('emits the song list again after changes', async () => {
    const list = collect(service.observeSongList());
    await list.waitFor((songs) => Array.isArray(songs) && songs.length === 0);

    const song = await service.createSong({ title: 'Silence' });
    await list.waitFor((songs) => songs?.length === 1);

    await service.setFavorite(song.id, true);
    const [updated] = await list.waitFor((songs) => songs?.[0]?.is_favorite === true);
    expect(updated.version).toBe(2);
    list.unsubscribe();
  });

  it('emits a single song with content, and null once deleted', async () => {
    const created = await service.createSong({ title: 'Silence', sections: sampleSections() });
    const song = collect(service.observeSong(created.id));
    expect(await song.waitFor((value) => value?.id === created.id)).toEqual(created);

    await service.deleteSong(created.id);
    expect(await song.waitFor((value) => value === null)).toBeNull();
    song.unsubscribe();
  });
});

describe('persistence', () => {
  it('keeps songs after the database is closed and reopened', async () => {
    const name = `persist-${crypto.randomUUID()}`;
    const first = createDatabase(name);
    const created = await createSongService({ db: first }).createSong({ title: 'Silence', sections: sampleSections() });
    first.close();

    const reopened = createDatabase(name);
    expect(await createSongService({ db: reopened }).getSong(created.id)).toEqual(created);
    await reopened.delete();
  });

  it('stores the hymnal and hymn number, accepting the number as form text', async () => {
    const song = await service.createSong({ title: 'Himno', hymnal: '  Himnos juveniles ', hymn_number: '45' });
    expect(song).toMatchObject({ hymnal: 'Himnos juveniles', hymn_number: 45 });
    const cleared = await service.updateSongMetadata(song.id, { hymnal: '', hymn_number: '' });
    expect(cleared).toMatchObject({ hymnal: null, hymn_number: null });
    for (const bad of ['4.5', 'abc', '0', 123456, -3]) {
      await expect(service.updateSongMetadata(song.id, { hymn_number: bad })).rejects.toThrow(/hymn_number/);
    }
    await expect(service.updateSongMetadata(song.id, { hymnal: 'x'.repeat(61) })).rejects.toThrow(/hymnal/);
  });

  it('puts tags on a song and takes them off, as a sorted set', async () => {
    const song = await service.createSong({ title: 'Himno' });
    expect(song.tag_ids).toEqual([]);
    await service.setSongTag(song.id, 'b', true);
    await service.setSongTag(song.id, 'a', true);
    await service.setSongTag(song.id, 'a', true);
    expect((await service.getSong(song.id)).tag_ids).toEqual(['a', 'b']);
    const untagged = await service.setSongTag(song.id, 'b', false);
    expect(untagged).toMatchObject({ tag_ids: ['a'], version: 4, sync_status: SYNC_STATUS.PENDING });
    await expect(service.setSongTags(song.id, ['x', 7])).rejects.toThrow(/tag_ids/);
  });
});
