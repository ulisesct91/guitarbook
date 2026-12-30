// Converts himnos.json ([{ archivo, title, number, lyrics }]) into a GuitarBook
// backup file that can be imported from Ajustes → Restaurar copia.
//
//   node scripts/himnos-to-backup.js [entrada.json] [salida.json] [categoría]
//
// IDs are derived from the hymnal file, number and title, so importing the
// same file again finds identical songs and skips them instead of duplicating.
// Each song also gets its hymnal (from the file name) and hymn number.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { parseLyricsText } from '../src/features/song-editor/utils/lyricsText.js';
import { BACKUP_FORMAT, BACKUP_VERSION } from '../src/features/settings/services/backupService.js';
import {
  assignHymnKeys,
  cleanHymnTitle,
  hymnNumbering,
} from '../src/features/songs/services/hymnalImport.js';
import { stableIdFromSha1Hex } from '../src/utils/stableId.js';

const [input = 'himnos.json', output = 'himnos-backup.json', category = 'Alabanza'] = process.argv.slice(2);

const stableId = (key) => stableIdFromSha1Hex(createHash('sha1').update(key).digest('hex'));

function toSong(hymn, songKey, timestamp) {
  const title = cleanHymnTitle(hymn);
  const sections = parseLyricsText(String(hymn.lyrics ?? '')).map((section, sectionIndex) => {
    const sectionKey = `${songKey}:s${sectionIndex}`;
    return {
      id: stableId(sectionKey),
      type: section.type,
      name: section.name ?? null,
      lines: section.lines.map((line, lineIndex) => ({
        id: stableId(`${sectionKey}:l${lineIndex}`),
        lyrics: line.lyrics,
        chords: [],
      })),
    };
  });

  return {
    id: stableId(songKey),
    title,
    artist: null,
    original_key: null,
    category,
    ...hymnNumbering(hymn),
    is_favorite: false,
    version: 1,
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
    sections,
  };
}

const hymns = JSON.parse(readFileSync(input, 'utf8'));
if (!Array.isArray(hymns)) throw new Error(`${input} debe contener una lista de himnos`);

const timestamp = new Date().toISOString();
const { entries, skipped } = assignHymnKeys(hymns);
const songs = entries.map(({ hymn, key }) => toSong(hymn, key, timestamp));
const backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at: timestamp, data: { songs, playlists: [] } };

writeFileSync(output, `${JSON.stringify(backup, null, 2)}\n`);
console.log(`${songs.length} canciones escritas en ${output} (categoría «${category}»).`);
for (const { hymn, index } of skipped) console.log(`Omitida: ${cleanHymnTitle(hymn)} (posición ${index}, copia vacía)`);
