// Converts himnos.json ([{ archivo, title, number, lyrics }]) into a GuitarBook
// backup file that can be imported from Ajustes → Restaurar copia.
//
//   node scripts/himnos-to-backup.js [entrada.json] [salida.json] [categoría]
//
// IDs are derived from the hymnal file, number and title, so importing the
// same file again finds identical songs and skips them instead of duplicating.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { parseLyricsText } from '../src/features/song-editor/utils/lyricsText.js';
import { BACKUP_FORMAT, BACKUP_VERSION } from '../src/features/settings/services/backupService.js';

const [input = 'himnos.json', output = 'himnos-backup.json', category = 'Alabanza'] = process.argv.slice(2);

/** Stable UUID (version 5 layout) from a text key. */
function stableId(key) {
  const hex = createHash('sha1').update(key).digest('hex');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const cleanTitle = (hymn) => String(hymn.title ?? '').replace(/\s+/g, ' ').trim();
const hymnKey = (hymn, index) => `himno:${hymn.archivo ?? ''}:${hymn.number ?? index}:${cleanTitle(hymn)}`;

function toSong(hymn, songKey, timestamp) {
  const title = cleanTitle(hymn);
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
const songs = [];
const usedKeys = new Set();
const skipped = [];
hymns.forEach((hymn, index) => {
  if (!cleanTitle(hymn)) throw new Error(`Himno en la posición ${index} sin título`);
  let key = hymnKey(hymn, index);
  if (usedKeys.has(key)) {
    // An empty repeat of a hymn already in the list adds nothing.
    if (!String(hymn.lyrics ?? '').trim()) {
      skipped.push(`${cleanTitle(hymn)} (posición ${index}, copia vacía)`);
      return;
    }
    let copy = 2;
    while (usedKeys.has(`${key}#${copy}`)) copy += 1;
    key = `${key}#${copy}`;
  }
  usedKeys.add(key);
  songs.push(toSong(hymn, key, timestamp));
});
const backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at: timestamp, data: { songs, playlists: [] } };

writeFileSync(output, `${JSON.stringify(backup, null, 2)}\n`);
console.log(`${songs.length} canciones escritas en ${output} (categoría «${category}»).`);
for (const entry of skipped) console.log(`Omitida: ${entry}`);
