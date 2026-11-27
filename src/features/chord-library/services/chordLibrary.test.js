import { beforeAll, describe, expect, it } from 'vitest';
import guitar from '@tombatossals/chords-db/lib/guitar.json';
import { parseChord, transposeChord } from '../../music-engine/index.js';
import { VOICING_MATCH, buildChordIndex, findVoicings } from './chordLibrary.js';
import { isValidVoicing } from './voicingValidator.js';

let index;
beforeAll(() => {
  index = buildChordIndex(guitar);
});

const lookup = (symbol) => findVoicings(index, parseChord(symbol));
const fretsOf = (result) => result.voicings.map((voicing) => voicing.frets.join(','));

describe('buildChordIndex', () => {
  it('keeps only voicings whose notes match their chord', () => {
    let kept = 0;
    for (const voicings of index.voicingsByChord.values()) kept += voicings.length;
    // A database error must never reach the user; a handful are expected.
    expect(index.rejected.length).toBeGreaterThan(0);
    expect(index.rejected.length).toBeLessThan(60);
    expect(kept).toBeGreaterThan(1900);
  });

  it('drops known database errors', () => {
    // chords-db lists x32033 (Cadd9) as a C9 voicing.
    expect(fretsOf(lookup('C9'))).not.toContain('0,3,2,0,3,0');
  });
});

describe('findVoicings', () => {
  it.each(['G', 'Em', 'D7', 'Cmaj7', 'F#m7', 'Bb', 'Bdim', 'Am7', 'Dsus4', 'Cadd9', 'E7#9', 'A7sus4'])(
    'finds validated voicings for %s',
    (symbol) => {
      const result = lookup(symbol);
      expect(result.match).toBe(VOICING_MATCH.EXACT);
      expect(result.voicings.length).toBeGreaterThan(0);
      for (const voicing of result.voicings) expect(isValidVoicing(voicing, parseChord(symbol))).toBe(true);
    },
  );

  it('lists the standard open shapes first', () => {
    expect(fretsOf(lookup('C'))[0]).toBe('-1,3,2,0,1,0');
    expect(fretsOf(lookup('G'))[0]).toBe('3,2,0,0,0,3');
    expect(fretsOf(lookup('Am'))[0]).toBe('-1,0,2,2,1,0');
  });

  it('matches chords by sound, not by spelling', () => {
    expect(fretsOf(lookup('A#'))).toEqual(fretsOf(lookup('Bb')));
    expect(fretsOf(lookup('C7(b9)'))).toEqual(fretsOf(lookup('C7b9')));
    expect(fretsOf(lookup('CΔ7'))).toEqual(fretsOf(lookup('Cmaj7')));
  });

  it('finds slash chords with the bass as the lowest note', () => {
    for (const symbol of ['G/B', 'D/F#', 'C/E', 'Am/G']) {
      const result = lookup(symbol);
      expect(result.match).toBe(VOICING_MATCH.EXACT);
      for (const voicing of result.voicings) expect(isValidVoicing(voicing, parseChord(symbol))).toBe(true);
    }
  });

  it('falls back to the plain chord when no voicing has the bass', () => {
    const result = lookup('Cmaj7/B');
    expect(result.match).toBe(VOICING_MATCH.WITHOUT_BASS);
    expect(fretsOf(result)).toEqual(fretsOf(lookup('Cmaj7')));
  });

  it('treats a bass equal to the root as the plain chord', () => {
    expect(lookup('C/C')).toEqual(lookup('C'));
  });

  it('finds voicings for transposed chords', () => {
    const transposed = transposeChord(parseChord('G/B'), 2);
    expect(transposed).toMatchObject({ root: 'A', bass: 'C#' });
    expect(findVoicings(index, transposed).voicings.length).toBeGreaterThan(0);
  });

  it('reports chords without voicings', () => {
    expect(lookup('C13#11').match).toBe(VOICING_MATCH.NONE);
  });
});
