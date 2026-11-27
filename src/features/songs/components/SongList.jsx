import { Link } from 'react-router';
import FavoriteButton from './FavoriteButton.jsx';

export default function SongList({ songs, label }) {
  return (
    <ul className="song-list" aria-label={label}>
      {songs.map((song) => (
        <li key={song.id} className="song-list__item">
          <Link to={`/songs/${song.id}`} className="song-list__link">
            <span className="song-list__title">{song.title}</span>
            {song.artist && <span className="song-list__artist">{song.artist}</span>}
          </Link>
          {song.original_key && (
            <span className="key-badge" title="Tonalidad original">
              <span className="visually-hidden">Tonalidad </span>
              {song.original_key}
            </span>
          )}
          <FavoriteButton song={song} />
        </li>
      ))}
    </ul>
  );
}
