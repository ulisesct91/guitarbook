/**
 * Splits a line into display segments so chords can sit above the exact
 * character they belong to. Boundaries are placed at word edges (so long lines
 * can wrap between words) and at chord positions. Each segment carries the
 * chords that start at its first character and the index of the word it
 * belongs to (null for whitespace or the empty end-of-line slot).
 */
export function buildLineSegments(lyrics, chords = []) {
  const words = Array.from(lyrics.matchAll(/\S+/g), (match) => ({ start: match.index, end: match.index + match[0].length }));
  const chordPositions = chords.map((chord) => Math.min(chord.char_position, lyrics.length));

  const boundaries = new Set([0, lyrics.length, ...chordPositions]);
  for (const word of words) {
    boundaries.add(word.start);
    boundaries.add(word.end);
  }
  const sorted = [...boundaries].sort((a, b) => a - b);

  const chordsAt = new Map();
  chords.forEach((chord, index) => {
    const position = chordPositions[index];
    if (!chordsAt.has(position)) chordsAt.set(position, []);
    chordsAt.get(position).push(chord);
  });

  const wordIndexAt = (position) => {
    const index = words.findIndex((word) => position >= word.start && position < word.end);
    return index === -1 ? null : index;
  };

  const segments = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = sorted[i];
    const end = sorted[i + 1];
    segments.push({ start, end, text: lyrics.slice(start, end), chords: chordsAt.get(start) ?? [], wordIndex: wordIndexAt(start) });
  }

  // Chords at the very end of the line (or on an empty line) get an empty slot.
  if (chordsAt.has(lyrics.length) && !segments.some((segment) => segment.start === lyrics.length)) {
    segments.push({ start: lyrics.length, end: lyrics.length, text: '', chords: chordsAt.get(lyrics.length), wordIndex: null });
  }
  return segments;
}
