import { useEffect, useEffectEvent, useRef } from 'react';
import { createReadingBar } from '../services/readingBar.js';
import { loadSingPlace, saveSingPlace } from '../services/singPlace.js';

/**
 * Connects the reading bar (see createReadingBar) to the hymn on screen.
 * Returns a ref to it, null while there are no lyrics.
 */
export function useReadingBar({ sections, playing, speed, lyricsRef, barRef, entry, songId, onEnd, onManualScroll }) {
  const readingBar = useRef(null);
  const getSpeed = useEffectEvent(() => speed);
  const reachEnd = useEffectEvent(onEnd);
  const scrollByHand = useEffectEvent(onManualScroll);
  const hasLyrics = sections.length > 0;

  useEffect(() => {
    if (!hasLyrics) return undefined;
    // The browser would move the page after a reload, on top of our own place.
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    readingBar.current = createReadingBar({
      lyrics: lyricsRef.current,
      bar: barRef.current,
      initialLineId: loadSingPlace({ entry, songId }),
      getSpeed: () => getSpeed(),
      onEnd: () => reachEnd(),
      onManualScroll: () => scrollByHand(),
      onLineChange: (lineId) => saveSingPlace({ entry, songId, lineId }),
    });
    return () => {
      readingBar.current.destroy();
      readingBar.current = null;
      window.history.scrollRestoration = previousRestoration;
    };
  }, [hasLyrics, entry, songId, lyricsRef, barRef]);

  useEffect(() => {
    readingBar.current?.refresh();
  }, [sections]);

  useEffect(() => {
    if (playing) readingBar.current?.play();
    else readingBar.current?.pause();
  }, [playing]);

  return readingBar;
}
