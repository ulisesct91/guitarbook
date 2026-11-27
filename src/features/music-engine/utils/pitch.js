import * as Note from '@tonaljs/note';

const NOTE_NAME_PATTERN = /^[A-G](?:##|#|bb|b)?$/;

export function normalizeAccidentals(text) {
  return text.replace(/♯/g, '#').replace(/♭/g, 'b');
}

export function isNoteName(value) {
  return typeof value === 'string' && NOTE_NAME_PATTERN.test(value);
}

export function getPitchClass(note) {
  if (!isNoteName(note)) {
    throw new TypeError(`Invalid note name: "${note}"`);
  }
  return Note.get(note).chroma;
}

export function mod12(value) {
  return ((value % 12) + 12) % 12;
}

export function assertSemitones(semitones) {
  if (!Number.isInteger(semitones)) {
    throw new TypeError(`Semitones must be an integer, received: ${semitones}`);
  }
}

/**
 * Converts any semitone offset to the shortest signed equivalent (-5..+6),
 * e.g. +10 -> -2, which is how guitarists usually think about a transposition.
 */
export function toSignedSemitones(semitones) {
  assertSemitones(semitones);
  const normalized = mod12(semitones);
  return normalized > 6 ? normalized - 12 : normalized;
}
