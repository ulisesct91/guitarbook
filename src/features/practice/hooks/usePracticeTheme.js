import { useEffect, useSyncExternalStore } from 'react';
import { PRACTICE_THEMES, resolveScreenTheme, useAppearanceStore } from '../../../store/appearanceStore.js';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');
const subscribeToSystemTheme = (onChange) => {
  const query = darkQuery();
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * The practice screen can have its own light or dark look, whatever the app
 * theme is ("Modo práctica" in Ajustes, or the sun / moon button while
 * practising). Marks the screen as open (the app applies the theme) and
 * returns whether it is dark and a toggle.
 */
export function usePracticeTheme() {
  const theme = useAppearanceStore((state) => state.theme);
  const practiceTheme = useAppearanceStore((state) => state.practiceTheme);
  const setPracticeTheme = useAppearanceStore((state) => state.setPracticeTheme);
  const setPracticeOpen = useAppearanceStore((state) => state.setPracticeOpen);
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, () => darkQuery().matches, () => false);

  useEffect(() => {
    setPracticeOpen(true);
    return () => setPracticeOpen(false);
  }, [setPracticeOpen]);

  const dark = resolveScreenTheme({ theme, practiceTheme, practiceOpen: true }, systemDark) === 'dark';
  const toggle = () => setPracticeTheme(dark ? PRACTICE_THEMES.LIGHT : PRACTICE_THEMES.DARK);
  return { dark, toggle };
}
