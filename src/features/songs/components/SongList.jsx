import { Link } from 'react-router';
import { useAllSongPreferences } from '../../practice/hooks/useAllSongPreferences.js';
import { describeSongKeys } from '../../practice/utils/practiceSettings.js';
import FavoriteButton from './FavoriteButton.jsx';
import SongKeyBadge from './SongKeyBadge.jsx';

/** `lyricsMatch(song)` optionally returns the lyrics line a search found. */
export default function SongList({ songs, label, lyricsMatch = null }) {
  const preferences = useAllSongPreferences();

  return (
    <ul className="song-list" aria-label={label}>
      {songs.map((song) => (
        <li key={song.id} className="song-list__item">
          <Link to={`/songs/${song.id}`} className="song-list__link">
            <span className="song-list__title">{song.title}</span>
            {(song.artist || song.category) && (
              <span className="song-list__artist">{[song.artist, song.category].filter(Boolean).join(' · ')}</span>
            )}
            <LyricsMatch line={lyricsMatch?.(song)} />
          </Link>
          <SongKeyBadge keys={describeSongKeys(song.original_key, preferences.get(song.id))} />
          <FavoriteButton song={song} />
        </li>
      ))}
    </ul>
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
