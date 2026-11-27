import { describe, expect, it } from 'vitest';
import { getSoundingNotes, isValidVoicing, validateVoicing } from './voicingValidator.js';

const shape = (frets, baseFret = 1) => ({ frets, fingers: frets.map(() => 0), baseFret, barres: [] });
const chord = (root, quality = '', bass = null) => ({ root, quality, bass });

describe('getSoundingNotes', () => {
  it('computes MIDI notes from frets relative to the base fret', () => {
    expect(getSoundingNotes(shape([-1, 3, 2, 0, 1, 0]))).toEqual([null, 48, 52, 55, 60, 64]);
    // A-shape barre at the 3rd fret: C major.
    expect(getSoundingNotes(shape([-1, 1, 3, 3, 3, 1], 3))).toEqual([null, 48, 55, 60, 64, 67]);
  });
});

describe('validateVoicing', () => {
  // Standard open and barre shapes found in any guitar method.
  it.each([
    ['C', [-1, 3, 2, 0, 1, 0], chord('C')],
    ['G', [3, 2, 0, 0, 0, 3], chord('G')],
    ['D', [-1, -1, 0, 2, 3, 2], chord('D')],
    ['A', [-1, 0, 2, 2, 2, 0], chord('A')],
    ['E', [0, 2, 2, 1, 0, 0], chord('E')],
    ['F', [1, 3, 3, 2, 1, 1], chord('F')],
    ['Am', [-1, 0, 2, 2, 1, 0], chord('A', 'm')],
    ['Em', [0, 2, 2, 0, 0, 0], chord('E', 'm')],
    ['Dm', [-1, -1, 0, 2, 3, 1], chord('D', 'm')],
    ['E7', [0, 2, 0, 1, 0, 0], chord('E', '7')],
    ['D7', [-1, -1, 0, 2, 1, 2], chord('D', '7')],
    ['Cmaj7', [-1, 3, 2, 0, 0, 0], chord('C', 'maj7')],
    ['Am7', [-1, 0, 2, 0, 1, 0], chord('A', 'm7')],
    ['Dsus4', [-1, -1, 0, 2, 3, 3], chord('D', 'sus4')],
    ['Bdim', [-1, 2, 3, 4, 3, -1], chord('B', 'dim')],
    ['G/B', [-1, 2, 0, 0, 0, 3], chord('G', '', 'B')],
    ['D/F#', [2, 0, 0, 2, 3, 2], chord('D', '', 'F#')],
  ])('accepts %s', (_, frets, target) => {
    expect(validateVoicing(shape(frets), target)).toEqual([]);
  });

  it('rejects notes that are not in the chord', () => {
    expect(validateVoicing(shape([-1, 3, 2, 0, 1, 0]), chord('A', 'm'))).toEqual(
      expect.arrayContaining([expect.stringMatching(/outside the chord/)]),
    );
  });

  it('rejects voicings missing an essential tone', () => {
    // A power chord is not a major chord: the third is missing.
    expect(isValidVoicing(shape([3, 5, 5, -1, -1, -1]), chord('G'))).toBe(false);
    // Cadd9 (x32033) is not C7: no seventh.
    expect(isValidVoicing(shape([-1, 3, 2, 0, 3, 3]), chord('C', '7'))).toBe(false);
  });

  it('allows leaving out the fifth', () => {
    // C7 x3231x without G.
    expect(isValidVoicing(shape([-1, 3, 2, 3, 1, -1]), chord('C', '7'))).toBe(true);
  });

  it('requires the root', () => {
    // Rootless Cmaj9 (E G B D): valid jazz, confusing for practice.
    expect(isValidVoicing(shape([-1, -1, 2, 4, 3, 5], 1), chord('C', 'maj9'))).toBe(false);
  });

  it('requires the slash bass to be the lowest note', () => {
    expect(isValidVoicing(shape([3, 2, 0, 0, 0, 3]), chord('G', '', 'B'))).toBe(false);
  });

  it('accepts the full stack of extended chords', () => {
    // C11 x33311 (C F Bb, no 9th) and with the third (x3231 1: C E Bb F).
    expect(isValidVoicing(shape([-1, 3, 3, 3, 1, 1]), chord('C', '11'))).toBe(true);
    expect(isValidVoicing(shape([-1, 3, 2, 3, 1, 1]), chord('C', '11'))).toBe(true);
    // C13 x32335 includes the 9th (D) of the full stack.
    expect(isValidVoicing(shape([-1, 3, 2, 3, 3, 5]), chord('C', '13'))).toBe(true);
  });

  it('rejects voicings whose declared notes disagree with the frets', () => {
    const voicing = { ...shape([-1, 3, 2, 0, 1, 0]), midi: [48, 52, 55, 60, 65] };
    expect(validateVoicing(voicing, chord('C'))).toContain('declared notes do not match the frets');
  });

  it('rejects voicings with fewer than three strings', () => {
    expect(isValidVoicing(shape([-1, -1, -1, -1, 1, 0]), chord('C'))).toBe(false);
  });
});
