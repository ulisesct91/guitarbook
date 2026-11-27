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

/**
 * Triads built on each degree of the key, as chord symbols. Minor keys use
 * the natural minor triads plus the major V from harmonic minor (B in E
 * minor), which is what most songs in minor keys actually use.
 */
export function getDiatonicChords(keyName) {
  const { tonic, mode } = parseKey(keyName);
  const triads =
    mode === KEY_MODES.MINOR
      ? [...Key.minorKey(tonic).natural.triads, Key.minorKey(tonic).harmonic.triads[4]]
      : Key.majorKey(tonic).triads;

  return [...new Set(triads.map((symbol) => {
    const [, root, quality] = symbol.match(/^([A-G](?:##|#|bb|b)?)(.*)$/);
    return `${simplifyNote(root)}${quality}`;
  }))];
}
