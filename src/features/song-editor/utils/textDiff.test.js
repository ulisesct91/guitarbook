import { describe, expect, it } from 'vitest';
import { alignCharacters, alignSequences, lineSimilarity, pairLines } from './textDiff.js';

describe('alignSequences', () => {
  it('maps identical sequences one to one', () => {
    expect(alignSequences([1, 2, 3], [1, 2, 3])).toEqual([0, 1, 2]);
  });

  it('marks removed items with -1', () => {
    expect(alignSequences(['a', 'b', 'c'], ['a', 'c'])).toEqual([0, -1, 1]);
  });

  it('follows insertions', () => {
    expect(alignSequences(['a', 'c'], ['a', 'b', 'c'])).toEqual([0, 2]);
  });

  it('handles empty sequences', () => {
    expect(alignSequences([], ['a'])).toEqual([]);
    expect(alignSequences(['a'], [])).toEqual([-1]);
  });
});

describe('alignCharacters', () => {
  it('tracks characters through edits in the middle of a line', () => {
    const mapping = alignCharacters('te quiero amor', 'yo te quiero mucho amor');
    // "amor" started at 10 and now starts at 19.
    expect(mapping.slice(10, 14)).toEqual([19, 20, 21, 22]);
    // "te" started at 0 and now starts at 3.
    expect(mapping.slice(0, 2)).toEqual([3, 4]);
  });

  it('handles long lines efficiently', () => {
    const base = 'la '.repeat(1000);
    const mapping = alignCharacters(base, `X${base}Y`);
    expect(mapping[0]).toBe(1);
    expect(mapping.at(-1)).toBe(base.length);
  });
});

describe('lineSimilarity', () => {
  it('scores shared characters between 0 and 1', () => {
    expect(lineSimilarity('hola mundo', 'hola mundo')).toBe(1);
    expect(lineSimilarity('', 'hola')).toBe(0);
    expect(lineSimilarity('hola mundo cruel', 'hola hola mundo cruel')).toBeGreaterThan(0.8);
    expect(lineSimilarity('hola mundo', 'xyz')).toBe(0);
  });
});

describe('pairLines', () => {
  it('matches identical lines and pairs edited ones', () => {
    const { newToOld, removed } = pairLines(
      ['intro', 'te quiero amor', 'coro', 'final'],
      ['intro', 'te quiero mucho amor', 'coro', 'final'],
    );
    expect(newToOld).toEqual([0, 1, 2, 3]);
    expect(removed).toEqual([]);
  });

  it('does not pair an inserted line with an unrelated edited line', () => {
    const { newToOld } = pairLines(
      ['hola mundo cruel', 'otra linea'],
      ['', 'hola hola mundo cruel', 'otra linea'],
    );
    expect(newToOld).toEqual([-1, 0, 1]);
  });

  it('treats a completely rewritten line as removed plus inserted', () => {
    const { newToOld, removed } = pairLines(['aaaa bbbb', 'fin'], ['zzzz yyyy', 'fin']);
    expect(newToOld).toEqual([-1, 1]);
    expect(removed).toEqual([0]);
  });

  it('detects inserted lines', () => {
    expect(pairLines(['a', 'b'], ['a', 'new', 'b']).newToOld).toEqual([0, -1, 1]);
  });

  it('detects removed lines', () => {
    const { newToOld, removed } = pairLines(['a', 'b', 'c'], ['a', 'c']);
    expect(newToOld).toEqual([0, 2]);
    expect(removed).toEqual([1]);
  });

  it('keeps repeated lines matched in order', () => {
    const { newToOld } = pairLines(['coro', 'x', 'coro'], ['intro', 'coro', 'x', 'coro']);
    expect(newToOld).toEqual([-1, 0, 1, 2]);
  });

  it('pairs edited lines in a block by similarity and reports leftovers', () => {
    const { newToOld, removed } = pairLines(
      ['inicio', 'primera linea', 'segunda linea larga', 'fin'],
      ['inicio', 'segunda linea muy larga', 'fin'],
    );
    expect(newToOld).toEqual([0, 2, 3]);
    expect(removed).toEqual([1]);
  });
});
