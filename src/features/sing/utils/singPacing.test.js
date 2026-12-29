import { describe, expect, it } from 'vitest';
import { findNearestRow, findSameRow, getRowSeconds, isSungLine } from './singPacing.js';

describe('isSungLine', () => {
  it.each(['CORO', 'Coro:', '(Coro)', '2', '3.', 'Estrofa 2', 'Pre-coro', '//'])('takes "%s" as a cue', (text) => {
    expect(isSungLine(text)).toBe(false);
  });

  it.each(['Coro de ángeles', 'Santo', '3 veces santo', '¡Aleluya!', 'Final feliz'])('takes "%s" as lyrics', (text) => {
    expect(isSungLine(text)).toBe(true);
  });
});

describe('getRowSeconds', () => {
  it('gives longer rows more time', () => {
    expect(getRowSeconds({ characters: 45 }, 3)).toBeGreaterThan(getRowSeconds({ characters: 20 }, 3));
    expect(getRowSeconds({ characters: 27 }, 3)).toBeCloseTo(4.78);
  });

  it('never rushes a very short row', () => {
    expect(getRowSeconds({ characters: 2 }, 3)).toBe(2);
  });

  it('follows the speed', () => {
    expect(getRowSeconds({ characters: 27 }, 6)).toBeCloseTo(getRowSeconds({ characters: 27 }, 3) / 2);
  });

  it('adds a breath at the end of a section and a lead-in after play', () => {
    const plain = getRowSeconds({ characters: 27 }, 3);
    expect(getRowSeconds({ characters: 27, endsSection: true }, 3)).toBeCloseTo(plain + 1);
    expect(getRowSeconds({ characters: 27 }, 3, { leadIn: true })).toBeCloseTo(plain + 1);
  });
});

describe('finding rows', () => {
  const rows = [
    { line: 0, rowInLine: 0, top: 300 },
    { line: 1, rowInLine: 0, top: 350 },
    { line: 1, rowInLine: 1, top: 400 },
    { line: 2, rowInLine: 0, top: 520 },
  ];

  it('starts on the row closest to the bar', () => {
    expect(findNearestRow(rows, 0)).toBe(0);
    expect(findNearestRow(rows, 390)).toBe(2);
    expect(findNearestRow(rows, 9999)).toBe(3);
  });

  it('keeps the place when lines wrap differently', () => {
    expect(findSameRow(rows, { line: 1, rowInLine: 1 })).toBe(2);
    expect(findSameRow(rows, { line: 1, rowInLine: 4 })).toBe(2);
    expect(findSameRow(rows, { line: 2, rowInLine: 1 })).toBe(3);
  });
});
