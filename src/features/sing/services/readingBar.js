import { GLIDE_SECONDS, findNearestLine, getLineSeconds } from '../utils/singPacing.js';

// Farther than this from where the bar left the page, someone else moved it.
const FOREIGN_SCROLL_PX = 3;
// A resize this soon after a scroll by hand comes with it (a phone's address
// bar hiding), and moving the page then would fight the finger.
const HAND_SCROLL_MS = 250;
const SCROLL_KEYS = new Set(['Home', 'End']);

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function readLines(container) {
  const elements = [...container.querySelectorAll('.sing-lyrics__line')];
  return elements.map((element, index) => ({
    element,
    id: element.dataset.lineId,
    characters: element.textContent.length,
    endsSection: elements[index + 1]?.parentElement !== element.parentElement,
  }));
}

/**
 * The only one that scrolls the lyrics in sing mode. It always knows the line
 * on the reading bar, playing or not, and:
 *
 * - makes the bar as tall as the line, which may wrap into several rows;
 * - while playing, stays on each line for as long as it takes to sing it and
 *   glides to the next one;
 * - when the layout changes (text size, screen, fullscreen), keeps that line
 *   where it was. Positions are read from the page, never remembered;
 * - when the page is scrolled by anyone else (wheel, finger, keys, dragging
 *   the scroll bar), stops playing and takes the line now nearest to the bar.
 */
export function createReadingBar({ lyrics, bar, initialLineId = null, getSpeed, onEnd, onManualScroll, onLineChange }) {
  let lines = readLines(lyrics);
  let index = 0;
  // How far the bar is from the top of its line after a scroll by hand, in rows of text.
  let offset = 0;
  let playing = false;
  let finished = false;
  let leadIn = false;
  let sungShare = 0;
  let glide = null;
  let previousTime = null;
  let frame = 0;
  let expectedScroll = 0;
  let layout = '';
  let handScrollTime = -Infinity;

  const getBarTop = () => bar.getBoundingClientRect().top;
  const getBox = () => lines[index].element.getBoundingClientRect();
  const getRowHeight = () => parseFloat(getComputedStyle(lines[index].element).lineHeight);
  /** On a line, as tall as it; between lines, one row (the height in the styles). */
  const fitBar = (height = getBox().height) => {
    bar.style.height = offset === 0 ? `${height}px` : '';
  };
  const readLayout = () =>
    [window.innerWidth, window.innerHeight, document.body.scrollHeight, lyrics.offsetWidth, lyrics.offsetHeight].join();

  const scrollTo = (top) => {
    window.scrollTo({ top, behavior: 'instant' });
    expectedScroll = window.scrollY;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(step);
  };

  const moveTo = (next) => {
    index = next;
    offset = 0;
    sungShare = 0;
    finished = false;
    glide = { from: window.scrollY, fromHeight: bar.offsetHeight, seconds: 0 };
    onLineChange(lines[index].id);
    schedule();
  };

  /** Takes the line nearest to the bar, wherever the page is now. */
  const takeNearestLine = () => {
    const barTop = getBarTop();
    const rowHeight = getRowHeight();
    const previous = index;
    index = findNearestLine(lines.map(({ element }) => element.getBoundingClientRect()), barTop + rowHeight / 2);
    offset = (barTop - getBox().top) / rowHeight;
    fitBar();
    expectedScroll = window.scrollY;
    if (index !== previous) onLineChange(lines[index].id);
  };

  /** Puts the same words back in their place after the layout changed. */
  const keepPlace = () => {
    const atStart = !playing && index === 0 && expectedScroll <= 1;
    const currentId = lines[index].id;
    lines = readLines(lyrics);
    const sameLine = lines.findIndex(({ id }) => id === currentId);
    // If it was deleted, the line now in its place.
    index = sameLine >= 0 ? sameLine : Math.min(index, lines.length - 1);
    if (!glide) fitBar();
    layout = readLayout();
    if (performance.now() - handScrollTime < HAND_SCROLL_MS) {
      takeNearestLine();
    } else if (atStart) {
      // Not started: the controls and the title stay in view.
      expectedScroll = window.scrollY;
    } else if (!glide) {
      const distance = getBox().top - getBarTop() + offset * getRowHeight();
      if (Math.abs(distance) >= 0.5) scrollTo(window.scrollY + distance);
      else expectedScroll = window.scrollY;
    }
  };

  const onLayoutChange = () => {
    if (readLayout() !== layout) keepPlace();
  };

  const stopByHand = () => {
    glide = null;
    finished = false;
    if (!playing) return;
    playing = false;
    onManualScroll();
  };
  const onGesture = () => {
    handScrollTime = performance.now();
    stopByHand();
  };
  const onKeyDown = (event) => {
    if (SCROLL_KEYS.has(event.key) && !event.defaultPrevented) stopByHand();
  };
  const onScroll = () => {
    if (Math.abs(window.scrollY - expectedScroll) <= FOREIGN_SCROLL_PX) return;
    // The browser moves the page itself when it gets shorter.
    if (readLayout() !== layout) {
      keepPlace();
      return;
    }
    handScrollTime = performance.now();
    stopByHand();
    takeNearestLine();
  };

  function step(time) {
    frame = 0;
    const elapsed = previousTime === null ? 0 : (time - previousTime) / 1000;
    previousTime = time;
    if (glide) {
      glide.seconds += elapsed;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const progress = reduceMotion ? 1 : Math.min(1, glide.seconds / GLIDE_SECONDS);
      const eased = easeInOut(progress);
      const { top, height } = getBox();
      const target = window.scrollY + top - getBarTop();
      scrollTo(glide.from + (target - glide.from) * eased);
      fitBar(glide.fromHeight + (height - glide.fromHeight) * eased);
      if (progress === 1) glide = null;
    }
    if (playing) {
      // A share, not seconds, so a new speed applies to the rest of the line.
      sungShare += elapsed / getLineSeconds(lines[index], getSpeed(), { leadIn });
      if (sungShare >= 1) {
        leadIn = false;
        if (index < lines.length - 1) {
          moveTo(index + 1);
        } else {
          playing = false;
          finished = true;
          onEnd();
        }
      }
    }
    if (playing || glide) schedule();
    else previousTime = null;
  }

  layout = readLayout();
  index = Math.max(0, lines.findIndex(({ id }) => id === initialLineId));
  scrollTo(index > 0 ? window.scrollY + getBox().top - getBarTop() : 0);
  fitBar();

  const observer = new ResizeObserver(onLayoutChange);
  observer.observe(lyrics);
  observer.observe(document.body);
  window.addEventListener('resize', onLayoutChange);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('wheel', onGesture, { passive: true });
  window.addEventListener('touchmove', onGesture, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  return {
    /** Goes on from the line on the bar; from the first one after reaching the end. */
    play() {
      playing = true;
      leadIn = true;
      moveTo(finished ? 0 : index);
    },
    pause() {
      playing = false;
    },
    /** Goes to a line, by its position in the hymn; playing goes on from there. */
    goToLine(line) {
      if (lines[line]) moveTo(line);
    },
    /** The line on the bar, by its position in the hymn. */
    getLine: () => index,
    /** The next (1) or previous (-1) line, or the nearest one when the bar is not on its start. */
    goToNextLine(direction) {
      const isAhead = Math.abs(offset) > 0.5 && Math.sign(offset) === -direction;
      moveTo(Math.min(lines.length - 1, Math.max(0, index + (isAhead ? 0 : direction))));
    },
    /** The words changed (edited on another device). */
    refresh: keepPlace,
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', onLayoutChange);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onGesture);
      window.removeEventListener('touchmove', onGesture);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
