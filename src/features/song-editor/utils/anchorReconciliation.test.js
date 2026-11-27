import { describe, expect, it } from 'vitest';
import {
  CONFLICT_REASONS,
  RESOLUTION_KINDS,
  applyConflictResolutions,
  reconcileLyrics,
} from './anchorReconciliation.js';
import { parseLyricsText, serializeSections } from './lyricsText.js';

function anchored(id, root, lyrics, wordStart, offset = 0, quality = '') {
  const end = lyrics.indexOf(' ', wordStart) === -1 ? lyrics.length : lyrics.indexOf(' ', wordStart);
  return {
    id,
    root,
    quality,
    bass: null,
    char_position: wordStart + offset,
    anchor_text: lyrics.slice(wordStart, end),
    anchor_start: wordStart,
    anchor_end: end,
  };
}

function unanchored(id, root, position) {
  return { id, root, quality: '', bass: null, char_position: position, anchor_text: null, anchor_start: null, anchor_end: null };
}

function song(...sections) {
  return sections.map(([id, type, lines]) => ({
    id,
    type,
    name: null,
    lines: lines.map(([lineId, lyrics, chords = []]) => ({ id: lineId, lyrics, chords })),
  }));
}

function editText(sections, transform) {
  return parseLyricsText(transform(serializeSections(sections)));
}

const LINE = 'te quiero amor mio';
const base = song(
  ['s1', 'verse', [
    ['l1', LINE, [anchored('c1', 'G', LINE, 0), anchored('c2', 'D', LINE, 10, 2)]],
    ['l2', 'la la la', [anchored('c3', 'C', 'la la la', 3)]],
  ]],
  ['s2', 'instrumental', [['l3', '', [unanchored('c4', 'Em', 0), unanchored('c5', 'C', 0)]]]],
);

describe('reconcileLyrics without conflicts', () => {
  it('keeps everything when the text is unchanged', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text));
    expect(result.conflicts).toEqual([]);
    expect(result.sections.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(result.sections[0].lines[0]).toEqual({ id: 'l1', lyrics: LINE, chords: base[0].lines[0].chords });
    expect(result.sections[1].lines[0].chords.map((c) => c.id)).toEqual(['c4', 'c5']);
  });

  it('moves chords with their words when text is inserted before them', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace(LINE, 'yo te quiero mucho amor mio')));
    expect(result.conflicts).toEqual([]);
    const [g, d] = result.sections[0].lines[0].chords;
    expect(g).toMatchObject({ id: 'c1', anchor_text: 'te', anchor_start: 3, anchor_end: 5, char_position: 3 });
    expect(d).toMatchObject({ id: 'c2', anchor_text: 'amor', anchor_start: 19, anchor_end: 23, char_position: 21 });
  });

  it('keeps the right occurrence of a repeated word', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('la la la', 'oh la la la')));
    expect(result.conflicts).toEqual([]);
    expect(result.sections[0].lines[1].chords[0]).toMatchObject({ anchor_text: 'la', anchor_start: 6, char_position: 6 });
  });

  it('keeps line ids and chords when lines and sections are added around them', () => {
    const result = reconcileLyrics(base, editText(base, (text) => `[Intro]\nNueva\n\n${text}\n\n[Final]\nAdios`));
    expect(result.conflicts).toEqual([]);
    const lines = result.sections.flatMap((section) => section.lines);
    expect(lines.map((line) => line.id)).toEqual([undefined, 'l1', 'l2', 'l3', undefined]);
    expect(lines[1].chords.map((chord) => chord.id)).toEqual(['c1', 'c2']);
  });

  it('keeps line-start chords at position 0', () => {
    const lyrics = 'hola mundo';
    const sections = song(['s', 'verse', [['l', lyrics, [unanchored('u', 'A', 0), unanchored('e', 'E', lyrics.length)]]]]);
    const result = reconcileLyrics(sections, editText(sections, (text) => text.replace('hola mundo', 'adios mundo cruel')));
    expect(result.conflicts).toEqual([]);
    expect(result.sections[0].lines[0].chords).toMatchObject([
      { id: 'u', char_position: 0 },
      { id: 'e', char_position: 'adios mundo cruel'.length },
    ]);
  });
});

