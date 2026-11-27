import { getPitchClass, getQualityIntervals, mod12 } from '../../music-engine/index.js';

/** MIDI numbers of the open strings in standard tuning, low E to high E. */
export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64];

const MAJOR_THIRD = 4;
const PERFECT_FOURTH = 5; // the 11th
const SHARP_ELEVENTH = 6;
const PERFECT_FIFTH = 7;
const NINTH = 2;
const THIRTEENTH = 9;
const SEVENTHS = [10, 11];
const THIRDS = [3, 4];

/**
 * MIDI note of each string (null when muted). Fret numbers in a voicing are
 * relative to `baseFret`: fret 1 is the base fret, 0 is the open string.
 */
export function getSoundingNotes(voicing, tuning = STANDARD_TUNING) {
  return voicing.frets.map((fret, string) => {
    if (fret < 0) return null;
    return tuning[string] + (fret === 0 ? 0 : voicing.baseFret + fret - 1);
  });
}

/**
 * Which notes may be left out or added without changing the chord.
 * Extended chords stack thirds, and chord symbols name only the top one:
 * - the perfect fifth can always be omitted;
 * - in 11th (also #11) and 13th chords the 9th may be omitted;
 * - a 13th chord may include the natural 9th and 11th of the full stack;
 * - Tonal spells the dominant 11th without a third (1 5 b7 9 11), but the
 *   full stack (1 3 5 b7 9 11) is also standard, so the major third is allowed.
 */
function getVoicingRules(intervals) {
  const optional = new Set([PERFECT_FIFTH]);
  const extra = new Set();
  const hasSeventh = intervals.some((interval) => SEVENTHS.includes(interval));
  const hasThird = intervals.some((interval) => THIRDS.includes(interval));
  const isThirteenth = hasSeventh && intervals.includes(THIRTEENTH);
  const isEleventh = hasSeventh && intervals.includes(PERFECT_FOURTH) && !isThirteenth;

  const isSharpEleventh = hasSeventh && intervals.includes(NINTH) && intervals.includes(SHARP_ELEVENTH);
  if ((isThirteenth || isEleventh || isSharpEleventh) && intervals.includes(NINTH)) optional.add(NINTH);
  if (isThirteenth) {
    extra.add(NINTH);
    extra.add(PERFECT_FOURTH);
    optional.add(PERFECT_FOURTH);
  }
  if (isEleventh && !hasThird) extra.add(MAJOR_THIRD);
  return { optional, extra };
}

/**
 * Checks that a voicing really plays `chord` ({root, quality, bass}):
 * - every sounding note belongs to the chord (or is the slash bass);
 * - the root and every essential chord tone sound;
 * - for slash chords, the bass is the lowest note.
 * Returns a list of problems; an empty list means the voicing is valid.
 */
export function validateVoicing(voicing, chord, tuning = STANDARD_TUNING) {
  const problems = [];
  const sounding = getSoundingNotes(voicing, tuning).filter((note) => note !== null);
  if (sounding.length < 3) return ['fewer than three strings sound'];

  if (voicing.midi && JSON.stringify(voicing.midi) !== JSON.stringify(sounding)) {
    problems.push('declared notes do not match the frets');
  }

  const rootPc = getPitchClass(chord.root);
  const intervals = getQualityIntervals(chord.quality);
  const bassInterval = chord.bass ? mod12(getPitchClass(chord.bass) - rootPc) : null;
  const { optional, extra } = getVoicingRules(intervals);
  const allowed = new Set([...intervals, ...extra]);
  if (bassInterval !== null) allowed.add(bassInterval);
  const played = new Set(sounding.map((note) => mod12(note - rootPc)));

  const foreign = [...played].filter((interval) => !allowed.has(interval));
  if (foreign.length) problems.push(`notes outside the chord: ${foreign.join(', ')}`);

  const missing = intervals.filter((interval) => !optional.has(interval) && !played.has(interval));
  if (missing.length) problems.push(`missing chord tones: ${missing.join(', ')}`);

  if (bassInterval !== null && mod12(Math.min(...sounding) - rootPc) !== bassInterval) {
    problems.push('the slash bass is not the lowest note');
  }

  return problems;
}

export function isValidVoicing(voicing, chord, tuning) {
  return validateVoicing(voicing, chord, tuning).length === 0;
}
