import { Link } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import { getPlaylistNeighbors, songInPlaylistPath } from '../utils/playlistNavigation.js';

/** Previous / next song while playing through a playlist. */
export default function PlaylistNavigation({ playlist, songId, pathFor = (id) => songInPlaylistPath(id, playlist.id) }) {
  const neighbors = getPlaylistNeighbors(playlist.entries, songId);
  if (!neighbors) return null;

  return (
    <nav className="playlist-nav" aria-label={`Lista ${playlist.name}`}>
      <span className="playlist-nav__position">
        <Link to={`/playlists/${playlist.id}`}>{playlist.name}</Link> · {neighbors.position} de {neighbors.total}
      </span>
      <span className="playlist-nav__links">
        {neighbors.previous && (
          <Link to={pathFor(neighbors.previous.id)} className="button" aria-label={`Anterior: ${neighbors.previous.title}`}>
            <Icon name="back" size={18} />
            <span>Anterior</span>
          </Link>
        )}
        {neighbors.next && (
          <Link
            to={pathFor(neighbors.next.id)}
            className="button button--primary"
            aria-label={`Siguiente: ${neighbors.next.title}`}
          >
            <span>Siguiente</span>
            <Icon name="forward" size={18} />
          </Link>
        )}
      </span>
    </nav>
  );
}
