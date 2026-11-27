import * as Chord from '@tonaljs/chord';
import * as Interval from '@tonaljs/interval';
import { normalizeAccidentals } from '../utils/pitch.js';

// Root, then the quality suffix, then an optional "/bass". The lazy suffix lets
// "C6/9" keep "6/9" as its quality, because "9" is not a valid bass note.
const CHORD_PATTERN = /^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/;

// Common chart spellings that Tonal does not recognize, mapped to equivalents it does.
const QUALITY_ALIASES = {
  mi: 'm',
  'Δ7': 'maj7',
  'ø7': 'm7b5',
  'm6/9': 'm69',
};

export class ChordParseError extends Error {
  constructor(symbol, reason) {
    super(`Invalid chord "${symbol}": ${reason}`);
    this.name = 'ChordParseError';
    this.symbol = symbol;
    this.reason = reason;
  }
}

function getChordType(quality) {
  if (typeof quality !== 'string' || /\s/.test(quality)) return null;
  const chord = Chord.get(`C${QUALITY_ALIASES[quality] ?? quality}`);
  return chord.empty ? null : chord;
}

export function isKnownQuality(quality) {
  return getChordType(quality) !== null;
}

/** True for minor, diminished and half-diminished qualities (m, m7, dim, m7b5...). */
export function hasMinorThird(quality) {
  return getChordType(quality)?.intervals.includes('3m') ?? false;
}

/**
 * Semitone offsets from the root (0-11, without repeats) of the notes a
 * quality contains, e.g. "m7" -> [0, 3, 7, 10]. Compound intervals fold into
 * one octave (a 9th is 2), which is what matters for guitar voicings.
 */
export function getQualityIntervals(quality) {
  const type = getChordType(quality);
  if (!type) throw new ChordParseError(`C${quality}`, `unknown chord quality "${quality}"`);
  return [...new Set(type.intervals.map((interval) => Interval.semitones(interval) % 12))];
}

/**
 * Parses a chord symbol into { root, quality, bass }.
 * The quality suffix is kept exactly as written so extensions and the
 * user's notation style survive transposition untouched.
 */
export function parseChord(symbol) {
  if (typeof symbol !== 'string' || symbol.trim() === '') {
    throw new ChordParseError(symbol, 'empty symbol');
  }

  const match = normalizeAccidentals(symbol.trim()).match(CHORD_PATTERN);
  if (!match) throw new ChordParseError(symbol, 'it must start with a note from A to G');

  const [, root, quality, bass = null] = match;
  if (!isKnownQuality(quality)) {
    throw new ChordParseError(symbol, `unknown chord quality "${quality}"`);
  }

  return { root, quality, bass };
}

export function tryParseChord(symbol) {
  try {
    return { ok: true, chord: parseChord(symbol), error: null };
  } catch (error) {
    if (error instanceof ChordParseError) return { ok: false, chord: null, error };
    throw error;
  }
}

export function isValidChord(symbol) {
  return tryParseChord(symbol).ok;
}
