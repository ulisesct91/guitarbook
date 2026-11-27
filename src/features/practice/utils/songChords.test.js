import { describe, expect, it } from 'vitest';
import { createChordTransposer } from '../../music-engine/index.js';
import { collectSongChords } from './songChords.js';

const event = (id, char_position, root, quality = '', bass = null, position = 0) => ({
  id,
  char_position,
  root,
  quality,
  bass,
  position,
});

const sections = [
  {
    id: 's1',
    lines: [
      { id: 'l1', lyrics: 'a b c', chords: [event('2', 4, 'D', '7'), event('1', 0, 'G')] },
      { id: 'l2', lyrics: 'd e', chords: [event('3', 0, 'G'), event('4', 2, 'G', '', 'B')] },
    ],
  },
  { id: 's2', lines: [{ id: 'l3', lyrics: '', chords: [event('5', 0, 'A#', 'm'), event('6', 0, 'Bb', 'm', null, 1)] }] },
];

describe('collectSongChords', () => {
  it('lists distinct chords in order of appearance', () => {
    expect(collectSongChords(sections).map((item) => item.symbol)).toEqual(['G', 'D7', 'G/B', 'A#m', 'Bbm']);
  });

  it('lists the displayed (transposed) chords', () => {
    const transpose = createChordTransposer(2, { originalKey: 'G' });
    expect(collectSongChords(sections, transpose).map((item) => item.symbol)).toEqual(['A', 'E7', 'A/C#', 'Cm']);
  });

  it('returns plain chord objects without event fields', () => {
    expect(collectSongChords(sections)[2].chord).toEqual({ root: 'G', quality: '', bass: 'B' });
  });
});
