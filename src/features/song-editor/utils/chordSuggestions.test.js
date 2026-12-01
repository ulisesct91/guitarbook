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

  it('puts the chords already in the song first, without repeating them', () => {
    const suggestions = buildChordSuggestions(['G', 'D7', 'G', 'Am'], describeKeyChords('G'));
    expect(suggestions.slice(0, 3)).toEqual([
      { symbol: 'G', numeral: 'I', primary: true, used: true },
      { symbol: 'D7', numeral: null, primary: false, used: true },
      { symbol: 'Am', numeral: 'ii', primary: false, used: true },
    ]);
    expect(suggestions.map((s) => s.symbol)).toEqual(['G', 'D7', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim']);
  });

  it('works without a key', () => {
    expect(buildChordSuggestions(['E'], [])).toEqual([{ symbol: 'E', numeral: null, primary: false, used: true }]);
  });
});
