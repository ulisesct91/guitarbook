export const SING_ACTIONS = Object.freeze({
  TOGGLE: 'toggle',
  NEXT_LINE: 'next-line',
  PREVIOUS_LINE: 'previous-line',
  NEXT_SECTION: 'next-section',
  PREVIOUS_SECTION: 'previous-section',
  CHORUS: 'chorus',
  FASTER: 'faster',
  SLOWER: 'slower',
});

// Presentation remotes send PageDown and PageUp.
const KEY_ACTIONS = new Map([
  [' ', SING_ACTIONS.TOGGLE],
  ['ArrowDown', SING_ACTIONS.NEXT_LINE],
  ['ArrowUp', SING_ACTIONS.PREVIOUS_LINE],
  ['PageDown', SING_ACTIONS.NEXT_SECTION],
  ['PageUp', SING_ACTIONS.PREVIOUS_SECTION],
  ['c', SING_ACTIONS.CHORUS],
  ['+', SING_ACTIONS.FASTER],
  ['=', SING_ACTIONS.FASTER], // the + key without Shift on many keyboards
  ['-', SING_ACTIONS.SLOWER],
]);

// Held down, these repeat; the others act once per press.
const REPEATABLE = new Set([
  SING_ACTIONS.NEXT_LINE,
  SING_ACTIONS.PREVIOUS_LINE,
  SING_ACTIONS.FASTER,
  SING_ACTIONS.SLOWER,
]);
const REPEAT_COOLDOWN_MS = 120;
const PRESS_COOLDOWN_MS = 300;

/** What a key press does in sing mode, or null. */
export function getSingAction({ key, ctrlKey, altKey, metaKey }) {
  if (ctrlKey || altKey || metaKey) return null;
  return KEY_ACTIONS.get(key.length === 1 ? key.toLowerCase() : key) ?? null;
}

/**
 * Filters out key bounces: tells whether to run an action at `time` (ms),
 * given `repeat` (the key is being held down).
 */
export function createActionGate() {
  let last = { action: null, time: -Infinity };
  return (action, time, repeat = false) => {
    const repeatable = REPEATABLE.has(action);
    if (repeat && !repeatable) return false;
    const cooldown = repeatable ? REPEAT_COOLDOWN_MS : PRESS_COOLDOWN_MS;
    if (action === last.action && time - last.time < cooldown) return false;
    last = { action, time };
    return true;
  };
}

/** Where each section starts, counting the lines of the whole hymn. */
function getSectionStarts(sections) {
  let line = 0;
  return sections.map((section) => {
    const start = line;
    line += section.lines.length;
    return start;
  });
}

/** The first line of a section, counting the lines of the whole hymn; -1 if it is not there. */
export function findSectionLine(sections, sectionId) {
  const index = sections.findIndex(({ id }) => id === sectionId);
  return index < 0 ? -1 : getSectionStarts(sections)[index];
}

/** The first line of the next (1) or previous (-1) section, or null at the ends. */
export function findAdjacentSectionLine(sections, line, direction) {
  const starts = getSectionStarts(sections);
  const current = starts.findLastIndex((start) => start <= line);
  return starts[current + direction] ?? null;
}

/** Where the next chorus starts, or the last one when there are none ahead; null without a chorus. */
export function findChorusLine(sections, line) {
  const choruses = sections
    .flatMap((section) => section.lines)
    .flatMap(({ startsChorus }, index) => (startsChorus ? [index] : []));
  return choruses.find((start) => start > line) ?? choruses.at(-1) ?? null;
}
