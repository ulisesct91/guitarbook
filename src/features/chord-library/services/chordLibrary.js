import { getPitchClass, getQualityIntervals, isKnownQuality, mod12 } from '../../music-engine/index.js';
import { isValidVoicing, getSoundingNotes } from './voicingValidator.js';

/** How a chord was found in the library. */
export const VOICING_MATCH = Object.freeze({
  /** Every voicing plays exactly the requested chord (slash bass included). */
  EXACT: 'exact',
  /** Slash chord without a voicing that has its bass: voicings of the chord above it. */
  WITHOUT_BASS: 'without-bass',
  NONE: 'none',
});

// chords-db names some qualities differently from the symbols guitarists write.
const DATABASE_SUFFIX_QUALITIES = {
  major: '',
  minor: 'm',
  aug7: '7#5',
  aug9: '9#5',
  mmaj7: 'mMaj7',
  mmaj7b5: 'mMaj7b5',
  mmaj9: 'mMaj9',
  mmaj11: 'mMaj11',
};

function parseDatabaseSuffix(suffix) {
  const slash = suffix.match(/^(m?)\/([A-G][#b]?)$/);
  if (slash) return { quality: slash[1], bass: slash[2] };
  const quality = DATABASE_SUFFIX_QUALITIES[suffix] ?? suffix;
  return isKnownQuality(quality) ? { quality, bass: null } : null;
}

/** Chords match by sound, so "7(b9)" finds "7b9" voicings and "Δ7" finds "maj7". */
function qualitySignature(quality) {
  return [...getQualityIntervals(quality)].sort((a, b) => a - b).join(',');
}

function chordKey(rootPc, quality, bassPc) {
  return `${rootPc}|${qualitySignature(quality)}|${bassPc ?? ''}`;
}

function toVoicing({ frets, fingers, baseFret, barres = [], capo = false }) {
  return { frets, fingers, baseFret, barres, capo: Boolean(capo) };
}

/**
 * Builds a lookup of validated voicings from chords-db data. Voicings whose
 * notes do not match their chord are dropped: diagrams are never shown
 * unless the notes have been checked. Returns the index plus the rejected
 * voicings for reporting.
 */
export function buildChordIndex(database) {
  const voicingsByChord = new Map();
  const rejected = [];

  for (const entries of Object.values(database.chords)) {
    for (const entry of entries) {
      const parsed = parseDatabaseSuffix(entry.suffix);
      if (!parsed) continue;
      const chord = { root: entry.key, quality: parsed.quality, bass: parsed.bass };
      const key = chordKey(getPitchClass(chord.root), chord.quality, chord.bass && getPitchClass(chord.bass));
      const valid = [];
      for (const position of entry.positions) {
        if (isValidVoicing(position, chord)) valid.push(toVoicing(position));
        else rejected.push({ chord, position });
      }
      if (valid.length) voicingsByChord.set(key, [...(voicingsByChord.get(key) ?? []), ...valid]);
    }
  }

  return { voicingsByChord, rejected };
}

function lowestPitchClass(voicing) {
  const notes = getSoundingNotes(voicing).filter((note) => note !== null);
  return mod12(Math.min(...notes));
}

function uniqueByFrets(voicings) {
  const seen = new Set();
  return voicings.filter((voicing) => {
    const id = `${voicing.baseFret}:${voicing.frets.join(',')}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Validated voicings for a chord ({root, quality, bass}), e.g. a transposed
 * chord from a song. Slash chords also use voicings of the plain chord whose
 * lowest note is the requested bass.
 */
export function findVoicings(index, chord) {
  if (!isKnownQuality(chord.quality)) return { match: VOICING_MATCH.NONE, voicings: [] };

  const rootPc = getPitchClass(chord.root);
  const plain = index.voicingsByChord.get(chordKey(rootPc, chord.quality, null)) ?? [];
  if (!chord.bass) {
    return plain.length ? { match: VOICING_MATCH.EXACT, voicings: plain } : { match: VOICING_MATCH.NONE, voicings: [] };
  }

  const bassPc = getPitchClass(chord.bass);
  if (bassPc === rootPc) return findVoicings(index, { ...chord, bass: null });
  const slash = index.voicingsByChord.get(chordKey(rootPc, chord.quality, bassPc)) ?? [];
  const inverted = plain.filter((voicing) => lowestPitchClass(voicing) === bassPc);
  const exact = uniqueByFrets([...slash, ...inverted]);
  if (exact.length) return { match: VOICING_MATCH.EXACT, voicings: exact };
  if (plain.length) return { match: VOICING_MATCH.WITHOUT_BASS, voicings: plain };
  return { match: VOICING_MATCH.NONE, voicings: [] };
}
