import { describe, expect, it } from 'vitest';
import { describeSingSections, formatScrollSpeed, isPartName } from './singSections.js';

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

describe('part names typed among the lyrics', () => {
  it.each(['CORO', 'Coro:', '(Coro)', '2', '3.', 'Estrofa 2', 'Pre-coro'])('takes "%s" as a name', (text) => {
    expect(isPartName(text)).toBe(true);
  });

  it.each(['Coro de ángeles', 'Santo', '3 veces santo', '¡Aleluya!', 'Final feliz'])('takes "%s" as lyrics', (text) => {
    expect(isPartName(text)).toBe(false);
  });

  it('leaves them out, keeping the parts apart', () => {
    const [result] = describeSingSections([section('a', 'verse', null, ['1', 'uno', 'CORO', 'dos', 'tres'])]);
    expect(result.lines.map((l) => [l.lyrics, l.startsPart])).toEqual([
      ['uno', false],
      ['dos', true],
      ['tres', false],
    ]);
  });

  it('leaves out a section with nothing else, also when numbering verses', () => {
    const result = describeSingSections([
      section('a', 'verse'),
      section('b', 'verse', null, ['CORO']),
      section('c', 'verse'),
    ]);
    expect(result.map(({ id, number }) => [id, number])).toEqual([
      ['a', '1'],
      ['c', '2'],
    ]);
  });
});

describe('where a chorus starts', () => {
  const chorusStarts = (sections) =>
    describeSingSections(sections).flatMap((s) => s.lines.filter((l) => l.startsChorus).map((l) => l.lyrics));

  it('marks the first line of a chorus section', () => {
    expect(chorusStarts([section('a', 'verse', null, ['uno']), section('b', 'chorus', null, ['', 'dos', 'tres'])])).toEqual(['dos']);
  });

  it('marks the words after a typed "CORO", but not after "Pre-coro" or a number', () => {
    expect(chorusStarts([section('a', 'verse', null, ['1', 'uno', 'CORO:', 'dos', 'Pre-coro', 'tres'])])).toEqual(['dos']);
  });
});

describe('formatScrollSpeed', () => {
  it('shows the speed relative to the default level', () => {
    expect(formatScrollSpeed(3)).toBe('1.0×');
    expect(formatScrollSpeed(6)).toBe('2.0×');
    expect(formatScrollSpeed(1)).toBe('0.3×');
  });
});
