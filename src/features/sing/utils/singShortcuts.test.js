import { describe, expect, it } from 'vitest';
import {
  SING_ACTIONS,
  createActionGate,
  findAdjacentSectionLine,
  findChorusLine,
  findSectionLine,
  getSingAction,
} from './singShortcuts.js';

describe('getSingAction', () => {
  it('knows the keys, whatever the case', () => {
    expect(getSingAction({ key: 'PageDown' })).toBe(SING_ACTIONS.NEXT_SECTION);
    expect(getSingAction({ key: 'C' })).toBe(SING_ACTIONS.CHORUS);
    expect(getSingAction({ key: 'x' })).toBeNull();
  });

  it('leaves browser shortcuts alone', () => {
    expect(getSingAction({ key: 'c', ctrlKey: true })).toBeNull();
    expect(getSingAction({ key: '+', metaKey: true })).toBeNull();
  });
});

describe('createActionGate', () => {
  it('drops the bounce of a press, not another action', () => {
    const allow = createActionGate();
    expect(allow(SING_ACTIONS.NEXT_SECTION, 0)).toBe(true);
    expect(allow(SING_ACTIONS.NEXT_SECTION, 100)).toBe(false);
    expect(allow(SING_ACTIONS.TOGGLE, 110)).toBe(true);
    expect(allow(SING_ACTIONS.TOGGLE, 500)).toBe(true);
  });

  it('repeats lines while the key is held, but not sections', () => {
    const allow = createActionGate();
    expect(allow(SING_ACTIONS.NEXT_LINE, 0)).toBe(true);
    expect(allow(SING_ACTIONS.NEXT_LINE, 50, true)).toBe(false);
    expect(allow(SING_ACTIONS.NEXT_LINE, 130, true)).toBe(true);
    expect(allow(SING_ACTIONS.NEXT_SECTION, 2000, true)).toBe(false);
  });
});

describe('finding where to go', () => {
  const lines = (count, chorusAt = -1) => Array.from({ length: count }, (_, i) => ({ startsChorus: i === chorusAt }));
  // Lines: a 0-2, b 3-4 (chorus), c 5-8 (chorus from 7).
  const sections = [
    { id: 'a', lines: lines(3) },
    { id: 'b', lines: lines(2, 0) },
    { id: 'c', lines: lines(4, 2) },
  ];

  it('finds sections', () => {
    expect(findSectionLine(sections, 'c')).toBe(5);
    expect(findSectionLine(sections, 'x')).toBe(-1);
    expect(findAdjacentSectionLine(sections, 1, 1)).toBe(3);
    expect(findAdjacentSectionLine(sections, 6, -1)).toBe(3);
    expect(findAdjacentSectionLine(sections, 0, -1)).toBeNull();
    expect(findAdjacentSectionLine(sections, 8, 1)).toBeNull();
  });

  it('finds the next chorus, or the last one', () => {
    expect(findChorusLine(sections, 0)).toBe(3);
    expect(findChorusLine(sections, 3)).toBe(7);
    expect(findChorusLine(sections, 8)).toBe(7);
    expect(findChorusLine([sections[0]], 0)).toBeNull();
  });
});
