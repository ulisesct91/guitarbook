import { Link } from 'react-router';
import { useAllSongPreferences } from '../../practice/hooks/useAllSongPreferences.js';
import { describeSongKeys } from '../../practice/utils/practiceSettings.js';
import { getTitleInitial } from '../services/songFilters.js';
import FavoriteButton from './FavoriteButton.jsx';
import SongKeyBadge from './SongKeyBadge.jsx';
import { formatHymnReference } from '../utils/formatHymnReference.js';
import { formatSongTitle } from '../utils/formatSongTitle.js';
import SongTags from '../../tags/components/SongTags.jsx';

/**
 * `lyricsMatch(song)` optionally returns the lyrics line a search found.
 * `groupByInitial` adds index letters (A, B, C…) for lists sorted by title.
 */
export default function SongList({ songs, label, lyricsMatch = null, groupByInitial = false }) {
  const preferences = useAllSongPreferences();

  return (
    <ul className="song-list" aria-label={label}>
      {songs.map((song, index) => (
        <SongListEntry
          key={song.id}
          letter={groupByInitial ? newInitial(songs, index) : null}
          song={song}
          preferences={preferences}
          lyricsMatch={lyricsMatch}
        />
      ))}
    </ul>
  );
}

/** The index letter when this song starts a new letter group, else null. */
function newInitial(songs, index) {
  const initial = getTitleInitial(songs[index].title);
  return index === 0 || getTitleInitial(songs[index - 1].title) !== initial ? initial : null;
}

function SongListEntry({ letter, song, preferences, lyricsMatch }) {
  return (
    <>
      {letter && (
        // Decorative: presentation keeps it out of the list items and out of the accessibility tree.
        <li role="presentation" aria-hidden="true" className="song-list__letter">
          {letter}
        </li>
      )}
      <li className="song-list__item">
        <Link to={`/songs/${song.id}`} className="song-list__link">
          <span className="song-list__title">{formatSongTitle(song.title)}</span>
          {(song.artist || song.category || formatHymnReference(song)) && (
            <span className="song-list__artist">
              {[formatHymnReference(song), song.artist, song.category].filter(Boolean).join(' · ')}
            </span>
          )}
          <SongTags tagIds={song.tag_ids} className="song-list__tags" />
          <LyricsMatch line={lyricsMatch?.(song)} />
        </Link>
        <SongKeyBadge keys={describeSongKeys(song.original_key, preferences.get(song.id))} />
        <FavoriteButton song={song} />
      </li>
    </>
  );
}

function LyricsMatch({ line }) {
  if (!line) return null;
  return (
    <span className="song-list__lyrics-match">
      <span className="visually-hidden">En la letra: </span>«{line}»
    </span>
  );
}
