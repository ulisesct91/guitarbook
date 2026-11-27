import { describe, expect, it } from 'vitest';
import { parseLyricsText, parseSectionHeader, serializeSections } from './lyricsText.js';

describe('parseSectionHeader', () => {
  it.each([
    ['Coro', { type: 'chorus', name: null }],
    ['coro', { type: 'chorus', name: null }],
    ['Estribillo', { type: 'chorus', name: 'Estribillo' }],
    ['Chorus', { type: 'chorus', name: 'Chorus' }],
    ['Coro final', { type: 'chorus', name: 'Coro final' }],
    ['Estrofa', { type: 'verse', name: null }],
    ['Estrofa 2', { type: 'verse', name: 'Estrofa 2' }],
    ['Pre-coro', { type: 'pre-chorus', name: null }],
    ['Pre Chorus', { type: 'pre-chorus', name: 'Pre Chorus' }],
    ['Introducción', { type: 'intro', name: 'Introducción' }],
    ['Puente', { type: 'bridge', name: null }],
    ['Solo', { type: 'instrumental', name: 'Solo' }],
    ['Final', { type: 'outro', name: null }],
    ['Rap', { type: 'custom', name: 'Rap' }],
    ['Corazón', { type: 'custom', name: 'Corazón' }],
  ])('[%s]', (label, expected) => {
    expect(parseSectionHeader(label)).toEqual(expected);
  });
});

describe('parseLyricsText', () => {
  it('splits blocks separated by blank lines into verses', () => {
    const sections = parseLyricsText('Linea uno\nLinea dos\n\n\nLinea tres\n');
    expect(sections).toEqual([
      { type: 'verse', name: null, lines: [{ lyrics: 'Linea uno' }, { lyrics: 'Linea dos' }] },
      { type: 'verse', name: null, lines: [{ lyrics: 'Linea tres' }] },
    ]);
  });

  it('uses header lines to type sections, even without blank lines', () => {
    const sections = parseLyricsText('[Estrofa]\nHola\n[Coro]\nAdios\nOtra vez');
    expect(sections.map((section) => section.type)).toEqual(['verse', 'chorus']);
    expect(sections[1].lines).toEqual([{ lyrics: 'Adios' }, { lyrics: 'Otra vez' }]);
  });

  it('gives empty headed sections one empty line for chords', () => {
    expect(parseLyricsText('[Intro]\n\n[Coro]\nLa la')[0]).toEqual({ type: 'intro', name: null, lines: [{ lyrics: '' }] });
  });

  it('normalizes line endings and trailing spaces, keeping leading spaces', () => {
    expect(parseLyricsText('  Hola   \r\nMundo\t\r\n')[0].lines).toEqual([{ lyrics: '  Hola' }, { lyrics: 'Mundo' }]);
  });

  it('returns no sections for empty text', () => {
    expect(parseLyricsText('')).toEqual([]);
    expect(parseLyricsText('\n  \n')).toEqual([]);
  });
});

describe('serializeSections', () => {
  it('round-trips through parseLyricsText', () => {
    const text = '[Intro]\n\n[Estrofa]\nHola amor\nComo estas\n\n[Coro final]\nLa la la\n\n[Rap]\nYo yo';
    expect(serializeSections(parseLyricsText(text))).toBe(text);
  });

  it('writes a header for every section', () => {
    expect(serializeSections(parseLyricsText('Uno\n\nDos'))).toBe('[Estrofa]\nUno\n\n[Estrofa]\nDos');
  });
});
