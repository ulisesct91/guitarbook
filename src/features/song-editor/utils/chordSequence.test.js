import { describe, expect, it } from 'vitest';
import { extractProgression, placeSequenceChord } from './chordSequence.js';

function chord(id, root, charPosition, extra = {}) {
  return { id, root, quality: '', bass: null, char_position: charPosition, anchor_text: null, anchor_start: null, anchor_end: null, ...extra };
}

let counter = 0;
const createId = () => `new-${++counter}`;

describe('extractProgression', () => {
  it('lists chords line by line in playing order, skipping lines without chords', () => {
    const section = {
      id: 's',
      lines: [
        { id: 'l1', lyrics: 'Cuando la noche cae', chords: [chord('b', 'C', 10), chord('a', 'G', 0)] },
        { id: 'l2', lyrics: 'sin acordes', chords: [] },
        { id: 'l3', lyrics: 'sobre mí', chords: [chord('c', 'D', 0, { quality: '7', bass: 'F#' })] },
      ],
    };

    expect(extractProgression(section)).toEqual([
      [
        { root: 'G', quality: '', bass: null },
        { root: 'C', quality: '', bass: null },
      ],
      [{ root: 'D', quality: '7', bass: 'F#' }],
    ]);
  });
});

describe('placeSequenceChord', () => {
  const sections = [
    {
      id: 's',
      lines: [
        { id: 'l1', lyrics: 'Tu amor me guarda', chords: [chord('x', 'A', 7)] },
        { id: 'l2', lyrics: 'otra', chords: [] },
      ],
    },
  ];

  it('places the chord at the start of the word with its anchor', () => {
    const word = { text: 'me', start: 7, end: 9 };
    const [section] = placeSequenceChord(sections, 'l1', { root: 'C', quality: 'maj7', bass: null }, { text: 'amor', start: 3, end: 7 }, createId);

    expect(section.lines[0].chords.map((c) => [c.root, c.quality, c.char_position, c.anchor_text])).toEqual([
      ['C', 'maj7', 3, 'amor'],
      ['A', '', 7, null],
    ]);
    expect(section.lines[1]).toBe(sections[0].lines[1]);

    const [replaced] = placeSequenceChord(sections, 'l1', { root: 'D', quality: 'm' }, word, createId);
    expect(replaced.lines[0].chords.map((c) => [c.root, c.char_position, c.anchor_start, c.anchor_end])).toEqual([['D', 7, 7, 9]]);
  });

  it('places the chord at the start of the line without an anchor', () => {
    const [section] = placeSequenceChord(sections, 'l2', { root: 'E', quality: '' }, null, createId);

    expect(section.lines[1].chords).toEqual([
      { id: expect.stringMatching(/^new-/), root: 'E', quality: '', bass: null, char_position: 0, anchor_text: null, anchor_start: null, anchor_end: null },
    ]);
  });
});
