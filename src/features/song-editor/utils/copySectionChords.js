/**
 * Copying chords between sections with the same lyrics (e.g. a chorus that
 * repeats). Lines are matched by identical text, so chord positions and
 * anchors stay valid without recalculation. When a text appears several
 * times, the n-th occurrence in the target takes the chords of the n-th
 * occurrence in the source (or the last one if the source has fewer).
 */

function sourceLinesByLyrics(source) {
  const byLyrics = new Map();
  for (const line of source.lines) {
    if (line.chords.length === 0) continue;
    if (!byLyrics.has(line.lyrics)) byLyrics.set(line.lyrics, []);
    byLyrics.get(line.lyrics).push(line);
  }
  return byLyrics;
}

/** Pairs each target line with the source line whose chords it receives (or null). */
function matchLines(source, target) {
  const byLyrics = sourceLinesByLyrics(source);
  const seen = new Map();
  return target.lines.map((line) => {
    const candidates = byLyrics.get(line.lyrics);
    if (!candidates) return null;
    const occurrence = seen.get(line.lyrics) ?? 0;
    seen.set(line.lyrics, occurrence + 1);
    return candidates[Math.min(occurrence, candidates.length - 1)];
  });
}

function chordKey(chord) {
  return [chord.root, chord.quality, chord.bass ?? null, chord.char_position].join('|');
}

function sameChords(a, b) {
  return a.length === b.length && a.every((chord, index) => chordKey(chord) === chordKey(b[index]));
}

/**
 * Sections that can receive the chords of `sourceId`: those with at least
 * one line identical to a source line that has chords.
 */
export function findChordCopyTargets(sections, sourceId) {
  const source = sections.find((section) => section.id === sourceId);
  if (!source) return [];

  return sections.flatMap((section) => {
    if (section.id === sourceId) return [];
    const matches = matchLines(source, section);
    const matchedLines = matches.filter(Boolean).length;
    if (matchedLines === 0) return [];
    const changedLines = section.lines.filter((line, index) => matches[index] && !sameChords(line.chords, matches[index].chords));
    return [
      {
        section,
        matchedLines,
        totalLines: section.lines.length,
        alreadyEqual: changedLines.length === 0,
        replacesChords: changedLines.some((line) => line.chords.length > 0),
      },
    ];
  });
}

/**
 * Returns new sections where every matched line of the targets has the
 * source line's chords (with new ids). Unmatched lines are left untouched.
 */
export function copySectionChords(sections, sourceId, targetIds, createId) {
  const source = sections.find((section) => section.id === sourceId);
  if (!source) return sections;
  const targets = new Set(targetIds);
  targets.delete(sourceId);

  return sections.map((section) => {
    if (!targets.has(section.id)) return section;
    const matches = matchLines(source, section);
    return {
      ...section,
      lines: section.lines.map((line, index) => {
        const match = matches[index];
        if (!match) return line;
        return { ...line, chords: match.chords.map((chord) => ({ ...chord, id: createId() })) };
      }),
    };
  });
}
