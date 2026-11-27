import { describe, expect, it } from 'vitest';
import { createChordTransposer, transposeChord, transposeChordSymbol, transposeChords } from './chordTransposer.js';
import { transposeNote } from './noteTransposer.js';
import { parseChord } from './chordParser.js';
import { NOTATIONS } from './enharmonics.js';
import { semitonesBetweenKeys } from './keys.js';
import { getPitchClass, mod12 } from '../utils/pitch.js';

describe('transposeChordSymbol – required cases', () => {
  it.each([
    ['G', 2, 'A'],
    ['Em', 2, 'F#m'],
    ['D7', 2, 'E7'],
    ['Cmaj7', 2, 'Dmaj7'],
    ['G/B', 2, 'A/C#'],
    ['Am7', 2, 'Bm7'],
    ['Bdim', 1, 'Cdim'],
  ])('%s %+d -> %s', (symbol, semitones, expected) => {
    expect(transposeChordSymbol(symbol, semitones)).toBe(expected);
  });
});

describe('transposeChordSymbol – qualities and extensions', () => {
  it.each([
    ['F#m7', 2, 'G#m7'],
    ['Bb', 2, 'C'],
    ['Caug', 2, 'Daug'],
    ['Dsus4', -2, 'Csus4'],
    ['E7#9', 1, 'F7#9'],
    ['A7(b9)', 3, 'C7(b9)'],
    ['G13', 5, 'C13'],
    ['Am7b5', 2, 'Bm7b5'],
    ['C6/9', 2, 'D6/9'],
    ['Dm7/C', 2, 'Em7/D'],
  ])('%s %+d -> %s', (symbol, semitones, expected) => {
    expect(transposeChordSymbol(symbol, semitones)).toBe(expected);
  });

  it('spells minor-third chords by minor-key convention when no key is given', () => {
    expect(transposeChordSymbol('Am', -1)).toBe('G#m');
    expect(transposeChordSymbol('Gdim', 1)).toBe('G#dim');
    expect(transposeChordSymbol('F#m7b5', 2)).toBe('G#m7b5');
    expect(transposeChordSymbol('G', 1)).toBe('Ab');
    expect(transposeChordSymbol('Gm/F', 1)).toBe('G#m/F#');
  });

  it('supports decrements and offsets beyond an octave', () => {
    expect(transposeChordSymbol('A', -2)).toBe('G');
    expect(transposeChordSymbol('C', -1)).toBe('B');
    expect(transposeChordSymbol('G', 14)).toBe('A');
    expect(transposeChordSymbol('G', -10)).toBe('A');
    expect(transposeChordSymbol('G', 12)).toBe('G');
  });

  it('spells the bass from the root when there is no key', () => {
    expect(transposeChordSymbol('G/B', -1)).toBe('F#/A#');
    expect(transposeChordSymbol('D/F#', 1)).toBe('Eb/G');
    expect(transposeChordSymbol('Am/C', 1)).toBe('Bbm/Db');
    // C#/E# would need an awkward bass, so the root is respelled.
    expect(transposeChordSymbol('C/E', 1)).toBe('Db/F');
  });

  it('keeps correct pitches for every slash chord and shift without a key', () => {
    const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    for (const root of roots) {
      for (const bassOffset of [3, 4, 7, 10]) {
        const bass = transposeNote(root, bassOffset);
        for (let semitones = -11; semitones <= 11; semitones += 1) {
          const result = transposeChord({ root, quality: '', bass }, semitones);
          expect(getPitchClass(result.root)).toBe(mod12(getPitchClass(root) + semitones));
          expect(getPitchClass(result.bass)).toBe(mod12(getPitchClass(bass) + semitones));
          expect(result.bass).not.toMatch(/##|bb|E#|B#|Fb|Cb/);
        }
      }
    }
  });

  it('preserves the slash chord interval', () => {
    for (let semitones = -11; semitones <= 11; semitones += 1) {
      const chord = transposeChord(parseChord('G/B'), semitones);
      expect(mod12(getPitchClass(chord.bass) - getPitchClass(chord.root))).toBe(4);
    }
  });
});

describe('enharmonic spelling with a key', () => {
  const songInG = ['G', 'D7', 'Em', 'C', 'G/B', 'F', 'Am7'];

  function transposeSong(chords, semitones, options) {
    return chords.map((symbol) => transposeChordSymbol(symbol, semitones, options));
  }

  it('uses flats when moving to a flat key', () => {
    const semitones = semitonesBetweenKeys('G', 'Bb');
    expect(transposeSong(songInG, semitones, { originalKey: 'G' })).toEqual([
      'Bb', 'F7', 'Gm', 'Eb', 'Bb/D', 'Ab', 'Cm7',
    ]);
  });

  it('uses sharps when moving to a sharp key', () => {
    expect(transposeSong(songInG, 2, { originalKey: 'G' })).toEqual([
      'A', 'E7', 'F#m', 'D', 'A/C#', 'G', 'Bm7',
    ]);
  });

  it('respells E to F and A to Bb when moving from E to F', () => {
    expect(transposeSong(['E', 'B7', 'C#m', 'A', 'G#m'], 1, { originalKey: 'E' })).toEqual([
      'F', 'C7', 'Dm', 'Bb', 'Am',
    ]);
  });

  it('handles minor keys', () => {
    expect(transposeSong(['Em', 'C', 'G', 'D', 'B7'], 1, { originalKey: 'Em' })).toEqual([
      'Fm', 'Db', 'Ab', 'Eb', 'C7',
    ]);
  });

  it('avoids unusual spellings such as E# or Cb', () => {
    // vii° in F# major is theoretically E#dim; guitar charts write Fdim.
    expect(transposeChordSymbol('Bdim', 7, { originalKey: 'B' })).toBe('F#dim');
    expect(transposeChordSymbol('C#dim', 5, { originalKey: 'D' })).toBe('F#dim');
    expect(transposeChordSymbol('F#dim', 5, { originalKey: 'G' })).toBe('Bdim');
    expect(transposeChordSymbol('C#dim', 4, { originalKey: 'D' })).toBe('Fdim');
  });

  it('always lands on the correct pitch for every key and shift', () => {
    const chords = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    for (const originalKey of ['C', 'G', 'F', 'Bb', 'E', 'Am', 'F#m', 'Ebm']) {
      for (let semitones = -12; semitones <= 12; semitones += 1) {
        for (const root of chords) {
          const result = transposeNote(root, semitones, { originalKey });
          expect(getPitchClass(result)).toBe(mod12(getPitchClass(root) + semitones));
          expect(result).not.toMatch(/##|bb|E#|B#|Fb|Cb/);
        }
      }
    }
  });
});

describe('notation preference', () => {
  it('forces sharps or flats', () => {
    expect(transposeChordSymbol('G/B', 3, { notation: NOTATIONS.SHARPS })).toBe('A#/D');
    expect(transposeChordSymbol('Em', 2, { notation: NOTATIONS.FLATS })).toBe('Gbm');
    expect(transposeChordSymbol('A#m', 0, { notation: NOTATIONS.FLATS })).toBe('Bbm');
  });

  it('overrides the key-based spelling', () => {
    expect(transposeChordSymbol('D7', 3, { originalKey: 'G', notation: NOTATIONS.SHARPS })).toBe('F7');
    expect(transposeChordSymbol('C', 3, { originalKey: 'G', notation: NOTATIONS.SHARPS })).toBe('D#');
  });

  it('rejects invalid options', () => {
    expect(() => transposeChordSymbol('G', 1, { notation: 'weird' })).toThrow(TypeError);
    expect(() => transposeChordSymbol('G', 1.5)).toThrow(TypeError);
    expect(() => transposeChordSymbol('G', 1, { originalKey: 'H' })).toThrow();
  });
});

describe('original data is never modified', () => {
  it('returns a new chord object and keeps extra fields', () => {
    const original = Object.freeze({
      id: 'c1',
      root: 'G',
      quality: '',
      bass: 'B',
      char_position: 4,
      anchor_text: 'love',
    });
    const result = transposeChord(original, 2);
    expect(result).not.toBe(original);
    expect(result).toEqual({ ...original, root: 'A', bass: 'C#' });
    expect(original).toEqual({ id: 'c1', root: 'G', quality: '', bass: 'B', char_position: 4, anchor_text: 'love' });
  });

  it('gives the same result for repeated transpositions calculated from the original', () => {
    const original = Object.freeze(parseChord('F#m7/C#'));
    const results = new Set();
    for (let i = 0; i < 50; i += 1) {
      results.add(JSON.stringify(transposeChord(original, 3)));
    }
    expect(results.size).toBe(1);
    expect(transposeChord(original, 0)).toEqual(original);
  });

  it('returns exactly the original spelling after a full cycle of offsets', () => {
    const symbols = ['A#m', 'Gb', 'G/B', 'Ebmaj7/Bb'];
    for (const symbol of symbols) {
      const original = Object.freeze(parseChord(symbol));
      for (let step = 1; step <= 12; step += 1) transposeChord(original, step);
      expect(transposeChord(original, 0)).toEqual(original);
      expect(transposeChord(original, 12, { originalKey: 'G' })).toEqual(original);
    }
  });

  it('reuses one key context through createChordTransposer', () => {
    const transpose = createChordTransposer(3, { originalKey: 'G' });
    expect(transpose({ root: 'D', quality: '7', bass: null })).toEqual({ root: 'F', quality: '7', bass: null });
    expect(transpose({ root: 'G', quality: '', bass: 'B' })).toEqual({ root: 'Bb', quality: '', bass: 'D' });
  });

  it('transposes chord lists without mutating them', () => {
    const events = Object.freeze([
      Object.freeze({ id: 'a', root: 'G', quality: '', bass: null }),
      Object.freeze({ id: 'b', root: 'D', quality: '7', bass: 'F#' }),
    ]);
    expect(transposeChords(events, 3, { originalKey: 'G' })).toEqual([
      { id: 'a', root: 'Bb', quality: '', bass: null },
      { id: 'b', root: 'F', quality: '7', bass: 'A' },
    ]);
    expect(events[0].root).toBe('G');
  });
});
