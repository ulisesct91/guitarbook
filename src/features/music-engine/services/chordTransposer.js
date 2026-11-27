import * as Interval from '@tonaljs/interval';
import * as Note from '@tonaljs/note';
import { hasMinorThird, parseChord } from './chordParser.js';
import { formatChord } from './chordFormatter.js';
import { NOTATIONS, simplifyNote } from './enharmonics.js';
import { createNoteTransposer } from './noteTransposer.js';
import { mod12 } from '../utils/pitch.js';

function isReadable(note) {
  return /^[A-G][#b]?$/.test(note) && simplifyNote(note) === note;
}

/**
 * Without a key to derive spelling from, root and bass would be spelled
 * independently and could disagree (G/B down a semitone -> F#/Bb). Instead
 * the bass keeps its interval from the root (major third: F#/A#). If that
 * needs an awkward note (C/E up a semitone -> C#/E#), the root is respelled
 * enharmonically (Db/F) before falling back to simplifying the bass.
 */
function spellBassFromRoot(root, originalRoot, originalBass) {
  const interval = Interval.distance(originalRoot, originalBass);
  for (const candidate of [root, Note.enharmonic(root)]) {
    const bass = Note.transpose(candidate, interval);
    if (isReadable(candidate) && isReadable(bass)) return { root: candidate, bass };
  }
  return { root, bass: simplifyNote(Note.transpose(root, interval)) };
}

function buildChordTransposer(semitones, options = {}) {
  const transposeNote = createNoteTransposer(semitones, options);
  const spellBassByInterval =
    !options.originalKey && (options.notation ?? NOTATIONS.AUTO) === NOTATIONS.AUTO && mod12(semitones) !== 0;

  // Root and bass shift by the same amount, which keeps the slash-chord
  // interval intact. The quality suffix is copied as-is, other fields (id,
  // positions...) are preserved, and the input chord is never mutated.
  return (chord) => {
    const root = transposeNote(chord.root, { minor: hasMinorThird(chord.quality) });
    if (!chord.bass) return { ...chord, root, bass: null };
    if (spellBassByInterval) return { ...chord, ...spellBassFromRoot(root, chord.root, chord.bass) };
    return { ...chord, root, bass: transposeNote(chord.bass) };
  };
}

export function transposeChord(chord, semitones, options) {
  return buildChordTransposer(semitones, options)(chord);
}

export function transposeChordSymbol(symbol, semitones, options) {
  return formatChord(transposeChord(parseChord(symbol), semitones, options));
}

/** Returns a reusable function that transposes chords sharing one key context. */
export function createChordTransposer(semitones, options) {
  return buildChordTransposer(semitones, options);
}

/** Transposes a list of chords sharing one key context, e.g. all events of a song. */
export function transposeChords(chords, semitones, options) {
  return chords.map(buildChordTransposer(semitones, options));
}
