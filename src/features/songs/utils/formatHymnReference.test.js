import { describe, expect, it } from 'vitest';
import { formatHymnReference } from './formatHymnReference.js';

describe('formatHymnReference', () => {
  it('joins hymnal and number, or shows what there is', () => {
    expect(formatHymnReference({ hymnal: 'Himnos juveniles', hymn_number: 12 })).toBe('Himnos juveniles · 12');
    expect(formatHymnReference({ hymnal: null, hymn_number: 64 })).toBe('N.º 64');
    expect(formatHymnReference({ hymnal: 'Himnos juveniles', hymn_number: null })).toBe('Himnos juveniles');
    expect(formatHymnReference({})).toBeNull();
  });
});
