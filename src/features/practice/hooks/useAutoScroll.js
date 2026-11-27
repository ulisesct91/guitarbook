import { useEffect, useEffectEvent } from 'react';

/**
 * Scrolls `getScroller()` at a steady speed while active. Fractional pixels
 * are accumulated because browsers round scrollTop to whole pixels. Manual
 * scrolling keeps working: each frame scrolls relative to the current position.
 * Calls onEnd when the bottom is reached.
 */
export function useAutoScroll({ active, pixelsPerSecond, getScroller, onEnd }) {
  const getTarget = useEffectEvent(getScroller);
  const reachEnd = useEffectEvent(onEnd);

  useEffect(() => {
    if (!active) return undefined;
    let frame = 0;
    let previous = null;
    let carry = 0;

    const step = (time) => {
      const scroller = getTarget();
      if (previous !== null && scroller) {
        carry += (pixelsPerSecond * (time - previous)) / 1000;
        const whole = Math.floor(carry);
        if (whole > 0) {
          carry -= whole;
          scroller.scrollTop += whole;
        }
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1) {
          reachEnd();
          return;
        }
      }
      previous = time;
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [active, pixelsPerSecond]);
}
