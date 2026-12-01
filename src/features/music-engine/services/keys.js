import * as Key from '@tonaljs/key';
import { getPitchClass, mod12, normalizeAccidentals, assertSemitones } from '../utils/pitch.js';
import { simplifyNote } from './enharmonics.js';

export const KEY_MODES = Object.freeze({ MAJOR: 'major', MINOR: 'minor' });

// Conventional key names indexed by pitch class, choosing the spelling with the
// fewest accidentals (Db over C#, Ab over G#). For the 6-accidental tie, F#
// major and Ebm minor are used because they are the most common on guitar charts.
const MAJOR_KEY_TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_KEY_TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

const KEY_PATTERN = /^([A-G](?:#|b)?)\s*(m|min|minor|maj|major)?$/;

export class KeyParseError extends Error {
  constructor(keyName) {
    super(`Invalid key: "${keyName}"`);
    this.name = 'KeyParseError';
    this.keyName = keyName;
  }
}

function tonicsFor(mode) {
  return mode === KEY_MODES.MINOR ? MINOR_KEY_TONICS : MAJOR_KEY_TONICS;
}

/** Parses "G", "Em", "F#m", "Bb minor" into { tonic, mode }. */
export function parseKey(keyName) {
  if (typeof keyName !== 'string') throw new KeyParseError(keyName);
  const match = normalizeAccidentals(keyName.trim()).match(KEY_PATTERN);
  if (!match) throw new KeyParseError(keyName);

  const [, tonic, modeToken = ''] = match;
  const mode = ['m', 'min', 'minor'].includes(modeToken) ? KEY_MODES.MINOR : KEY_MODES.MAJOR;
  return { tonic, mode };
}

export function isValidKey(keyName) {
  try {
    parseKey(keyName);
    return true;
  } catch {
    return false;
  }
}

export function formatKey({ tonic, mode }) {
  return mode === KEY_MODES.MINOR ? `${tonic}m` : tonic;
}

export function listKeys(mode = KEY_MODES.MAJOR) {
  return tonicsFor(mode).map((tonic) => formatKey({ tonic, mode }));
}

/** Returns the conventional name of the key reached after shifting by semitones. */
export function transposeKey(keyName, semitones) {
  assertSemitones(semitones);
  const key = parseKey(keyName);
  if (mod12(semitones) === 0) return formatKey(key);

  const targetPitchClass = mod12(getPitchClass(key.tonic) + semitones);
  return formatKey({ tonic: tonicsFor(key.mode)[targetPitchClass], mode: key.mode });
}

/** Upward distance in semitones (0..11) from one key to another of the same mode. */
export function semitonesBetweenKeys(fromKeyName, toKeyName) {
  const from = parseKey(fromKeyName);
  const to = parseKey(toKeyName);
  if (from.mode !== to.mode) {
    throw new RangeError(`Cannot transpose between different modes: "${fromKeyName}" -> "${toKeyName}"`);
  }
  return mod12(getPitchClass(to.tonic) - getPitchClass(from.tonic));
}

const ROMAN_DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Roman numeral analysis: uppercase for major triads, lowercase for minor,
// lowercase with ° for diminished, uppercase with + for augmented.
function romanNumeral(degreeIndex, quality) {
  const roman = ROMAN_DEGREES[degreeIndex];
  if (quality === 'm') return roman.toLowerCase();
  if (quality === 'dim') return `${roman.toLowerCase()}°`;
  if (quality === 'aug') return `${roman}+`;
  return roman;
}

function splitTriad(symbol) {
  const [, root, quality] = symbol.match(/^([A-G](?:##|#|bb|b)?)(.*)$/);
  return { root: simplifyNote(root), quality: quality === 'M' ? '' : quality };
}

/**
 * Triads built on each degree of the key, in degree order, with their roman
 * numeral and whether they are a primary chord. Minor keys use the natural
 * minor triads plus the major V from harmonic minor (B in E minor), which is
 * what most songs in minor keys actually use.
 *
 * Primary chords are the tonic, subdominant and dominant (I, IV, V in major;
 * i, iv, V in minor): the backbone of most popular and church songs.
 */
export function describeKeyChords(keyName) {
  const { tonic, mode } = parseKey(keyName);
  const degrees =
    mode === KEY_MODES.MINOR
      ? [
          ...Key.minorKey(tonic).natural.triads.map((triad, index) => ({ triad, index })),
          { triad: Key.minorKey(tonic).harmonic.triads[4], index: 4 },
        ]
      : Key.majorKey(tonic).triads.map((triad, index) => ({ triad, index }));

  const seen = new Set();
  return degrees.flatMap(({ triad, index }) => {
    const { root, quality } = splitTriad(triad);
    const symbol = `${root}${quality}`;
    if (seen.has(symbol)) return [];
    seen.add(symbol);
    const numeral = romanNumeral(index, quality);
    return [{ symbol, numeral, primary: ['I', 'i', 'IV', 'iv', 'V'].includes(numeral) }];
  });
}

/** Chord symbols of the key's triads, in degree order (see describeKeyChords). */
export function getDiatonicChords(keyName) {
  return describeKeyChords(keyName).map((chord) => chord.symbol);
}
