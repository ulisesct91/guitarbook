import { beforeEach, describe, expect, it } from 'vitest';
import { joinRecentSongs, recordSongOpened, useRecentSongsStore } from './recentSongsStore.js';

beforeEach(() => useRecentSongsStore.setState({ recent: [] }));

describe('recent songs', () => {
  it('keeps the most recently opened first, without duplicates', () => {
    recordSongOpened('a', '2026-01-01T00:00:00Z');
    recordSongOpened('b', '2026-01-02T00:00:00Z');
    recordSongOpened('a', '2026-01-03T00:00:00Z');
    expect(useRecentSongsStore.getState().recent.map((entry) => entry.songId)).toEqual(['a', 'b']);
  });

  it('remembers at most twelve songs', () => {
    for (let n = 0; n < 20; n += 1) recordSongOpened(`s${n}`);
    expect(useRecentSongsStore.getState().recent).toHaveLength(12);
    expect(useRecentSongsStore.getState().recent[0].songId).toBe('s19');
  });

  it('skips songs that no longer exist', () => {
    const recent = [{ songId: 'gone' }, { songId: 'b' }, { songId: 'a' }];
    expect(joinRecentSongs(recent, [{ id: 'a' }, { id: 'b' }])).toEqual([{ id: 'b' }, { id: 'a' }]);
  });
});
