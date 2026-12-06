/**
 * "Place in sequence": the chords of one section, in playing order, are
 * placed one by one on the words the user taps. Useful for verses that share
 * a progression but not their lyrics.
 */

/** The chords of a section in order (line by line, left to right), grouped by line. */
export function extractProgression(section) {
  return section.lines
    .filter((line) => line.chords.length > 0)
    .map((line) =>
      [...line.chords]
        .sort((a, b) => a.char_position - b.char_position)
        .map(({ root, quality, bass }) => ({ root, quality, bass: bass ?? null })),
    );
}

/** Where a chord goes: the start of a word, or the start of the line when there is no word. */
export function placementFor(word) {
  return word
    ? { char_position: word.start, anchor_text: word.text, anchor_start: word.start, anchor_end: word.end }
    : { char_position: 0, anchor_text: null, anchor_start: null, anchor_end: null };
}

/**
 * Places a chord on a line. A chord already at that exact position is
 * replaced, so going over a verse again corrects it instead of stacking chords.
 */
export function placeSequenceChord(sections, lineId, chord, word, createId) {
  const placement = placementFor(word);
  return sections.map((section) => ({
    ...section,
    lines: section.lines.map((line) => {
      if (line.id !== lineId) return line;
      const others = line.chords.filter((existing) => existing.char_position !== placement.char_position);
      const placed = { id: createId(), root: chord.root, quality: chord.quality, bass: chord.bass ?? null, ...placement };
      return { ...line, chords: [...others, placed].sort((a, b) => a.char_position - b.char_position) };
    }),
  }));
}
