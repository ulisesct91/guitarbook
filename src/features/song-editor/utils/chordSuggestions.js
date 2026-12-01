/**
 * Chord buttons for the chord selector: the key's chords always in degree
 * order (I, ii, iii, IV...), so they stay in the same place every time, then
 * chords already in the song that are outside the key (D7, Cadd9...).
 * `keyChords` comes from describeKeyChords.
 */
export function buildChordSuggestions(songChords, keyChords) {
  const used = new Set(songChords);
  const inKey = new Set(keyChords.map((chord) => chord.symbol));
  return [
    ...keyChords.map(({ symbol, numeral, primary }) => ({ symbol, numeral, primary, used: used.has(symbol) })),
    ...[...used]
      .filter((symbol) => !inKey.has(symbol))
      .map((symbol) => ({ symbol, numeral: null, primary: false, used: true })),
  ];
}
