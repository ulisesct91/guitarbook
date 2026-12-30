// Converts an app backup (Ajustes → Copia) into public/himnario.json, the
// songs every user gets the first time the app opens.
//
//   node scripts/backup-to-himnario.js <copia.json> [etiqueta a excluir] [salida.json]
//
// Personal data is left out: tags, chords, favorites, practice settings,
// songs in the trash and songs with the excluded tag. Lines that are only
// chord names typed as text are chords too, so they are removed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { HYMNAL_FORMAT } from '../src/features/songs/services/bundledSongs.js';
import { normalizeSongContent, normalizeSongMetadata } from '../src/features/songs/services/songModel.js';

const [input, excludedTag = 'Ulises', output = 'public/himnario.json'] = process.argv.slice(2);
if (!input) throw new Error('Falta el archivo de copia');

const { data } = JSON.parse(readFileSync(input, 'utf8'));
const sameName = (a, b) => a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es');
const excludedIds = new Set(data.tags.filter((tag) => sameName(tag.name, excludedTag)).map((tag) => tag.id));
if (excludedIds.size === 0) throw new Error(`La copia no tiene la etiqueta «${excludedTag}»`);

const CHORD = '[A-G][#b]?(?:M|MAJ|MIN|SUS|DIM|AUG|ADD|\\d)*(?:/[A-G][#b]?)?';
const CHORD_LINE = new RegExp(`^(?:INTRO:?\\s*)?[(]?${CHORD}[)]?(?:[\\s,(-]+${CHORD}[)]?)*[)]?$`, 'i');
const removedLines = [];

function toHymn(song) {
  const { title, artist, original_key, category, hymnal, hymn_number } = normalizeSongMetadata({
    title: song.title,
    artist: song.artist,
    original_key: song.original_key,
    category: song.category,
    hymnal: song.hymnal,
    hymn_number: song.hymn_number,
  });
  const sections = song.sections
    .map((section) => ({
      type: section.type,
      ...(section.name && { name: section.name }),
      lines: section.lines
        .map((line) => line.lyrics)
        .filter((lyrics) => {
          const isChords = CHORD_LINE.test(lyrics.trim());
          if (isChords) removedLines.push(`${title}: ${lyrics}`);
          return !isChords;
        }),
    }))
    .filter((section) => section.lines.length > 0);
  normalizeSongContent(
    sections.map((section) => ({ ...section, lines: section.lines.map((lyrics) => ({ lyrics })) })),
    () => crypto.randomUUID(),
  );
  const fields = Object.entries({ artist, original_key, category, hymnal, hymn_number }).filter(([, value]) => value !== null);
  return { id: song.id, title, ...Object.fromEntries(fields), sections };
}

const active = data.songs.filter((song) => !song.deleted_at);
const isExcluded = (song) => (song.tag_ids ?? []).some((id) => excludedIds.has(id));
const songs = active.filter((song) => !isExcluded(song)).map(toHymn);

writeFileSync(output, `${JSON.stringify({ format: HYMNAL_FORMAT, generated_at: new Date().toISOString(), songs })}\n`);
console.log(`${songs.length} canciones escritas en ${output}.`);
console.log(`Excluidas por etiqueta: ${active.filter(isExcluded).map((song) => song.title).join(', ')}`);
console.log(`En la papelera: ${data.songs.length - active.length}`);
console.log(`Renglones de acordes quitados: ${removedLines.length}\n  ${removedLines.join('\n  ')}`);
