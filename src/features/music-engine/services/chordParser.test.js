import { describe, expect, it } from 'vitest';
import { ChordParseError, hasMinorThird, isKnownQuality, isValidChord, parseChord, tryParseChord, getQualityIntervals } from './chordParser.js';
import { formatChord } from './chordFormatter.js';

describe('parseChord', () => {
  it.each([
    ['G', { root: 'G', quality: '', bass: null }],
    ['Em', { root: 'E', quality: 'm', bass: null }],
    ['D7', { root: 'D', quality: '7', bass: null }],
    ['Cmaj7', { root: 'C', quality: 'maj7', bass: null }],
    ['F#m7', { root: 'F#', quality: 'm7', bass: null }],
    ['G/B', { root: 'G', quality: '', bass: 'B' }],
    ['Bb', { root: 'Bb', quality: '', bass: null }],
    ['Bdim', { root: 'B', quality: 'dim', bass: null }],
    ['Caug', { root: 'C', quality: 'aug', bass: null }],
    ['Dsus4', { root: 'D', quality: 'sus4', bass: null }],
    ['Asus2', { root: 'A', quality: 'sus2', bass: null }],
    ['Am7b5', { root: 'A', quality: 'm7b5', bass: null }],
    ['E7#9', { root: 'E', quality: '7#9', bass: null }],
    ['G13', { root: 'G', quality: '13', bass: null }],
    ['Cadd9', { root: 'C', quality: 'add9', bass: null }],
    ['C6/9', { root: 'C', quality: '6/9', bass: null }],
    ['Dm7/C', { root: 'D', quality: 'm7', bass: 'C' }],
    ['Ebmaj7/Bb', { root: 'Eb', quality: 'maj7', bass: 'Bb' }],
    ['A7(b9)', { root: 'A', quality: '7(b9)', bass: null }],
  ])('parses %s', (symbol, expected) => {
    expect(parseChord(symbol)).toEqual(expected);
  });

  it('accepts unicode accidentals and surrounding whitespace', () => {
    expect(parseChord('  F♯m7/C♯ ')).toEqual({ root: 'F#', quality: 'm7', bass: 'C#' });
    expect(parseChord('B♭')).toEqual({ root: 'Bb', quality: '', bass: null });
  });

  it('accepts common chart aliases', () => {
    expect(isValidChord('Ami')).toBe(true);
    expect(isValidChord('CΔ7')).toBe(true);
    expect(isValidChord('Bø7')).toBe(true);
    expect(isValidChord('Am6/9')).toBe(true);
  });

  it.each(['', '   ', 'H', 'c', 'Xm', 'Gfoo', 'G/H', 'G m', 'G/', null, undefined, 42])(
    'rejects %j',
    (symbol) => {
      expect(() => parseChord(symbol)).toThrow(ChordParseError);
      expect(isValidChord(symbol)).toBe(false);
    },
  );

  it('reports errors without throwing through tryParseChord', () => {
    const result = tryParseChord('Gfoo');
    expect(result.ok).toBe(false);
    expect(result.error.reason).toContain('foo');
  });
});

describe('isKnownQuality', () => {
  it('validates quality suffixes on their own', () => {
    expect(isKnownQuality('')).toBe(true);
    expect(isKnownQuality('m7')).toBe(true);
    expect(isKnownQuality('nope')).toBe(false);
    expect(isKnownQuality('m 7')).toBe(false);
  });
});

describe('hasMinorThird', () => {
  it('detects minor, diminished and half-diminished qualities', () => {
    for (const quality of ['m', 'm7', 'mi', 'dim', 'm7b5', 'ø7', 'mMaj7']) {
      expect(hasMinorThird(quality)).toBe(true);
    }
    for (const quality of ['', '7', 'maj7', 'sus4', 'aug', '5', 'unknown']) {
      expect(hasMinorThird(quality)).toBe(false);
    }
  });
});

describe('formatChord', () => {
  it('formats plain and slash chords', () => {
    expect(formatChord({ root: 'F#', quality: 'm7', bass: null })).toBe('F#m7');
    expect(formatChord({ root: 'G', quality: '', bass: 'B' })).toBe('G/B');
    expect(formatChord({ root: 'C' })).toBe('C');
  });

  it('round-trips parsed symbols', () => {
    for (const symbol of ['G', 'Em', 'D7', 'Cmaj7', 'F#m7', 'G/B', 'Bb', 'Bdim', 'C6/9', 'Dm7/C']) {
      expect(formatChord(parseChord(symbol))).toBe(symbol);
    }
  });

  it('requires a root', () => {
    expect(() => formatChord({ quality: 'm' })).toThrow(TypeError);
  });
});

describe('getQualityIntervals', () => {
  it.each([
    ['', [0, 4, 7]],
    ['m', [0, 3, 7]],
    ['m7', [0, 3, 7, 10]],
    ['maj7', [0, 4, 7, 11]],
    ['dim', [0, 3, 6]],
    ['sus4', [0, 5, 7]],
    ['add9', [0, 2, 4, 7]],
    ['mi', [0, 3, 7]],
  ])('"%s" -> %j', (quality, expected) => {
    expect([...getQualityIntervals(quality)].sort((a, b) => a - b)).toEqual(expected);
  });

  it('rejects unknown qualities', () => {
    expect(() => getQualityIntervals('xyz')).toThrow();
  });
});
