import { describe, expect, it } from 'vitest';
import {
  KEY_MODES,
  KeyParseError,
  formatKey,
  isValidKey,
  listKeys,
  parseKey,
  semitonesBetweenKeys,
  transposeKey,
} from './keys.js';

describe('parseKey', () => {
  it.each([
    ['G', { tonic: 'G', mode: KEY_MODES.MAJOR }],
    ['Em', { tonic: 'E', mode: KEY_MODES.MINOR }],
    ['F#m', { tonic: 'F#', mode: KEY_MODES.MINOR }],
    ['Bb', { tonic: 'Bb', mode: KEY_MODES.MAJOR }],
    ['Bb minor', { tonic: 'Bb', mode: KEY_MODES.MINOR }],
    ['D major', { tonic: 'D', mode: KEY_MODES.MAJOR }],
    ['E♭', { tonic: 'Eb', mode: KEY_MODES.MAJOR }],
  ])('parses %s', (keyName, expected) => {
    expect(parseKey(keyName)).toEqual(expected);
  });

  it.each(['', 'H', 'Gx', 'em', null])('rejects %j', (keyName) => {
    expect(() => parseKey(keyName)).toThrow(KeyParseError);
    expect(isValidKey(keyName)).toBe(false);
  });

  it('formats keys', () => {
    expect(formatKey({ tonic: 'C#', mode: KEY_MODES.MINOR })).toBe('C#m');
    expect(formatKey({ tonic: 'Ab', mode: KEY_MODES.MAJOR })).toBe('Ab');
  });
});

describe('transposeKey', () => {
  it.each([
    ['G', 2, 'A'],
    ['G', 3, 'Bb'],
    ['C', 1, 'Db'],
    ['C', 6, 'F#'],
    ['E', 4, 'Ab'],
    ['A', -2, 'G'],
    ['Em', 2, 'F#m'],
    ['Am', 3, 'Cm'],
    ['Am', -1, 'G#m'],
    ['Dm', 1, 'Ebm'],
    ['G', 14, 'A'],
    ['G', -10, 'A'],
  ])('%s %+d -> %s', (key, semitones, expected) => {
    expect(transposeKey(key, semitones)).toBe(expected);
  });

  it('keeps the original key name when the shift is a full octave', () => {
    expect(transposeKey('A#', 0)).toBe('A#');
    expect(transposeKey('Gb', 12)).toBe('Gb');
  });

  it('rejects non-integer semitones', () => {
    expect(() => transposeKey('G', 1.5)).toThrow(TypeError);
  });
});

describe('semitonesBetweenKeys', () => {
  it('measures upward distance between keys of the same mode', () => {
    expect(semitonesBetweenKeys('G', 'A')).toBe(2);
    expect(semitonesBetweenKeys('A', 'G')).toBe(10);
    expect(semitonesBetweenKeys('Em', 'Am')).toBe(5);
    expect(semitonesBetweenKeys('C', 'C')).toBe(0);
  });

  it('rejects keys of different modes', () => {
    expect(() => semitonesBetweenKeys('Em', 'G')).toThrow(RangeError);
  });

  it('round-trips with transposeKey', () => {
    for (const key of listKeys(KEY_MODES.MAJOR)) {
      expect(transposeKey('G', semitonesBetweenKeys('G', key))).toBe(key);
    }
  });
});

describe('listKeys', () => {
  it('lists twelve conventional keys per mode', () => {
    expect(listKeys()).toEqual(['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);
    expect(listKeys(KEY_MODES.MINOR)).toHaveLength(12);
    expect(listKeys(KEY_MODES.MINOR)).toContain('F#m');
  });
});
