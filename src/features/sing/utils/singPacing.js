import { SCROLL_SPEED } from '../../practice/utils/practiceSettings.js';

/** Moving from one row to the next; it is part of the next row's time. */
export const GLIDE_SECONDS = 0.45;

// Seconds at 1.0×. A typical hymn line (27 characters, about 11 syllables)
// takes some 5 seconds, and longer lines take proportionally longer.
const SECONDS_PER_ROW = 1;
const SECONDS_PER_CHARACTER = 0.14;
const MIN_ROW_SECONDS = 2;
// A breath between sections, and time to come in after pressing play.
const SECTION_PAUSE_SECONDS = 1;
const LEAD_IN_SECONDS = 1;

const CUE_LINE = /^(?:(?:pre-?\s?)?coro|estribillo|estrofa|verso|puente|intro|final)?\s*\d*$/;

/** Whether a line is sung: "CORO", "2." or "(Estrofa 3)" typed among the lyrics are only cues. */
export function isSungLine(lyrics) {
  const text = lyrics
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
  return !CUE_LINE.test(text);
}

/** How long the reading bar stays on a row, in seconds. */
export function getRowSeconds({ characters, endsSection = false }, speed, { leadIn = false } = {}) {
  const singing = Math.max(MIN_ROW_SECONDS, SECONDS_PER_ROW + characters * SECONDS_PER_CHARACTER);
  const pause = (endsSection ? SECTION_PAUSE_SECONDS : 0) + (leadIn ? LEAD_IN_SECONDS : 0);
  return ((singing + pause) * SCROLL_SPEED.DEFAULT) / speed;
}

/** The row closest to the reading bar, given the bar's position in the page. */
export function findNearestRow(rows, barTop) {
  let nearest = 0;
  rows.forEach((row, index) => {
    if (Math.abs(row.top - barTop) < Math.abs(rows[nearest].top - barTop)) nearest = index;
  });
  return nearest;
}

/** The same row after the text was laid out again (another size or screen width). */
export function findSameRow(rows, previous) {
  const index = rows.findLastIndex((row) => row.line === previous.line && row.rowInLine <= previous.rowInLine);
  return Math.max(0, index);
}
