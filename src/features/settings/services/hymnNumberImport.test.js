import 'fake-indexeddb/auto';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../../../infrastructure/database/db.js';
import { createSongService } from '../../songs/services/songService.js';
import { assignHymnKeys } from '../../songs/services/hymnalImport.js';
import { stableIdFromSha1Hex } from '../../../utils/stableId.js';
import { createHymnNumberImport, InvalidHymnListError, parseHymnList } from './hymnNumberImport.js';

const HYMNS = [
  { archivo: 'HIMNOS CONGREGACIONALES.pptx', title: 'CUÁN GRANDE ES ÉL', number: 145, lyrics: 'Señor mi Dios' },
  { archivo: 'HIMNOS JUVENILES.pptx', title: 'SUBLIME  GRACIA', number: 12, lyrics: 'Sublime gracia' },
  { archivo: 'HIMNOS JUVENILES.pptx', title: 'NO IMPORTADO', number: 13, lyrics: 'x' },
  { title: 'SIN HIMNARIO', number: 64, lyrics: 'Sigue caminando' },
];

// The id the import script gave each hymn (same derivation, Node crypto).
const idOf = (index) => {
  const { key } = assignHymnKeys(HYMNS).entries[index];
  return stableIdFromSha1Hex(createHash('sha1').update(key).digest('hex'));
};

let db;
let songs;
let importer;

beforeEach(() => {
  db = createDatabase(`test-${crypto.randomUUID()}`);
  songs = createSongService({ db });
  importer = createHymnNumberImport({ db, songService: songs });
});

afterEach(() => db.delete());

async function createImportedSong(index, fields = {}) {
  // createSong picks its own id; give the song the id the import script used.
  const created = await songs.createSong({ title: HYMNS[index].title, ...fields });
  const record = await db.songs.get(created.id);
  await db.songs.delete(created.id);
  await db.songs.add({ ...record, id: idOf(index) });
}

describe('fillHymnNumbers', () => {
  it('fills the hymnal and number of imported songs that have none', async () => {
    await createImportedSong(0);
    await createImportedSong(1, { hymnal: 'Mi himnario', hymn_number: 7 });
    await createImportedSong(3);

    expect(await importer.fillHymnNumbers(HYMNS)).toEqual({ filled: 2, alreadySet: 1, notFound: 1 });
    expect(await songs.getSong(idOf(0))).toMatchObject({
      hymnal: 'Himnos congregacionales',
      hymn_number: 145,
      version: 2,
      sync_status: 'pending',
    });
    // A number the user set is kept; a hymn without a file gets only its number.
    expect(await songs.getSong(idOf(1))).toMatchObject({ hymnal: 'Mi himnario', hymn_number: 7 });
    expect(await songs.getSong(idOf(3))).toMatchObject({ hymnal: null, hymn_number: 64 });
  });

  it('changes nothing the second time', async () => {
    await createImportedSong(0);
    await importer.fillHymnNumbers(HYMNS);
    expect(await importer.fillHymnNumbers(HYMNS)).toMatchObject({ filled: 0, alreadySet: 1 });
    expect((await songs.getSong(idOf(0))).version).toBe(2);
  });
});

describe('parseHymnList', () => {
  it('rejects files that are not hymn lists', () => {
    expect(() => parseHymnList('{')).toThrow(InvalidHymnListError);
    expect(() => parseHymnList('{"songs": []}')).toThrow(InvalidHymnListError);
    expect(() => parseHymnList('[{"number": 1}]')).toThrow(InvalidHymnListError);
    expect(parseHymnList(JSON.stringify(HYMNS))).toHaveLength(4);
  });
});
