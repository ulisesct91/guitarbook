const LOCALE = 'es';
const ROMAN_NUMERAL = /^[IVXLC]{2,}$/;

function capitalizeFirstLetter(text) {
  return text.replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase(LOCALE));
}

/** "ABRE TU MI CORAZÓN" → "Abre tu mi corazón"; keeps roman numerals such as "II". */
function toSentenceCase(title) {
  const lowered = title
    .split(' ')
    .map((word) => (ROMAN_NUMERAL.test(word) ? word : word.toLocaleLowerCase(LOCALE)))
    .join(' ');
  // Capitalise the start and every new sentence ("… gloria. Santo").
  return lowered
    .split(/(?<=[.!?]\s)/)
    .map(capitalizeFirstLetter)
    .join('');
}

/**
 * How a song title is shown. Imported hymnals mix ALL CAPS titles and
 * stray final periods with normal ones; this evens them out for display
 * only — the stored title is never changed.
 */
export function formatSongTitle(title) {
  if (typeof title !== 'string') return '';
  let text = title.replace(/\s+/g, ' ').trim();
  // A single final period is noise in a title; an ellipsis is intentional.
  text = text.replace(/(?<!\.)\s*\.$/, '');
  const isAllCaps = /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text);
  return isAllCaps ? toSentenceCase(text) : text;
}
