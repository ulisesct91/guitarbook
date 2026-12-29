import { useEffect, useEffectEvent } from 'react';

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/**
 * Calls onManualScroll when the user scrolls by hand (wheel, touch or keys)
 * while automatic scrolling is active. Listens to the gestures, not to
 * `scroll`, because the automatic scrolling fires scroll events too.
 */
export function useManualScrollPause({ active, onManualScroll }) {
  const pause = useEffectEvent(onManualScroll);

  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event) => {
      if (!SCROLL_KEYS.has(event.key)) return;
      // Space or arrows on a button or field belong to that control.
      if (event.target instanceof Element && event.target.closest('button, input, select, textarea, a')) return;
      pause();
    };
    const onGesture = () => pause();

    window.addEventListener('wheel', onGesture, { passive: true });
    window.addEventListener('touchmove', onGesture, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onGesture);
      window.removeEventListener('touchmove', onGesture);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active]);
}
