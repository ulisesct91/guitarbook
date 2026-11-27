import { Link } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import { formatSongCount } from '../utils/playlistNavigation.js';

/** A playlist as a personal collection: opens it; optionally offers renaming. */
export default function PlaylistCard({ playlist, onRename }) {
  return (
    <div className="playlist-card">
      <Link to={`/playlists/${playlist.id}`} className="playlist-card__link">
        <span className="playlist-card__icon" aria-hidden="true">
          <Icon name="playlists" size={22} />
        </span>
        <span className="playlist-card__name">{playlist.name}</span>
        <span className="playlist-card__count">{formatSongCount(playlist.songCount)}</span>
      </Link>
      {onRename && (
        <button
          type="button"
          className="icon-button playlist-card__edit"
          aria-label={`Renombrar ${playlist.name}`}
          onClick={() => onRename(playlist)}
        >
          <Icon name="edit" size={18} />
        </button>
      )}
    </div>
  );
}
