import { describe, expect, it } from 'vitest';
import { NOTATIONS, isValidNotation, respellNote, simplifyNote, spellPitchClass } from './enharmonics.js';

describe('spellPitchClass', () => {
  it('spells with sharps, flats or common guitar spelling', () => {
    expect(spellPitchClass(10, NOTATIONS.SHARPS)).toBe('A#');
    expect(spellPitchClass(10, NOTATIONS.FLATS)).toBe('Bb');
    expect(spellPitchClass(10)).toBe('Bb');
    expect(spellPitchClass(6)).toBe('F#');
    expect(spellPitchClass(1)).toBe('C#');
    expect(spellPitchClass(3)).toBe('Eb');
  });

  it('rejects unknown notations', () => {
    expect(() => spellPitchClass(0, 'solfege')).toThrow(TypeError);
    expect(isValidNotation('flats')).toBe(true);
    expect(isValidNotation('solfege')).toBe(false);
  });
});

describe('simplifyNote', () => {
  it('removes double accidentals and unusual spellings', () => {
    expect(simplifyNote('C##')).toBe('D');
    expect(simplifyNote('Ebb')).toBe('D');
    expect(simplifyNote('E#')).toBe('F');
    expect(simplifyNote('Cb')).toBe('B');
  });

  it('keeps regular spellings', () => {
    expect(simplifyNote('Bb')).toBe('Bb');
    expect(simplifyNote('A#')).toBe('A#');
    expect(simplifyNote('G')).toBe('G');
  });

  it('rejects invalid notes', () => {
    expect(() => simplifyNote('H')).toThrow(TypeError);
  });
});

describe('respellNote', () => {
  it('forces the requested accidental type', () => {
    expect(respellNote('A#', NOTATIONS.FLATS)).toBe('Bb');
    expect(respellNote('Db', NOTATIONS.SHARPS)).toBe('C#');
    expect(respellNote('G', NOTATIONS.FLATS)).toBe('G');
  });

  it('keeps readable spellings in auto mode', () => {
    expect(respellNote('A#')).toBe('A#');
    expect(respellNote('Fb')).toBe('E');
  });
});
