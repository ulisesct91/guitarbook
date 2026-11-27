import { describe, expect, it } from 'vitest';
import { ENTRY_STATUS } from '../services/playlistService.js';
import { formatSongCount, getPlaylistNeighbors, practiceInPlaylistPath, songInPlaylistPath } from './playlistNavigation.js';

const entry = (id, status = ENTRY_STATUS.AVAILABLE) => ({ songId: id, status, song: status === ENTRY_STATUS.MISSING ? null : { id } });

describe('getPlaylistNeighbors', () => {
  const entries = [entry('a'), entry('b', ENTRY_STATUS.IN_TRASH), entry('c'), entry('d', ENTRY_STATUS.MISSING), entry('e')];

  it('skips songs that cannot be played', () => {
    expect(getPlaylistNeighbors(entries, 'c')).toEqual({ position: 2, total: 3, previous: { id: 'a' }, next: { id: 'e' } });
  });

  it('has no previous at the start and no next at the end', () => {
    expect(getPlaylistNeighbors(entries, 'a')).toMatchObject({ position: 1, previous: null });
    expect(getPlaylistNeighbors(entries, 'e')).toMatchObject({ position: 3, next: null });
  });

  it('returns null for songs outside the list', () => {
    expect(getPlaylistNeighbors(entries, 'b')).toBeNull();
    expect(getPlaylistNeighbors(entries, 'z')).toBeNull();
  });
});

describe('helpers', () => {
  it('builds song links within a playlist', () => {
    expect(songInPlaylistPath('s1', 'p1')).toBe('/songs/s1?lista=p1');
    expect(practiceInPlaylistPath('s1', 'p1')).toBe('/songs/s1/practice?lista=p1');
    expect(practiceInPlaylistPath('s1', null)).toBe('/songs/s1/practice');
  });

  it('formats counts', () => {
    expect(formatSongCount(1)).toBe('1 canción');
    expect(formatSongCount(0)).toBe('0 canciones');
  });
});
