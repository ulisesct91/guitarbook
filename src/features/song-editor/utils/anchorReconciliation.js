import { alignCharacters, pairLines } from './textDiff.js';
import { findWholeWordOccurrences, findWordAt, isWholeWord, tokenizeWords } from './words.js';

export const CONFLICT_REASONS = Object.freeze({
  ANCHOR_CHANGED: 'anchor-changed',
  POSITION_LOST: 'position-lost',
  LINE_REMOVED: 'line-removed',
});

export const RESOLUTION_KINDS = Object.freeze({
  OCCURRENCE: 'occurrence',
  NEARBY_WORD: 'nearby-word',
  LINE_START: 'line-start',
  DELETE: 'delete',
});

function chordFields(chord) {
  return {
    id: chord.id,
    root: chord.root,
    quality: chord.quality,
    bass: chord.bass ?? null,
    char_position: chord.char_position,
    anchor_text: chord.anchor_text ?? null,
    anchor_start: chord.anchor_start ?? null,
    anchor_end: chord.anchor_end ?? null,
  };
}

function anchoredPlacement(word, offset = 0) {
  return {
    char_position: word.start + Math.min(offset, word.text.length - 1),
    anchor_text: word.text,
    anchor_start: word.start,
    anchor_end: word.end,
  };
}

const LINE_START_PLACEMENT = Object.freeze({
  char_position: 0,
  anchor_text: null,
  anchor_start: null,
  anchor_end: null,
});

/** True when old[start..end) survives unchanged and contiguous in the new text. */
function mapRange(mapping, start, end) {
  const newStart = mapping[start];
  if (newStart === -1) return null;
  for (let index = start + 1; index < end; index += 1) {
    if (mapping[index] !== newStart + (index - start)) return null;
  }
  return newStart;
}

/**
 * Word in the new text that took the place of old position `position`: the
 * word at its mapped position if it survived, otherwise the first word after
 * the nearest surviving character before it ("amor" -> "cielo").
 */
function findReplacementWord(mapping, newLyrics, position) {
  if (mapping[position] !== undefined && mapping[position] !== -1) {
    return findWordAt(newLyrics, mapping[position]);
  }
  let searchFrom = 0;
  for (let index = Math.min(position, mapping.length) - 1; index >= 0; index -= 1) {
    if (mapping[index] !== -1) {
      searchFrom = mapping[index] + 1;
      break;
    }
  }
  return tokenizeWords(newLyrics).find((word) => word.end > searchFrom) ?? null;
}

function relocateChord(chord, oldLyrics, newLyrics, mapping) {
  const isAnchored = chord.anchor_text !== null && chord.anchor_text !== undefined;

  if (isAnchored) {
    const newStart = mapRange(mapping, chord.anchor_start, chord.anchor_end);
    const newEnd = newStart === null ? null : newStart + (chord.anchor_end - chord.anchor_start);
    const wasWholeWord = isWholeWord(oldLyrics, chord.anchor_start, chord.anchor_end);
    const stillValid = newStart !== null && (!wasWholeWord || isWholeWord(newLyrics, newStart, newEnd));
    if (!stillValid) return null;
    return {
      ...chordFields(chord),
      char_position: newStart + (chord.char_position - chord.anchor_start),
      anchor_start: newStart,
      anchor_end: newEnd,
    };
  }

  if (chord.char_position === 0) return { ...chordFields(chord), char_position: 0 };
  if (chord.char_position >= oldLyrics.length) return { ...chordFields(chord), char_position: newLyrics.length };
  const mapped = mapping[chord.char_position];
  return mapped === -1 ? null : { ...chordFields(chord), char_position: mapped };
}

function buildResolutionOptions(chord, oldLyrics, newLyrics, mapping) {
  if (newLyrics === null) return [{ kind: RESOLUTION_KINDS.DELETE, placement: null }];

  const options = [];
  const seenStarts = new Set();
  const offset = chord.anchor_start === null || chord.anchor_start === undefined ? 0 : chord.char_position - chord.anchor_start;

  if (chord.anchor_text) {
    for (const word of findWholeWordOccurrences(newLyrics, chord.anchor_text)) {
      seenStarts.add(word.start);
      options.push({ kind: RESOLUTION_KINDS.OCCURRENCE, word, placement: anchoredPlacement(word, offset) });
    }
  }

  const nearbyWord = findReplacementWord(mapping, newLyrics, chord.anchor_start ?? chord.char_position);
  if (nearbyWord && !seenStarts.has(nearbyWord.start)) {
    options.push({ kind: RESOLUTION_KINDS.NEARBY_WORD, word: nearbyWord, placement: anchoredPlacement(nearbyWord, offset) });
  }

  options.push({ kind: RESOLUTION_KINDS.LINE_START, placement: LINE_START_PLACEMENT });
  options.push({ kind: RESOLUTION_KINDS.DELETE, placement: null });
  return options;
}

