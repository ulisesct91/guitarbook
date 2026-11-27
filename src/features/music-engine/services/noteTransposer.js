import * as Interval from '@tonaljs/interval';
import * as Note from '@tonaljs/note';
import { assertSemitones, getPitchClass, mod12 } from '../utils/pitch.js';
import { NOTATIONS, assertNotation, simplifyNote, spellPitchClass } from './enharmonics.js';
import { parseKey, transposeKey } from './keys.js';

/**
 * Builds a function that transposes notes by a fixed amount.
 *
 * Spelling strategy for notation AUTO:
 * - With an original key, notes move by the musical interval between the
 *   original and target key tonics (G -> Bb is a minor third), so each note
 *   keeps its role in the key: in G, D7 becomes F7 rather than E#7, and C
 *   becomes Eb rather than D#.
 * - Without a key, the common guitar spelling for each pitch is used; pass
 *   { minor: true } for the root of a chord with a minor third (G#m, not Abm).
 * SHARPS / FLATS force every transposed note to that accidental type.
 */
export function createNoteTransposer(semitones, { originalKey = null, notation = NOTATIONS.AUTO } = {}) {
  assertSemitones(semitones);
  assertNotation(notation);
  const shift = mod12(semitones);

  if (notation !== NOTATIONS.AUTO) {
    return (note) => spellPitchClass(mod12(getPitchClass(note) + shift), notation);
  }

  if (shift === 0) {
    return (note) => {
      getPitchClass(note);
      return note;
    };
  }

  if (originalKey) {
    const sourceTonic = parseKey(originalKey).tonic;
    const targetTonic = parseKey(transposeKey(originalKey, shift)).tonic;
    const interval = Interval.distance(sourceTonic, targetTonic);

    return (note) => {
      const expectedPitchClass = mod12(getPitchClass(note) + shift);
      const spelled = simplifyNote(Note.transpose(note, interval));
      return getPitchClass(spelled) === expectedPitchClass
        ? spelled
        : spellPitchClass(expectedPitchClass, NOTATIONS.AUTO);
    };
  }

  return (note, { minor = false } = {}) =>
    spellPitchClass(mod12(getPitchClass(note) + shift), NOTATIONS.AUTO, { minor });
}

export function transposeNote(note, semitones, options) {
  return createNoteTransposer(semitones, options)(note);
}
