import { describe, expect, it } from 'vitest';
import { mergePlaylists } from './playlistSync.js';

const state = (songIds, extra = {}) => ({ name: 'Lista', deleted_at: null, updated_at: '2026-01-01T00:00:00Z', songIds, ...extra });

describe('mergePlaylists', () => {
  it('keeps songs added on both devices', () => {
    const merged = mergePlaylists({ base: state(['a']), local: state(['a', 'b']), remote: state(['a', 'c']) });
    expect(merged.songIds).toEqual(['a', 'c', 'b']);
  });

  it('applies removals made on either device', () => {
    const merged = mergePlaylists({ base: state(['a', 'b', 'c']), local: state(['a', 'c', 'd']), remote: state(['a', 'b']) });
    expect(merged.songIds).toEqual(['a', 'd']);
  });

  it('keeps a reorder made on one device when the other only renamed', () => {
    const merged = mergePlaylists({
      base: state(['a', 'b', 'c']),
      local: state(['c', 'a', 'b']),
      remote: state(['a', 'b', 'c'], { name: 'Domingo' }),
    });
    expect(merged).toMatchObject({ name: 'Domingo', songIds: ['c', 'a', 'b'] });
  });

  it('uses the most recent name when both renamed', () => {
    const merged = mergePlaylists({
      base: state([]),
      local: state([], { name: 'Local', updated_at: '2026-01-02T00:00:00Z' }),
      remote: state([], { name: 'Remota', updated_at: '2026-01-03T00:00:00Z' }),
    });
    expect(merged.name).toBe('Remota');
  });

  it('applies a deletion when the other device did not touch it, and keeps the playlist otherwise', () => {
    const deletedHere = mergePlaylists({
      base: state(['a']),
      local: state(['a'], { deleted_at: '2026-01-02T00:00:00Z' }),
      remote: state(['a', 'b']),
    });
    expect(deletedHere.deleted_at).toBe('2026-01-02T00:00:00Z');

    const noBase = mergePlaylists({
      base: null,
      local: state(['a'], { deleted_at: '2026-01-02T00:00:00Z' }),
      remote: state(['a', 'b']),
    });
    expect(noBase.deleted_at).toBeNull();
  });

  it('without a common base, never drops songs', () => {
    const merged = mergePlaylists({ base: null, local: state(['b', 'a']), remote: state(['a', 'c']) });
    expect(merged.songIds).toEqual(['a', 'c', 'b']);
  });
});
