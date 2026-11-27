import * as Note from '@tonaljs/note';
import { getPitchClass } from '../utils/pitch.js';

export const NOTATIONS = Object.freeze({
  AUTO: 'auto',
  SHARPS: 'sharps',
  FLATS: 'flats',
});

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// Spelling most common in guitar charts when there is no key to derive it from:
// sharps for C#, F#; flats for Eb, Ab, Bb.
const COMMON_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
// Chords with a minor third follow the minor-key convention: G#m (as in the
// key of G#m / vii of A) is far more usual than Abm.
const COMMON_MINOR_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

// Theoretically correct in some keys (E# in F# major) but almost never written
// on guitar charts, so they are respelled as their natural equivalents.
const UNUSUAL_SPELLINGS = new Set(['E#', 'B#', 'Fb', 'Cb']);

export function isValidNotation(notation) {
  return Object.values(NOTATIONS).includes(notation);
}

export function assertNotation(notation) {
  if (!isValidNotation(notation)) {
    throw new TypeError(`Invalid notation: "${notation}"`);
  }
}

export function spellPitchClass(pitchClass, notation = NOTATIONS.AUTO, { minor = false } = {}) {
  assertNotation(notation);
  if (notation === NOTATIONS.SHARPS) return SHARP_NAMES[pitchClass];
  if (notation === NOTATIONS.FLATS) return FLAT_NAMES[pitchClass];
  return (minor ? COMMON_MINOR_NAMES : COMMON_NAMES)[pitchClass];
}

/** Removes double accidentals and unusual spellings, keeping the same pitch. */
export function simplifyNote(note) {
  getPitchClass(note);
  const hasDoubleAccidental = /##|bb/.test(note);
  return hasDoubleAccidental || UNUSUAL_SPELLINGS.has(note) ? Note.simplify(note) : note;
}

/**
 * Rewrites a note using the requested notation. AUTO keeps the current
 * spelling unless it is impractical to read.
 */
export function respellNote(note, notation = NOTATIONS.AUTO) {
  assertNotation(notation);
  if (notation === NOTATIONS.AUTO) return simplifyNote(note);
  return spellPitchClass(getPitchClass(note), notation);
}
