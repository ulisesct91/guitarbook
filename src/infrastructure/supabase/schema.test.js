import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createSupabaseTestDatabase } from './testing/pgliteSupabase.js';

// Runs the real migrations on PostgreSQL (PGlite); see testing/pgliteSupabase.js.
const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let server;
let pg;

beforeAll(async () => {
  server = await createSupabaseTestDatabase([ALICE, BOB]);
  pg = server.pg;
});

afterAll(() => server.close());

beforeEach(async () => {
  await pg.exec('reset role; truncate public.songs cascade;');
});

// Runs statements directly as the user (not serialized: tests await each step).
async function as(userId, run) {
  await pg.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return await run();
  } finally {
    await pg.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

async function rpc(name, args) {
  const placeholders = args.map((_, index) => `$${index + 1}`).join(', ');
  const result = await pg.query(`select public.${name}(${placeholders}) as result`, args);
  return result.rows[0].result;
}

function song(overrides = {}) {
  return {
    id: uuid(1),
    title: 'Wonderwall',
    artist: 'Oasis',
    original_key: 'F#m',
    category: null,
    is_favorite: false,
    version: 1,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

const SECTIONS = [
  {
    id: uuid(10),
    type: 'verse',
    name: null,
    lines: [
      {
        id: uuid(20),
        lyrics: 'Today is gonna be the day',
        chords: [
          { id: uuid(30), root: 'E', quality: 'm7', bass: null, char_position: 0, anchor_text: 'Today', anchor_start: 0, anchor_end: 5 },
          { id: uuid(31), root: 'G', quality: '', bass: 'B', char_position: 23, anchor_text: 'day', anchor_start: 23, anchor_end: 26 },
        ],
      },
      { id: uuid(21), lyrics: '', chords: [{ id: uuid(32), root: 'A', quality: '7sus4', bass: null, char_position: 0 }] },
    ],
  },
  { id: uuid(11), type: 'chorus', name: null, lines: [] },
];

const push = (record, sections, base) => rpc('push_song', [JSON.stringify(record), JSON.stringify(sections), base]);
const pull = (since = null, sinceId = null, limit = 100) => rpc('pull_songs', [since, sinceId, limit]);

describe('push_song and pull_songs', () => {
  it('uploads a whole song and returns it with its content in order', async () => {
    await as(ALICE, async () => {
      expect(await push(song(), SECTIONS, null)).toMatchObject({ status: 'ok', version: 1 });
      const [item] = await pull();
      expect(item.song).toMatchObject({ id: uuid(1), title: 'Wonderwall', version: 1 });
      expect(item.song).not.toHaveProperty('user_id');
      expect(item.sections).toEqual(SECTIONS.map((section) => ({
        ...section,
        lines: section.lines.map((line) => ({
          ...line,
          chords: line.chords.map((chord) => ({ anchor_text: null, anchor_start: null, anchor_end: null, ...chord })),
        })),
      })));
    });
  });

  it('replaces the content when the base version matches', async () => {
    await as(ALICE, async () => {
      await push(song(), SECTIONS, null);
      const shorter = [{ id: uuid(12), type: 'outro', name: null, lines: [{ id: uuid(22), lyrics: 'Fin', chords: [] }] }];
      expect(await push(song({ title: 'Edited', version: 3 }), shorter, 1)).toMatchObject({ status: 'ok', version: 3 });
      const [item] = await pull();
      expect(item.song).toMatchObject({ title: 'Edited', version: 3 });
      expect(item.sections).toEqual([{ ...shorter[0], lines: [{ ...shorter[0].lines[0], chords: [] }] }]);
      const leftover = await pg.query('select count(*)::int as n from public.chord_events');
      expect(leftover.rows[0].n).toBe(0);
    });
  });

  it('never overwrites a newer remote version', async () => {
    await as(ALICE, async () => {
      await push(song(), SECTIONS, null);
      await push(song({ title: 'From phone', version: 2 }), SECTIONS, 1);
      // The laptop still thinks the remote is at version 1.
      expect(await push(song({ title: 'From laptop', version: 2 }), [], 1)).toEqual({ status: 'conflict', version: 2 });
      expect(await push(song({ title: 'New again' }), [], null)).toEqual({ status: 'conflict', version: 2 });
      const [item] = await pull();
      expect(item.song.title).toBe('From phone');
      expect(item.sections).toHaveLength(2);
    });
  });

  it('returns specific songs by id', async () => {
    await as(ALICE, async () => {
      await push(song(), SECTIONS, null);
      await push(song({ id: uuid(2), title: 'Other' }), [], null);
      const items = await rpc('get_songs', [[uuid(2), uuid(99)]]);
      expect(items.map((item) => item.song.title)).toEqual(['Other']);
    });
  });

  it('rolls back the whole push when the content is invalid', async () => {
    await as(ALICE, async () => {
      await push(song(), SECTIONS, null);
      const invalid = [{ id: uuid(13), type: 'not-a-section', name: null, lines: [] }];
      await expect(push(song({ title: 'Broken', version: 2 }), invalid, 1)).rejects.toThrow();
      const [item] = await pull();
      expect(item.song).toMatchObject({ title: 'Wonderwall', version: 1 });
      expect(item.sections).toHaveLength(2);
    });
  });

  it('pages through changes with a cursor, even with equal timestamps', async () => {
    await as(ALICE, async () => {
      // One transaction: every row gets the same server_updated_at.
      await pg.exec('begin');
      for (let n = 1; n <= 5; n += 1) await push(song({ id: uuid(n), title: `Song ${n}` }), [], null);
      await pg.exec('commit');

      const seen = [];
      let cursor = { at: null, id: null };
      for (;;) {
        const page = await pull(cursor.at, cursor.id, 2);
        if (page.length === 0) break;
        seen.push(...page.map((item) => item.song.title));
        const last = page.at(-1).song;
        cursor = { at: last.server_updated_at, id: last.id };
      }
      expect(seen.sort()).toEqual(['Song 1', 'Song 2', 'Song 3', 'Song 4', 'Song 5']);
    });
  });
});

describe('purge_song', () => {
  it('removes the content and keeps a tombstone that blocks re-uploads', async () => {
    await as(ALICE, async () => {
      await push(song(), SECTIONS, null);
      expect(await rpc('purge_song', [uuid(1), 1])).toEqual({ status: 'ok' });
      const [item] = await pull();
      expect(item.song).toMatchObject({ title: '', version: 2 });
      expect(item.song.purged_at).not.toBeNull();
      expect(item.sections).toEqual([]);
      expect(await push(song({ version: 5 }), SECTIONS, 2)).toEqual({ status: 'purged' });
    });
  });

  it('refuses when the song changed elsewhere', async () => {
    await as(ALICE, async () => {
      await push(song(), SECTIONS, null);
      await push(song({ version: 2 }), SECTIONS, 1);
      expect(await rpc('purge_song', [uuid(1), 1])).toEqual({ status: 'conflict', version: 2 });
    });
  });
});

describe('push_preferences', () => {
  it('keeps the most recent preferences', async () => {
    await as(ALICE, async () => {
      await push(song(), [], null);
      const prefs = (updatedAt, transpose) =>
        JSON.stringify({ song_id: uuid(1), transpose_semitones: transpose, notation: 'auto', font_size: 100, scroll_speed: 3, updated_at: updatedAt });
      expect(await rpc('push_preferences', [prefs('2026-01-02T00:00:00Z', 2)])).toEqual({ status: 'ok' });
      expect(await rpc('push_preferences', [prefs('2026-01-01T00:00:00Z', 5)])).toEqual({ status: 'stale' });
      const rows = await pg.query('select transpose_semitones from public.song_preferences');
      expect(rows.rows).toEqual([{ transpose_semitones: 2 }]);
    });
  });
});

describe('row level security', () => {
  it('hides other users songs and rejects writes to them', async () => {
    await as(ALICE, () => push(song(), SECTIONS, null));
    await as(BOB, async () => {
      expect(await pull()).toEqual([]);
      const lines = await pg.query('select count(*)::int as n from public.song_lines');
      expect(lines.rows[0].n).toBe(0);
      // Same id: Bob cannot see Alice's row, and cannot take it over.
      await expect(push(song({ title: 'Hijacked', version: 2 }), [], null)).rejects.toThrow();
      expect(await rpc('purge_song', [uuid(1), 1])).toEqual({ status: 'ok' });
    });
    await as(ALICE, async () => {
      const [item] = await pull();
      expect(item.song).toMatchObject({ title: 'Wonderwall', purged_at: null });
    });
  });

  it('gives anonymous visitors no access at all', async () => {
    await as(ALICE, () => push(song(), SECTIONS, null));
    await pg.exec('set role anon');
    try {
      await expect(pg.query('select * from public.songs')).rejects.toThrow(/permission denied/);
      await expect(pg.query(`select public.pull_songs(null, null, 10)`)).rejects.toThrow(/permission denied/);
    } finally {
      await pg.exec('reset role');
    }
  });
});
