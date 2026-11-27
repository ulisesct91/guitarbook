import { Link } from 'react-router';
import { describeSongKeys } from '../../practice/utils/practiceSettings.js';
import SongKeyBadge from './SongKeyBadge.jsx';
import { formatSongTitle } from '../utils/formatSongTitle.js';

/** Compact song card for the home screen. */
export default function SongCard({ song, preferences }) {
  return (
    <Link to={`/songs/${song.id}`} className="song-card">
      <span className="song-card__title">{formatSongTitle(song.title)}</span>
      {song.artist && <span className="song-card__artist">{song.artist}</span>}
      <span className="song-card__footer">
        <SongKeyBadge keys={describeSongKeys(song.original_key, preferences)} />
        {song.category && <span className="badge">{song.category}</span>}
      </span>
    </Link>
  );
}
