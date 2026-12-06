import { describe, expect, it } from 'vitest';
import { copySectionChords, findChordCopyTargets } from './copySectionChords.js';

function chord(id, root, charPosition, extra = {}) {
  return { id, root, quality: '', bass: null, char_position: charPosition, anchor_text: null, anchor_start: null, anchor_end: null, ...extra };
}

function line(id, lyrics, chords = []) {
  return { id, lyrics, chords };
}

function section(id, type, lines) {
  return { id, type, name: null, lines };
}

let counter = 0;
const createId = () => `new-${++counter}`;

const chorus1 = section('c1', 'chorus', [
  line('c1l1', 'Santo santo santo', [chord('a', 'G', 0), chord('b', 'D', 6, { anchor_text: 'santo', anchor_start: 6, anchor_end: 11 })]),
  line('c1l2', 'Dios de amor', [chord('c', 'C', 0)]),
]);

describe('findChordCopyTargets', () => {
  it('finds sections with identical lyrics and reports how many lines match', () => {
    const sections = [
      chorus1,
      section('v1', 'verse', [line('v1l1', 'Otra letra')]),
      section('c2', 'chorus', [line('c2l1', 'Santo santo santo'), line('c2l2', 'Dios de amor')]),
      section('c3', 'chorus', [line('c3l1', 'Santo santo santo'), line('c3l2', 'Dios de paz')]),
    ];

    const targets = findChordCopyTargets(sections, 'c1');

    expect(targets.map((target) => [target.section.id, target.matchedLines, target.totalLines])).toEqual([
      ['c2', 2, 2],
      ['c3', 1, 2],
    ]);
    expect(targets[0]).toMatchObject({ alreadyEqual: false, replacesChords: false });
  });

  it('flags targets that already have different chords, and those already equal', () => {
    const sections = [
      chorus1,
      section('c2', 'chorus', [line('c2l1', 'Santo santo santo', [chord('x', 'A', 0)]), line('c2l2', 'Dios de amor')]),
      section('c3', 'chorus', [
        line('c3l1', 'Santo santo santo', [chord('y', 'G', 0), chord('z', 'D', 6)]),
        line('c3l2', 'Dios de amor', [chord('w', 'C', 0)]),
      ]),
    ];

    const [c2, c3] = findChordCopyTargets(sections, 'c1');

    expect(c2).toMatchObject({ alreadyEqual: false, replacesChords: true });
    expect(c3).toMatchObject({ alreadyEqual: true, replacesChords: false });
  });

  it('ignores source lines without chords', () => {
    const source = section('s', 'chorus', [line('s1', 'Sin acordes'), line('s2', 'Con acordes', [chord('a', 'E', 0)])]);
    const other = section('o', 'chorus', [line('o1', 'Sin acordes', [chord('k', 'A', 0)])]);

    expect(findChordCopyTargets([source, other], 's')).toEqual([]);
  });
});

describe('copySectionChords', () => {
  it('copies chords with positions and anchors to matching lines, with new ids', () => {
    const target = section('c2', 'chorus', [line('c2l1', 'Santo santo santo'), line('c2l2', 'Dios de paz', [chord('k', 'Em', 0)])]);

    const [source, copied] = copySectionChords([chorus1, target], 'c1', ['c2'], createId);

    expect(source).toBe(chorus1);
    expect(copied.lines[0].id).toBe('c2l1');
    expect(copied.lines[0].chords).toEqual([
      { ...chorus1.lines[0].chords[0], id: expect.stringMatching(/^new-/) },
      { ...chorus1.lines[0].chords[1], id: expect.stringMatching(/^new-/) },
    ]);
    // A line that differs keeps its own chords.
    expect(copied.lines[1]).toBe(target.lines[1]);
    const ids = copied.lines[0].chords.map((c) => c.id);
    expect(new Set([...ids, 'a', 'b']).size).toBe(4);
  });

  it('replaces existing chords on matching lines and leaves unselected sections alone', () => {
    const c2 = section('c2', 'chorus', [line('c2l1', 'Dios de amor', [chord('x', 'A', 4)])]);
    const c3 = section('c3', 'chorus', [line('c3l1', 'Dios de amor')]);

    const [, copied, untouched] = copySectionChords([chorus1, c2, c3], 'c1', ['c2'], createId);

    expect(copied.lines[0].chords.map((c) => [c.root, c.char_position])).toEqual([['C', 0]]);
    expect(untouched).toBe(c3);
  });

  it('pairs repeated lines by occurrence', () => {
    const source = section('s', 'chorus', [
      line('s1', 'Aleluya', [chord('a', 'G', 0)]),
      line('s2', 'Aleluya', [chord('b', 'D', 0)]),
    ]);
    const target = section('t', 'chorus', [line('t1', 'Aleluya'), line('t2', 'Aleluya'), line('t3', 'Aleluya')]);

    const [, copied] = copySectionChords([source, target], 's', ['t'], createId);

    expect(copied.lines.map((l) => l.chords[0].root)).toEqual(['G', 'D', 'D']);
  });

  it('never copies a section onto itself', () => {
    const sections = [chorus1];
    expect(copySectionChords(sections, 'c1', ['c1'], createId)[0]).toBe(chorus1);
  });
});
