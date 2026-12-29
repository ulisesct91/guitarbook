import { describe, expect, it } from 'vitest';
import { findNearestLine, getLineSeconds } from './singPacing.js';

describe('getLineSeconds', () => {
  it('gives longer lines more time', () => {
    expect(getLineSeconds({ characters: 45 }, 3)).toBeGreaterThan(getLineSeconds({ characters: 20 }, 3));
    expect(getLineSeconds({ characters: 27 }, 3)).toBeCloseTo(4.78);
  });

  it('never rushes a very short line', () => {
    expect(getLineSeconds({ characters: 2 }, 3)).toBe(2);
  });

  it('follows the speed', () => {
    expect(getLineSeconds({ characters: 27 }, 6)).toBeCloseTo(getLineSeconds({ characters: 27 }, 3) / 2);
  });

  it('adds a breath at the end of a section and a lead-in after play', () => {
    const plain = getLineSeconds({ characters: 27 }, 3);
    expect(getLineSeconds({ characters: 27, endsSection: true }, 3)).toBeCloseTo(plain + 1);
    expect(getLineSeconds({ characters: 27 }, 3, { leadIn: true })).toBeCloseTo(plain + 1);
  });
});

describe('findNearestLine', () => {
  // The second line wraps into two rows; a gap comes before the third.
  const boxes = [
    { top: 300, bottom: 350 },
    { top: 350, bottom: 450 },
    { top: 520, bottom: 570 },
  ];

  it('takes the line at that height, on any of its rows', () => {
    expect(findNearestLine(boxes, 325)).toBe(0);
    expect(findNearestLine(boxes, 375)).toBe(1);
    expect(findNearestLine(boxes, 440)).toBe(1);
  });

  it('takes the closest one in a gap and beyond the ends', () => {
    expect(findNearestLine(boxes, 470)).toBe(1);
    expect(findNearestLine(boxes, 510)).toBe(2);
    expect(findNearestLine(boxes, 0)).toBe(0);
    expect(findNearestLine(boxes, 9999)).toBe(2);
  });
});
