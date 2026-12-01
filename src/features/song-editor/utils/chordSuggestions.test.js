import { describe, expect, it } from 'vitest';
import { describeKeyChords } from '../../music-engine/index.js';
import { buildChordSuggestions } from './chordSuggestions.js';

describe('buildChordSuggestions', () => {
  it('lists the key chords in degree order, flagging the primary ones', () => {
    expect(buildChordSuggestions([], describeKeyChords('C'))).toEqual([
      { symbol: 'C', numeral: 'I', primary: true, used: false },
      { symbol: 'Dm', numeral: 'ii', primary: false, used: false },
      { symbol: 'Em', numeral: 'iii', primary: false, used: false },
      { symbol: 'F', numeral: 'IV', primary: true, used: false },
      { symbol: 'G', numeral: 'V', primary: true, used: false },
      { symbol: 'Am', numeral: 'vi', primary: false, used: false },
      { symbol: 'Bdim', numeral: 'vii°', primary: false, used: false },
    ]);
  });

  it('keeps degree order after chords are used, adding outside chords at the end', () => {
    const suggestions = buildChordSuggestions(['Em', 'D7', 'G', 'D7'], describeKeyChords('G'));
    expect(suggestions.map((s) => s.symbol)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim', 'D7']);
    expect(suggestions.filter((s) => s.used).map((s) => s.symbol)).toEqual(['G', 'Em', 'D7']);
    expect(suggestions.at(-1)).toEqual({ symbol: 'D7', numeral: null, primary: false, used: true });
  });

  it('works without a key', () => {
    expect(buildChordSuggestions(['E'], [])).toEqual([{ symbol: 'E', numeral: null, primary: false, used: true }]);
  });
});
