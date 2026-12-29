import { SCROLL_SPEED } from '../../practice/utils/practiceSettings.js';

/** Moving from one line to the next; it is part of the next line's time. */
export const GLIDE_SECONDS = 0.45;

// Seconds at 1.0×. A typical hymn line (27 characters, about 11 syllables)
// takes some 5 seconds, and longer lines take proportionally longer.
const SECONDS_PER_LINE = 1;
const SECONDS_PER_CHARACTER = 0.14;
const MIN_LINE_SECONDS = 2;
// A breath between sections, and time to come in after pressing play.
const SECTION_PAUSE_SECONDS = 1;
const LEAD_IN_SECONDS = 1;

/** How long the reading bar stays on a line, in seconds, however it wraps. */
export function getLineSeconds({ characters, endsSection = false }, speed, { leadIn = false } = {}) {
  const singing = Math.max(MIN_LINE_SECONDS, SECONDS_PER_LINE + characters * SECONDS_PER_CHARACTER);
  const pause = (endsSection ? SECTION_PAUSE_SECONDS : 0) + (leadIn ? LEAD_IN_SECONDS : 0);
  return ((singing + pause) * SCROLL_SPEED.DEFAULT) / speed;
}

/** The index of the line at a height of the page, or of the closest one. */
export function findNearestLine(boxes, height) {
  const distances = boxes.map(({ top, bottom }) => Math.max(top - height, height - bottom, 0));
  return distances.indexOf(Math.min(...distances));
}
