import { describe, expect, it } from 'vitest';
import { describeSingSections, formatScrollSpeed } from './singSections.js';

const line = (lyrics) => ({ id: lyrics, lyrics });
const section = (id, type, name = null, lyrics = ['letra']) => ({ id, type, name, lines: lyrics.map(line) });

describe('describeSingSections', () => {
  it('numbers unnamed verses when there are several', () => {
    const result = describeSingSections([section('a', 'verse'), section('b', 'chorus'), section('c', 'verse')]);
    expect(result.map(({ label, number }) => [label, number])).toEqual([
      ['Estrofa', '1'],
      ['Coro', null],
      ['Estrofa', '2'],
    ]);
  });

  it('does not number a single verse', () => {
    expect(describeSingSections([section('a', 'verse')])[0]).toMatchObject({ label: 'Estrofa', number: null });
  });

  it('splits the number written in a section name', () => {
    const result = describeSingSections([section('a', 'verse', 'Estrofa 3'), section('b', 'verse')]);
    expect(result.map(({ label, number }) => [label, number])).toEqual([
      ['Estrofa', '3'],
      ['Estrofa', null],
    ]);
  });

  it('leaves out sections and lines without words', () => {
    const result = describeSingSections([section('a', 'intro', null, ['  ']), section('b', 'chorus', null, ['uno', ''])]);
    expect(result).toHaveLength(1);
    expect(result[0].lines.map((l) => l.lyrics)).toEqual(['uno']);
  });
});

describe('formatScrollSpeed', () => {
  it('shows the speed relative to the default level', () => {
    expect(formatScrollSpeed(3)).toBe('1.0×');
    expect(formatScrollSpeed(6)).toBe('2.0×');
    expect(formatScrollSpeed(1)).toBe('0.3×');
  });
});
