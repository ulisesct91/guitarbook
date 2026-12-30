import { getDatabase } from '../../../infrastructure/database/db.js';
import { useBundledSongsStore } from '../../../store/bundledSongsStore.js';
import { withPositionalIds } from '../../../utils/stableId.js';
import { getSongService } from './songService.js';

export const HYMNAL_FORMAT = 'guitarbook-himnario';
export const HYMNAL_URL = '/himnario.json';
const INSTALLED_KEY = 'bundled_songs_installed';
const DOWNLOAD_TIMEOUT_MS = 30_000;

async function downloadHymnal() {
  const response = await fetch(HYMNAL_URL, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`The hymnal could not be downloaded (${response.status})`);
  return response.json();
}

function toSong({ sections, ...song }) {
  const plain = sections.map((section) => ({
    type: section.type,
    name: section.name ?? null,
    lines: section.lines.map((lyrics) => ({ lyrics, chords: [] })),
  }));
  return { ...song, sections: withPositionalIds(song.id, plain) };
}

/**
 * Installs the songs that come with the app (public/himnario.json, made by
 * scripts/backup-to-himnario.js) once per device. Songs already stored,
 * including those in the trash, are never touched; a song the user deletes
 * afterwards does not come back. If the download fails, the next start tries
 * again. Returns how many songs were added.
 */
export async function installBundledSongs({ db = getDatabase(), songService = getSongService(), loadHymnal = downloadHymnal } = {}) {
  if (await db.sync_state.get(INSTALLED_KEY)) return 0;
  const hymnal = await loadHymnal();
  if (hymnal?.format !== HYMNAL_FORMAT || !Array.isArray(hymnal.songs)) throw new Error('The hymnal file is not valid');
  const added = await songService.addBundledSongs(hymnal.songs.map(toSong), hymnal.generated_at);
  await db.sync_state.put({ key: INSTALLED_KEY, value: true });
  return added;
}

let installation = null;

/** Runs the installation once per app start. Never rejects: the app works without these songs. */
export function ensureBundledSongs() {
  installation ??= installBundledSongs()
    .catch((error) => console.error('The bundled songs could not be installed', error))
    .finally(() => useBundledSongsStore.setState({ installing: false }));
  return installation;
}