describe('reconcileLyrics with conflicts', () => {
  it('reports a chord whose word changed, suggesting the word in its place', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('amor', 'cielo')));
    expect(result.conflicts).toHaveLength(1);
    const [conflict] = result.conflicts;
    expect(conflict).toMatchObject({ id: 'c2', reason: CONFLICT_REASONS.ANCHOR_CHANGED, lineId: 'l1', newLyrics: 'te quiero cielo mio' });
    expect(conflict.options.map((option) => option.kind)).toEqual([
      RESOLUTION_KINDS.NEARBY_WORD,
      RESOLUTION_KINDS.LINE_START,
      RESOLUTION_KINDS.DELETE,
    ]);
    expect(conflict.options[0].word.text).toBe('cielo');
    // The chord is not in the result until the user decides.
    expect(result.sections[0].lines[0].chords.map((chord) => chord.id)).toEqual(['c1']);
  });

  it('treats a word that only grew as changed', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('amor', 'amorcito')));
    expect(result.conflicts.map((conflict) => conflict.id)).toEqual(['c2']);
  });

  it('offers every occurrence when the anchor word appears elsewhere', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace(LINE, 'amor te quiero mi amor')));
    const conflict = result.conflicts.find((c) => c.id === 'c2');
    const occurrences = conflict.options.filter((option) => option.kind === RESOLUTION_KINDS.OCCURRENCE);
    expect(occurrences.map((option) => option.word.start)).toEqual([0, 18]);
    // The chord sat on the 3rd letter of "amor"; the offset is preserved.
    expect(occurrences[1].placement).toEqual({ char_position: 20, anchor_text: 'amor', anchor_start: 18, anchor_end: 22 });
  });

  it('reports chords on removed lines with only a delete option', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('la la la\n', '')));
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({ id: 'c3', reason: CONFLICT_REASONS.LINE_REMOVED, lineId: null });
    expect(result.conflicts[0].options).toEqual([{ kind: RESOLUTION_KINDS.DELETE, placement: null }]);
  });

  it('reports unanchored chords whose position disappeared', () => {
    const sections = song(['s', 'verse', [['l', 'abcdef', [unanchored('u', 'A', 3)]]]]);
    const result = reconcileLyrics(sections, editText(sections, (text) => text.replace('abcdef', 'abef')));
    expect(result.conflicts[0]).toMatchObject({ id: 'u', reason: CONFLICT_REASONS.POSITION_LOST });
  });
});

describe('applyConflictResolutions', () => {
  it('places, moves or deletes chords according to the choices', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('amor', 'cielo').replace('la la la\n', '')));
    const c2 = result.conflicts.find((c) => c.id === 'c2');
    const choices = { c2: 0, c3: 0 };
    const sections = applyConflictResolutions(result, choices);

    const chords = sections[0].lines[0].chords;
    expect(chords.map((chord) => chord.id)).toEqual(['c1', 'c2']);
    expect(chords[1]).toMatchObject({ root: 'D', anchor_text: 'cielo', anchor_start: 10, char_position: 12 });
    expect(c2.chord.root).toBe('D');
    expect(sections.flatMap((s) => s.lines).flatMap((l) => l.chords).some((chord) => chord.id === 'c3')).toBe(false);
  });

  it('requires a choice for every conflict', () => {
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('amor', 'cielo')));
    expect(() => applyConflictResolutions(result, {})).toThrow(/Missing resolution/);
  });

  it('never mutates the original sections', () => {
    const snapshot = JSON.stringify(base);
    const result = reconcileLyrics(base, editText(base, (text) => text.replace('amor', 'cielo')));
    applyConflictResolutions(result, { c2: 1 });
    expect(JSON.stringify(base)).toBe(snapshot);
  });
});