function sortChords(chords) {
  return [...chords].sort((a, b) => a.char_position - b.char_position);
}

/**
 * Applies edited lyrics (parsed sections without chords) to the current song
 * content. Chords whose anchor survives the edit move with it; the rest are
 * returned as conflicts for the user to resolve. Line and section ids are
 * kept where the line or section still exists.
 *
 * @returns {{ sections: object[], conflicts: object[] }}
 */
export function reconcileLyrics(currentSections, parsedSections) {
  const oldLines = currentSections.flatMap((section) => section.lines);
  const newLines = parsedSections.flatMap((section) => section.lines);
  const { newToOld, removed } = pairLines(
    oldLines.map((line) => line.lyrics),
    newLines.map((line) => line.lyrics),
  );

  const conflicts = [];
  let newLineIndex = 0;

  const sections = parsedSections.map((parsedSection, sectionIndex) => ({
    id: currentSections[sectionIndex]?.id,
    type: parsedSection.type,
    name: parsedSection.name ?? null,
    lines: parsedSection.lines.map((parsedLine) => {
      const oldLine = oldLines[newToOld[newLineIndex]];
      newLineIndex += 1;
      if (!oldLine) return { lyrics: parsedLine.lyrics, chords: [] };

      const line = { id: oldLine.id, lyrics: parsedLine.lyrics, chords: [] };
      if (oldLine.lyrics === parsedLine.lyrics) {
        line.chords = oldLine.chords.map(chordFields);
        return line;
      }

      const mapping = alignCharacters(oldLine.lyrics, parsedLine.lyrics);
      for (const chord of oldLine.chords) {
        const relocated = relocateChord(chord, oldLine.lyrics, parsedLine.lyrics, mapping);
        if (relocated) {
          line.chords.push(relocated);
        } else {
          conflicts.push({
            id: chord.id,
            reason: chord.anchor_text ? CONFLICT_REASONS.ANCHOR_CHANGED : CONFLICT_REASONS.POSITION_LOST,
            chord: chordFields(chord),
            oldLyrics: oldLine.lyrics,
            newLyrics: parsedLine.lyrics,
            lineId: oldLine.id,
            options: buildResolutionOptions(chord, oldLine.lyrics, parsedLine.lyrics, mapping),
          });
        }
      }
      line.chords = sortChords(line.chords);
      return line;
    }),
  }));

  for (const oldIndex of removed) {
    const oldLine = oldLines[oldIndex];
    for (const chord of oldLine.chords) {
      conflicts.push({
        id: chord.id,
        reason: CONFLICT_REASONS.LINE_REMOVED,
        chord: chordFields(chord),
        oldLyrics: oldLine.lyrics,
        newLyrics: null,
        lineId: null,
        options: buildResolutionOptions(chord, oldLine.lyrics, null, []),
      });
    }
  }

  return { sections, conflicts };
}

/**
 * Applies the user's choices. `choices` maps conflict id -> option index.
 * Every conflict must have a choice; deleting a chord is always explicit.
 */
export function applyConflictResolutions({ sections, conflicts }, choices) {
  const additions = new Map();
  for (const conflict of conflicts) {
    const option = conflict.options[choices[conflict.id]];
    if (!option) throw new Error(`Missing resolution for chord ${conflict.id}`);
    if (!option.placement) continue;
    const list = additions.get(conflict.lineId) ?? [];
    list.push({ ...conflict.chord, ...option.placement });
    additions.set(conflict.lineId, list);
  }

  return sections.map((section) => ({
    ...section,
    lines: section.lines.map((line) =>
      additions.has(line.id) ? { ...line, chords: sortChords([...line.chords, ...additions.get(line.id)]) } : line,
    ),
  }));
}
