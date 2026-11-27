import { hasMinorThird, parseChord } from './chordParser.js';
import { formatChord } from './chordFormatter.js';
import { createNoteTransposer } from './noteTransposer.js';

// Root and bass shift by the same amount, which keeps the slash-chord interval
// intact. The quality suffix is copied as-is, other fields (id, positions...)
// are preserved, and the input chord is never mutated.
function applyNoteTransposer(chord, transposeNote) {
  return {
    ...chord,
    root: transposeNote(chord.root, { minor: hasMinorThird(chord.quality) }),
    bass: chord.bass ? transposeNote(chord.bass) : null,
  };
}

export function transposeChord(chord, semitones, options) {
  return applyNoteTransposer(chord, createNoteTransposer(semitones, options));
}

export function transposeChordSymbol(symbol, semitones, options) {
  return formatChord(transposeChord(parseChord(symbol), semitones, options));
}

/** Transposes a list of chords sharing one key context, e.g. all events of a song. */
export function transposeChords(chords, semitones, options) {
  const transposeNote = createNoteTransposer(semitones, options);
  return chords.map((chord) => applyNoteTransposer(chord, transposeNote));
}
