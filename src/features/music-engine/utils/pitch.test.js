import { describe, expect, it } from 'vitest';
import { getPitchClass, isNoteName, mod12, normalizeAccidentals, toSignedSemitones } from './pitch.js';

describe('pitch utils', () => {
  it('normalizes unicode accidentals', () => {
    expect(normalizeAccidentals('F♯m7/C♭')).toBe('F#m7/Cb');
  });

  it('recognizes note names', () => {
    expect(isNoteName('C#')).toBe(true);
    expect(isNoteName('Bbb')).toBe(true);
    expect(isNoteName('H')).toBe(false);
    expect(isNoteName('c')).toBe(false);
  });

  it('returns pitch classes', () => {
    expect(getPitchClass('C')).toBe(0);
    expect(getPitchClass('Bb')).toBe(10);
    expect(getPitchClass('A#')).toBe(10);
    expect(getPitchClass('Cb')).toBe(11);
    expect(() => getPitchClass('X')).toThrow(TypeError);
  });

  it('wraps semitone offsets', () => {
    expect(mod12(-1)).toBe(11);
    expect(mod12(14)).toBe(2);
    expect(toSignedSemitones(10)).toBe(-2);
    expect(toSignedSemitones(-7)).toBe(5);
    expect(toSignedSemitones(6)).toBe(6);
    expect(toSignedSemitones(0)).toBe(0);
  });
});
