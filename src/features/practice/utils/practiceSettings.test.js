import { describe, expect, it } from 'vitest';
import {
  describeSongKeys,
  FONT_SIZE,
  formatSemitones,
  getPracticeKey,
  normalizePreferenceChanges,
  scrollPixelsPerSecond,
  stepFontSize,
} from './practiceSettings.js';

describe('practice settings', () => {
  it('steps font size within limits', () => {
    expect(stepFontSize(100, 1)).toBe(110);
    expect(stepFontSize(100, -1)).toBe(90);
    expect(stepFontSize(FONT_SIZE.MAX, 1)).toBe(FONT_SIZE.MAX);
    expect(stepFontSize(FONT_SIZE.MIN, -1)).toBe(FONT_SIZE.MIN);
  });

  it('scales scroll speed with level and text size', () => {
    expect(scrollPixelsPerSecond(3)).toBe(12);
    expect(scrollPixelsPerSecond(3, 200)).toBe(24);
    expect(scrollPixelsPerSecond(10)).toBe(40);
  });

  it('computes the practice key, respecting forced notation', () => {
    expect(getPracticeKey('G', 2)).toBe('A');
    expect(getPracticeKey('G', 3)).toBe('Bb');
    expect(getPracticeKey('G', 3, 'sharps')).toBe('A#');
    expect(getPracticeKey('Em', -1)).toBe('Ebm');
    expect(getPracticeKey('Em', -1, 'sharps')).toBe('D#m');
    expect(getPracticeKey(null, 2)).toBeNull();
    expect(getPracticeKey('H', 2)).toBeNull();
  });

  it('formats semitone offsets', () => {
    expect(formatSemitones(0)).toBe('0');
    expect(formatSemitones(2)).toBe('+2');
    expect(formatSemitones(-3)).toBe('−3');
  });

  it('normalizes transposition into one octave', () => {
    expect(normalizePreferenceChanges({ transpose_semitones: 11 })).toEqual({ transpose_semitones: -1 });
  });
});

describe('describeSongKeys', () => {
  it('shows only the original key when not transposed', () => {
    expect(describeSongKeys('G')).toEqual({ original: 'G', current: null });
  });

  it('adds the practice key when transposed', () => {
    expect(describeSongKeys('Em', { transpose_semitones: 2, notation: 'auto' })).toEqual({ original: 'Em', current: 'F#m' });
  });

  it('has no keys for songs without a valid key', () => {
    expect(describeSongKeys('', { transpose_semitones: 3, notation: 'auto' })).toEqual({ original: null, current: null });
  });
});
