import {
  NOTATIONS,
  formatKey,
  isValidKey,
  isValidNotation,
  parseKey,
  respellNote,
  toSignedSemitones,
  transposeKey,
} from '../../music-engine/index.js';

export const FONT_SIZE = Object.freeze({ MIN: 70, MAX: 220, STEP: 10, DEFAULT: 100 });
export const SCROLL_SPEED = Object.freeze({ MIN: 1, MAX: 10, DEFAULT: 3 });

export const DEFAULT_PREFERENCES = Object.freeze({
  transpose_semitones: 0,
  notation: NOTATIONS.AUTO,
  font_size: FONT_SIZE.DEFAULT,
  scroll_speed: SCROLL_SPEED.DEFAULT,
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function stepFontSize(current, direction) {
  return clamp(current + direction * FONT_SIZE.STEP, FONT_SIZE.MIN, FONT_SIZE.MAX);
}

/**
 * Auto-scroll speed in pixels per second. Level 3 (~12 px/s at normal size)
 * scrolls a typical 4-minute song in about its own length; larger text needs
 * proportionally more pixels for the same number of lines.
 */
export function scrollPixelsPerSecond(level, fontSize = FONT_SIZE.DEFAULT) {
  return 4 * level * (fontSize / 100);
}

export class PreferencesValidationError extends Error {
  constructor(field, value) {
    super(`Invalid practice preference ${field}: ${JSON.stringify(value)}`);
    this.name = 'PreferencesValidationError';
    this.field = field;
  }
}

/** Validates preference changes; transposition is kept within one octave (-5..+6). */
export function normalizePreferenceChanges(changes) {
  const result = {};
  for (const [field, value] of Object.entries(changes)) {
    if (field === 'transpose_semitones') {
      if (!Number.isInteger(value)) throw new PreferencesValidationError(field, value);
      result[field] = toSignedSemitones(value);
    } else if (field === 'notation') {
      if (!isValidNotation(value)) throw new PreferencesValidationError(field, value);
      result[field] = value;
    } else if (field === 'font_size') {
      if (!Number.isInteger(value) || value < FONT_SIZE.MIN || value > FONT_SIZE.MAX) {
        throw new PreferencesValidationError(field, value);
      }
      result[field] = value;
    } else if (field === 'scroll_speed') {
      if (!Number.isInteger(value) || value < SCROLL_SPEED.MIN || value > SCROLL_SPEED.MAX) {
        throw new PreferencesValidationError(field, value);
      }
      result[field] = value;
    } else {
      throw new PreferencesValidationError(field, value);
    }
  }
  return result;
}

/**
 * Key the guitarist is playing in, or null when the song has no valid key.
 * A forced notation also applies to the key name, so it matches the chords.
 */
export function getPracticeKey(originalKey, semitones, notation = NOTATIONS.AUTO) {
  if (!isValidKey(originalKey)) return null;
  const key = parseKey(transposeKey(originalKey, semitones));
  if (notation === NOTATIONS.AUTO) return formatKey(key);
  return formatKey({ ...key, tonic: respellNote(key.tonic, notation) });
}

/**
 * The keys to show for a song in lists: the original one and, when the song
 * is practised transposed, the key it is played in.
 */
export function describeSongKeys(originalKey, preferences = DEFAULT_PREFERENCES) {
  const original = isValidKey(originalKey) ? formatKey(parseKey(originalKey)) : null;
  const semitones = preferences.transpose_semitones ?? 0;
  const current = original && semitones !== 0 ? getPracticeKey(originalKey, semitones, preferences.notation) : null;
  return { original, current };
}

export function formatSemitones(semitones) {
  if (semitones === 0) return '0';
  return semitones > 0 ? `+${semitones}` : `−${Math.abs(semitones)}`;
}
