import { describe, expect, it } from 'vitest';
import { buildLineSegments, groupIntoUnbreakableRuns, groupSegmentsForDisplay } from './lineSegments.js';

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

describe('groupSegmentsForDisplay', () => {
  const labelOf = (segment) => segment.chords.map((c) => c.root + c.quality).join(' ');
  const quality = (id, char_position, root, q = '') => ({ id, root, quality: q, bass: null, char_position });

  it('lets a wide chord cover the following words', () => {
    const lyrics = 'By now you should';
    const segments = buildLineSegments(lyrics, [quality('a', 0, 'E', 'm7')]);
    const groups = groupSegmentsForDisplay(segments, labelOf);
    expect(groups[0]).toEqual({ start: 0, label: 'Em7', chords: [segments[0].chords[0]], text: 'By now' });
    expect(groups.map((g) => g.text).join('')).toBe(lyrics);
  });

  it('keeps short chords on their own segment', () => {
    const groups = groupSegmentsForDisplay(buildLineSegments('hola mundo', [quality('a', 0, 'G')]), labelOf);
    expect(groups.map((g) => [g.label, g.text])).toEqual([
      ['G', 'hola'],
      ['', ' '],
      ['', 'mundo'],
    ]);
  });

  it('stops at the next chord', () => {
    const groups = groupSegmentsForDisplay(
      buildLineSegments('a b c', [quality('x', 0, 'A', 'maj7'), quality('y', 2, 'D')]),
      labelOf,
    );
    expect(groups.map((g) => [g.label, g.text])).toEqual([
      ['Amaj7', 'a '],
      ['D', 'b c'],
    ]);
  });
});

describe('groupIntoUnbreakableRuns', () => {
  const labelOf = (segment) => segment.chords.map((c) => c.root).join(' ');
  const at = (id, char_position, root) => ({ id, root, quality: '', bass: null, char_position });

  it('keeps the letters of a word split by a chord together', () => {
    const lyrics = 'Dios está aquí';
    const groups = groupSegmentsForDisplay(buildLineSegments(lyrics, [at('a', 12, 'G')]), labelOf);
    const runs = groupIntoUnbreakableRuns(groups);
    const texts = runs.map((run) => run.map((g) => g.text).join(''));
    expect(texts).toContain('aquí');
    expect(texts.join('')).toBe(lyrics);
  });

  it('allows wrapping between separate words', () => {
    const groups = groupSegmentsForDisplay(buildLineSegments('hola mundo', []), labelOf);
    expect(groupIntoUnbreakableRuns(groups)).toHaveLength(3);
  });
});
