import { useEffect } from 'react';

/**
 * Keeps `--progress` (0 to 1) on the element in `ref` in step with how far
 * the page is scrolled. Written straight to the style, without re-rendering.
 */
export function useScrollProgress(ref) {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const scroller = document.scrollingElement;
      const range = scroller.scrollHeight - scroller.clientHeight;
      const progress = range > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / range)) : 0;
      ref.current?.style.setProperty('--progress', String(progress));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [ref]);
}
