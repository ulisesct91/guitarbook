import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { GLIDE_SECONDS, findNearestRow, findSameRow, getRowSeconds } from '../utils/singPacing.js';

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * The rows of sung text as laid out on screen, with their position in the
 * page. A line that wraps gives several rows; section names give none.
 */
function measureRows(container) {
  const all = [...container.querySelectorAll('.sing-lyrics__line')];
  const sung = all.filter((element) => element.dataset.cue === undefined);
  const lines = sung.length > 0 ? sung : all;
  return lines.flatMap((element, line) => {
    const box = element.getBoundingClientRect();
    const count = Math.max(1, Math.round(box.height / parseFloat(getComputedStyle(element).lineHeight)));
    const endsSection = lines[line + 1]?.parentElement !== element.parentElement;
    return Array.from({ length: count }, (_, rowInLine) => ({
      line,
      rowInLine,
      top: box.top + window.scrollY + (rowInLine * box.height) / count,
      characters: element.textContent.length / count,
      endsSection: endsSection && rowInLine === count - 1,
    }));
  });
}

/**
 * Automatic scrolling for sing mode: the reading bar stays on each row for
 * as long as it takes to sing it and then glides to the next one, passing
 * over section names and gaps. Starts on the row nearest to the bar; after
 * reaching the end it starts again from the first one.
 *
 * Returns `restart()`, to continue from where the page is after a jump.
 */
export function useLineScroll({ active, speed, lyricsRef, barRef, onEnd }) {
  const reachEnd = useEffectEvent(onEnd);
  const getSeconds = useEffectEvent((row, options) => getRowSeconds(row, speed, options));
  const relocate = useRef(null);
  const finished = useRef(false);

  useEffect(() => {
    if (!active) return undefined;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const barTop = () => barRef.current.getBoundingClientRect().top;
    let rows = [];
    let index = 0;
    let leadIn = true;
    let sungShare = 0;
    let glide = null;
    let previous = null;
    let frame = 0;

    const moveTo = (next) => {
      index = next;
      sungShare = 0;
      glide = { from: window.scrollY, seconds: 0 };
    };
    const locate = () => {
      rows = measureRows(lyricsRef.current);
      const nearest = findNearestRow(rows, window.scrollY + barTop());
      leadIn = true;
      moveTo(finished.current && nearest === rows.length - 1 ? 0 : nearest);
      finished.current = false;
    };

    const step = (time) => {
      const elapsed = previous === null ? 0 : (time - previous) / 1000;
      previous = time;
      if (glide) {
        glide.seconds += elapsed;
        const progress = reduceMotion ? 1 : Math.min(1, glide.seconds / GLIDE_SECONDS);
        const target = rows[index].top - barTop();
        window.scrollTo({ top: glide.from + (target - glide.from) * easeInOut(progress), behavior: 'instant' });
        if (progress === 1) glide = null;
      }
      // A share, not seconds, so a new speed applies to the rest of the row.
      sungShare += elapsed / getSeconds(rows[index], { leadIn });
      if (sungShare >= 1) {
        if (index === rows.length - 1) {
          finished.current = true;
          reachEnd();
          return;
        }
        leadIn = false;
        moveTo(index + 1);
      }
      frame = requestAnimationFrame(step);
    };

    locate();
    relocate.current = locate;
    // Another text size or screen width: stay on the same words.
    let firstCall = true;
    const observer = new ResizeObserver(() => {
      if (firstCall) {
        firstCall = false;
        return;
      }
      const current = rows[index];
      rows = measureRows(lyricsRef.current);
      index = findSameRow(rows, current);
      glide = null;
      window.scrollTo({ top: rows[index].top - barTop(), behavior: 'instant' });
    });
    observer.observe(lyricsRef.current);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      relocate.current = null;
    };
  }, [active, lyricsRef, barRef]);

  return useCallback(() => {
    finished.current = false;
    relocate.current?.();
  }, []);
}
