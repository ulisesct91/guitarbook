import { describe, expect, it } from 'vitest';
import { describeVoicing, getAbsoluteFret, getBarreSpans } from './voicingLayout.js';

const F_BARRE = { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], baseFret: 1, barres: [1], capo: true };
const C_OPEN = { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1, barres: [], capo: false };

describe('getBarreSpans', () => {
  it('spans from the first to the last string pressed by the barre', () => {
    expect(getBarreSpans(F_BARRE)).toEqual([{ fret: 1, finger: 1, from: 0, to: 5, strings: [0, 4, 5] }]);
  });

  it('ignores barres that press a single string', () => {
    expect(getBarreSpans({ ...C_OPEN, barres: [1] })).toEqual([]);
  });
});

describe('describeVoicing', () => {
  it('describes every string for screen readers', () => {
    expect(describeVoicing(C_OPEN, 'C')).toBe(
      'Diagrama de C. cuerda 6ª (Mi grave): no se toca; cuerda 5ª (La): traste 3, dedo 3; ' +
        'cuerda 4ª (Re): traste 2, dedo 2; cuerda 3ª (Sol): al aire; cuerda 2ª (Si): traste 1, dedo 1; ' +
        'cuerda 1ª (Mi agudo): al aire.',
    );
  });

  it('uses absolute fret numbers', () => {
    expect(getAbsoluteFret({ baseFret: 8 }, 1)).toBe(8);
    expect(getAbsoluteFret({ baseFret: 8 }, 3)).toBe(10);
    expect(getAbsoluteFret({ baseFret: 8 }, 0)).toBe(0);
  });
});
