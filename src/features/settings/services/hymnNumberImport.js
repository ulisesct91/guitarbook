import { getDatabase } from '../../../infrastructure/database/db.js';
import { getSongService } from '../../songs/services/songService.js';
import { assignHymnKeys, hymnNumbering, stableIdFromSha1Hex } from '../../songs/services/hymnalImport.js';

export class InvalidHymnListError extends Error {
  constructor(detail) {
    super(`Invalid hymn list: ${detail}`);
    this.name = 'InvalidHymnListError';
  }
}

async function sha1Hex(text) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Parses a hymn list file ([{ archivo, title, number, lyrics }]). */
export function parseHymnList(text) {
  let hymns;
  try {
    hymns = JSON.parse(text);
  } catch {
    throw new InvalidHymnListError('not JSON');
  }
  if (!Array.isArray(hymns) || hymns.some((hymn) => !hymn || typeof hymn !== 'object')) {
    throw new InvalidHymnListError('not a list of hymns');
  }
  try {
    assignHymnKeys(hymns);
  } catch (error) {
    throw new InvalidHymnListError(error.message);
  }
  return hymns;
}

/**
 * Fills in the hymnal and hymn number of songs created from a hymn list
 * (scripts/himnos-to-backup.js), finding each song by the id derived from the
 * list. Only songs with neither field set are changed, so numbers the user
 * already set or corrected are never overwritten; lyrics and chords are left
 * alone. Each change is a normal song edit (new version, synced).
 */
export function createHymnNumberImport({ db = getDatabase(), songService = getSongService() } = {}) {
  async function fillHymnNumbers(hymns) {
    const { entries } = assignHymnKeys(hymns);
    const ids = await Promise.all(entries.map(async ({ key }) => stableIdFromSha1Hex(await sha1Hex(key))));
    const songs = await db.songs.bulkGet(ids);
    const summary = { filled: 0, alreadySet: 0, notFound: 0 };

    for (const [index, { hymn }] of entries.entries()) {
      const song = songs[index];
      const numbering = hymnNumbering(hymn);
      if (!song || song.deleted_at) {
        summary.notFound += 1;
      } else if (song.hymnal != null || song.hymn_number != null) {
        summary.alreadySet += 1;
      } else if (numbering.hymnal || numbering.hymn_number) {
        await songService.updateSongMetadata(song.id, numbering);
        summary.filled += 1;
      }
    }
    return summary;
  }

  return { fillHymnNumbers };
}

let instance;
export function getHymnNumberImport() {
  instance ??= createHymnNumberImport();
  return instance;
}
