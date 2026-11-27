import { formatChord } from '../../music-engine/index.js';

/**
 * Distinct chords of a song in order of first appearance, as displayed
 * (after `transpose`). Chords that look the same are listed once.
 */
export function collectSongChords(sections, transpose = (chord) => chord) {
  const chords = new Map();
  for (const section of sections) {
    for (const line of section.lines) {
      const ordered = [...line.chords].sort((a, b) => a.char_position - b.char_position || a.position - b.position);
      for (const stored of ordered) {
        const chord = transpose(stored);
        const symbol = formatChord(chord);
        if (!chords.has(symbol)) chords.set(symbol, { symbol, chord: { root: chord.root, quality: chord.quality, bass: chord.bass } });
      }
    }
  }
  return [...chords.values()];
}
