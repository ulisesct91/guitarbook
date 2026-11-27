// Strings are numbered by guitarists from the high E (1) to the low E (6);
// voicing arrays go from low E to high E.
const STRING_NAMES = ['6ª (Mi grave)', '5ª (La)', '4ª (Re)', '3ª (Sol)', '2ª (Si)', '1ª (Mi agudo)'];

/**
 * Barres to draw: one finger pressing several strings on the same fret,
 * spanning from the first to the last of them. Strings in between that other
 * fingers fret higher stay under the barre, as on the guitar.
 */
export function getBarreSpans(voicing) {
  return voicing.barres
    .map((fret) => {
      const strings = voicing.frets.flatMap((value, string) => (value === fret ? [string] : []));
      if (strings.length < 2) return null;
      return { fret, finger: voicing.fingers[strings[0]] ?? 0, from: strings[0], to: strings.at(-1), strings };
    })
    .filter(Boolean);
}

export function getAbsoluteFret(voicing, fret) {
  return fret <= 0 ? fret : voicing.baseFret + fret - 1;
}

/** Spoken description of a voicing for screen readers. */
export function describeVoicing(voicing, name) {
  const strings = voicing.frets.map((fret, string) => {
    const label = `cuerda ${STRING_NAMES[string]}`;
    if (fret < 0) return `${label}: no se toca`;
    if (fret === 0) return `${label}: al aire`;
    const finger = voicing.fingers[string];
    return `${label}: traste ${getAbsoluteFret(voicing, fret)}${finger > 0 ? `, dedo ${finger}` : ''}`;
  });
  return `Diagrama de ${name}. ${strings.join('; ')}.`;
}
