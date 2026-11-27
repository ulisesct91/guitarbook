import { useCallback, useEffect, useState } from 'react';

/**
 * Distraction-free practice view. Uses the Fullscreen API when available and
 * always applies a CSS focus mode as well, because iPhone Safari cannot make
 * regular elements fullscreen.
 */
export function useFocusMode(elementRef) {
  const [focused, setFocused] = useState(false);

  const enter = useCallback(() => {
    setFocused(true);
    const element = elementRef.current;
    if (element?.requestFullscreen && !document.fullscreenElement) {
      element.requestFullscreen().catch(() => {
        // Denied or unsupported: the CSS focus mode still applies.
      });
    }
  }, [elementRef]);

  const exit = useCallback(() => {
    setFocused(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    if (!focused) return undefined;
    // Leaving native fullscreen (Escape, system gesture) also leaves focus mode.
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setFocused(false);
    };
    const onKeyDown = (event) => {
      // Escape inside an open dialog only closes the dialog.
      if (document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape' && !document.fullscreenElement) setFocused(false);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [focused]);

  useEffect(
    () => () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
    [],
  );

  return { focused, enter, exit };
}
