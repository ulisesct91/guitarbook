function mapLine(sections, lineId, update) {
  return sections.map((section) => ({
    ...section,
    lines: section.lines.map((line) => (line.id === lineId ? update(line) : line)),
  }));
}

function sortByPosition(chords) {
  return [...chords].sort((a, b) => a.char_position - b.char_position);
}

/** Adds a chord to a line, or replaces the chord with the same id. */
export function upsertChord(sections, lineId, chord) {
  return mapLine(sections, lineId, (line) => {
    const exists = line.chords.some((existing) => existing.id === chord.id);
    const chords = exists
      ? line.chords.map((existing) => (existing.id === chord.id ? chord : existing))
      : [...line.chords, chord];
    return { ...line, chords: sortByPosition(chords) };
  });
}

export function removeChord(sections, lineId, chordId) {
  return mapLine(sections, lineId, (line) => ({
    ...line,
    chords: line.chords.filter((chord) => chord.id !== chordId),
  }));
}

export function updateSection(sections, sectionId, changes) {
  return sections.map((section) => (section.id === sectionId ? { ...section, ...changes } : section));
}

/** Chord symbols in order of first appearance, e.g. to offer them as quick picks. */
export function collectChordSymbols(sections, formatChord) {
  const symbols = new Set();
  for (const section of sections) {
    for (const line of section.lines) {
      for (const chord of line.chords) symbols.add(formatChord(chord));
    }
  }
  return [...symbols];
}

/** Gives sections and lines created by the editor their permanent ids. */
export function ensureContentIds(sections, createId) {
  return sections.map((section) => ({
    ...section,
    id: section.id ?? createId(),
    lines: section.lines.map((line) => ({ ...line, id: line.id ?? createId() })),
  }));
}

/** A stable string for comparing content, ignoring storage-only fields. */
export function contentSignature(sections) {
  return JSON.stringify(
    sections.map((section) => [
      section.id ?? null,
      section.type,
      section.name ?? null,
      section.lines.map((line) => [
        line.id ?? null,
        line.lyrics,
        line.chords.map((chord) => [
          chord.id,
          chord.root,
          chord.quality,
          chord.bass ?? null,
          chord.char_position,
          chord.anchor_text ?? null,
          chord.anchor_start ?? null,
          chord.anchor_end ?? null,
        ]),
      ]),
    ]),
  );
}
