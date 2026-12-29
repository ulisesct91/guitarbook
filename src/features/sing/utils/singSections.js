import { getSectionLabel } from '../../songs/components/songLabels.js';
import { SECTION_TYPES } from '../../songs/services/songModel.js';
import { SCROLL_SPEED } from '../../practice/utils/practiceSettings.js';

const TRAILING_NUMBER = /^(.*\S)\s+(\d+)$/;

const PART_NAME = /^(?:(?:pre-?\s?)?coro|estribillo|estrofa|verso|puente|intro|final)?\s*\d*$/;

const CHORUS_NAME = /^(?:coro|estribillo)\s*\d*$/;

/** The words alone: lower case, without accents or the punctuation around them. */
function simplify(lyrics) {
  return lyrics
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
}

/** Whether a line only names a part, typed among the lyrics: "CORO", "2.", "(Estrofa 3)". */
export function isPartName(lyrics) {
  return PART_NAME.test(simplify(lyrics));
}

/**
 * The lines with words, without part names; the words after one start a part of
 * their own. `startsChorus` marks where to go for the chorus.
 */
function getSungLines({ type, lines }) {
  const sung = [];
  let afterName = false;
  let afterChorusName = type === SECTION_TYPES.CHORUS;
  for (const line of lines) {
    if (isPartName(line.lyrics)) {
      afterName ||= line.lyrics.trim() !== '';
      afterChorusName ||= CHORUS_NAME.test(simplify(line.lyrics));
    } else {
      sung.push({ ...line, startsPart: afterName && sung.length > 0, startsChorus: afterChorusName });
      afterName = false;
      afterChorusName = false;
    }
  }
  return sung;
}

/**
 * The sections to show in sing mode (only those with words), each with its
 * label and, apart, its number ("Estrofa" + "2"), so the number can be shown
 * as a quiet badge. Unnamed verses are numbered in order when there are
 * several and none was numbered by hand.
 */
export function describeSingSections(sections) {
  const visible = sections
    .map((section) => ({ section, lines: getSungLines(section) }))
    .filter(({ lines }) => lines.length > 0);

  const isUnnamedVerse = ({ section }) => section.type === SECTION_TYPES.VERSE && !section.name;
  const hasNumberedNames = visible.some(({ section }) => section.name && TRAILING_NUMBER.test(section.name.trim()));
  const numberVerses = !hasNumberedNames && visible.filter(isUnnamedVerse).length > 1;
  let verseNumber = 0;

  return visible.map((item) => {
    const { section, lines } = item;
    const base = { id: section.id, lines };
    if (section.name) {
      const match = TRAILING_NUMBER.exec(section.name.trim());
      return match ? { ...base, label: match[1], number: match[2] } : { ...base, label: section.name, number: null };
    }
    if (numberVerses && isUnnamedVerse(item)) {
      verseNumber += 1;
      return { ...base, label: getSectionLabel(section), number: String(verseNumber) };
    }
    return { ...base, label: getSectionLabel(section), number: null };
  });
}

/** The scroll speed as a multiple of the default one: level 3 is 1.0×. */
export function formatScrollSpeed(level) {
  return `${(level / SCROLL_SPEED.DEFAULT).toFixed(1)}×`;
}
