import { describe, expect, it } from 'vitest';
import { PRACTICE_THEMES, THEMES, resolveScreenTheme } from './appearanceStore.js';

describe('resolveScreenTheme', () => {
  it('uses the app theme outside the practice screen', () => {
    expect(resolveScreenTheme({ theme: THEMES.LIGHT, practiceTheme: PRACTICE_THEMES.DARK, practiceOpen: false }, false)).toBe('light');
    expect(resolveScreenTheme({ theme: THEMES.SYSTEM, practiceTheme: PRACTICE_THEMES.LIGHT, practiceOpen: false }, true)).toBe('dark');
  });

  it('uses the practice theme while practising, also against a dark app', () => {
    expect(resolveScreenTheme({ theme: THEMES.LIGHT, practiceTheme: PRACTICE_THEMES.DARK, practiceOpen: true }, false)).toBe('dark');
    expect(resolveScreenTheme({ theme: THEMES.DARK, practiceTheme: PRACTICE_THEMES.LIGHT, practiceOpen: true }, true)).toBe('light');
  });

  it('follows the app when practice is set to match it', () => {
    expect(resolveScreenTheme({ theme: THEMES.SYSTEM, practiceTheme: PRACTICE_THEMES.APP, practiceOpen: true }, true)).toBe('dark');
  });
});
