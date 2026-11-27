import { describe, expect, it } from 'vitest';
import { buildLineSegments } from './lineSegments.js';

const chord = (id, char_position) => ({ id, root: 'G', quality: '', bass: null, char_position });

describe('buildLineSegments', () => {
  it('splits text at word boundaries without chords', () => {
    expect(buildLineSegments('hola mundo').map((s) => [s.text, s.wordIndex])).toEqual([
      ['hola', 0],
      [' ', null],
      ['mundo', 1],
    ]);
  });

  it('attaches chords to the segment starting at their position', () => {
    const segments = buildLineSegments('hola mundo', [chord('a', 0), chord('b', 7)]);
    expect(segments.map((s) => [s.text, s.chords.map((c) => c.id), s.wordIndex])).toEqual([
      ['hola', ['a'], 0],
      [' ', [], null],
      ['mu', [], 1],
      ['ndo', ['b'], 1],
    ]);
  });

  it('adds an empty slot for chords at the end of the line', () => {
    const segments = buildLineSegments('hola', [chord('end', 4)]);
    expect(segments.at(-1)).toEqual({ start: 4, end: 4, text: '', chords: [chord('end', 4)], wordIndex: null });
  });

  it('groups several chords on an empty line in order', () => {
    const segments = buildLineSegments('', [chord('a', 0), chord('b', 0)]);
    expect(segments).toHaveLength(1);
    expect(segments[0].chords.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('reconstructs the original lyrics', () => {
    const lyrics = '  te quiero,  amor ';
    const segments = buildLineSegments(lyrics, [chord('a', 5), chord('b', 14)]);
    expect(segments.map((s) => s.text).join('')).toBe(lyrics);
  });
});
