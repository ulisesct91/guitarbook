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

/**
 * Merges each chord segment with the following chord-less segments until the
 * text is at least as wide as the chord label (plus a space), so a wide chord
 * covers the next letters instead of pushing them apart ("By now" stays
 * together under "Em7"). The remaining segments stay separate so long lines
 * can still wrap between words. A gap only appears when two chords are closer
 * than the first chord's width, where it is needed to keep both readable.
 *
 * @param segments output of buildLineSegments
 * @param getLabel (segment) => chord text shown above that segment ('' if none)
 */
const CHORD_WIDTH_FACTOR = 1.3;

export function groupSegmentsForDisplay(segments, getLabel) {
  const groups = [];
  let open = null;

  for (const segment of segments) {
    const label = getLabel(segment);
    if (label) {
      // Chord labels are bold, so each character is wider than in the lyrics.
      open = {
        start: segment.start,
        label,
        chords: segment.chords,
        text: segment.text,
        needed: Math.ceil(label.length * CHORD_WIDTH_FACTOR) + 1,
      };
      groups.push(open);
    } else if (open && open.text.length < open.needed) {
      open.text += segment.text;
    } else {
      open = null;
      groups.push({ start: segment.start, label: '', chords: [], text: segment.text });
    }
  }

  return groups.map(({ start, label, chords, text }) => ({ start, label, chords, text }));
}

/**
 * Splits display groups into runs that must stay on one row: a line may only
 * wrap where whitespace separates two groups, never inside a word whose
 * letters are split across groups by a chord ("aq" + "uí" stays "aquí").
 *
 * @param groups output of groupSegmentsForDisplay (anything with `text`)
 * @returns arrays of consecutive groups
 */
export function groupIntoUnbreakableRuns(groups) {
  const runs = [];
  let previous = null;

  for (const group of groups) {
    const joinsPrevious = previous !== null && /\S$/.test(previous.text) && /^\S/.test(group.text);
    if (joinsPrevious) runs.at(-1).push(group);
    else runs.push([group]);
    previous = group;
  }

  return runs;
}
