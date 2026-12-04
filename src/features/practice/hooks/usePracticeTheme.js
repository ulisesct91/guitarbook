import { useEffect, useSyncExternalStore } from 'react';
import { PRACTICE_THEMES, resolveTheme, useAppearanceStore } from '../../../store/appearanceStore.js';

const THEME_COLORS = { light: '#f6f3ea', dark: '#121814' };
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');
const subscribeToSystemTheme = (onChange) => {
  const query = darkQuery();
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * The practice screen can have its own light or dark look, whatever the app
 * theme is ("Modo práctica" in Ajustes, or the sun / moon button while
 * practising). Returns whether it is dark and a toggle.
 */
export function usePracticeTheme() {
  const practiceTheme = useAppearanceStore((state) => state.practiceTheme);
  const appTheme = useAppearanceStore((state) => state.theme);
  const setPracticeTheme = useAppearanceStore((state) => state.setPracticeTheme);
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, () => darkQuery().matches, () => false);
  const resolved = practiceTheme === PRACTICE_THEMES.APP ? resolveTheme(appTheme, systemDark) : practiceTheme;

  useEffect(() => {
    if (practiceTheme === PRACTICE_THEMES.APP) return undefined;
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const previousTheme = root.dataset.theme;
    const previousColor = meta?.getAttribute('content');
    root.dataset.theme = practiceTheme;
    root.classList.toggle('theme-dark', practiceTheme === PRACTICE_THEMES.DARK);
    meta?.setAttribute('content', THEME_COLORS[practiceTheme]);
    return () => {
      root.classList.remove('theme-dark');
      if (previousTheme) root.dataset.theme = previousTheme;
      if (previousColor) meta?.setAttribute('content', previousColor);
    };
  }, [practiceTheme]);

  const dark = resolved === 'dark';
  const toggle = () => setPracticeTheme(dark ? PRACTICE_THEMES.LIGHT : PRACTICE_THEMES.DARK);
  return { dark, toggle };
}
