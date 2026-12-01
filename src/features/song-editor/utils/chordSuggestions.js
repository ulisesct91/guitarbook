/**
 * Chord buttons for the chord selector, most likely first: chords already in
 * the song (songs repeat their progressions), then the rest of the key's
 * chords in degree order. `keyChords` comes from describeKeyChords; each
 * suggestion keeps the roman numeral and the primary flag (I, IV, V) when the
 * chord belongs to the key.
 */
export function buildChordSuggestions(songChords, keyChords) {
  const byKey = new Map(keyChords.map((chord) => [chord.symbol, chord]));
  const usedSymbols = [...new Set(songChords)];
  const describe = (symbol, used) => ({
    symbol,
    numeral: byKey.get(symbol)?.numeral ?? null,
    primary: byKey.get(symbol)?.primary ?? false,
    used,
  });
  return [
    ...usedSymbols.map((symbol) => describe(symbol, true)),
    ...keyChords.filter((chord) => !usedSymbols.includes(chord.symbol)).map((chord) => describe(chord.symbol, false)),
  ];
}
