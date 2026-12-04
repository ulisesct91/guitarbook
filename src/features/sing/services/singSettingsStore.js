import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getLocalStorage } from '../../../utils/browserStorage.js';
import { FONT_SIZE, SCROLL_SPEED } from '../../practice/utils/practiceSettings.js';

export const SING_THEMES = Object.freeze({ DARK: 'dark', LIGHT: 'light' });

const clampSpeed = (speed) => Math.min(SCROLL_SPEED.MAX, Math.max(SCROLL_SPEED.MIN, speed));

/**
 * Sing mode settings, the same for every hymn and kept per device: a phone
 * and the projector computer need different sizes, speeds and light.
 */
export const useSingSettings = create(
  persist(
    (set) => ({
      fontSize: FONT_SIZE.DEFAULT,
      scrollSpeed: SCROLL_SPEED.DEFAULT,
      theme: SING_THEMES.DARK,
      setFontSize: (fontSize) => set({ fontSize }),
      changeScrollSpeed: (step) => set((state) => ({ scrollSpeed: clampSpeed(state.scrollSpeed + step) })),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === SING_THEMES.DARK ? SING_THEMES.LIGHT : SING_THEMES.DARK })),
    }),
    {
      name: 'guitarbook:sing-settings',
      storage: createJSONStorage(getLocalStorage),
      partialize: ({ fontSize, scrollSpeed, theme }) => ({ fontSize, scrollSpeed, theme }),
    },
  ),
);
