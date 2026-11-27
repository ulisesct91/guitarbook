import { Link } from 'react-router';
import Icon from '../../../components/ui/Icon.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { useSongList } from '../hooks/useSongs.js';
import { getLibraryNeighbors } from '../services/songFilters.js';
import { formatSongTitle } from '../utils/formatSongTitle.js';

/** Turn the page: previous and next song of the songbook, in title order. */
export default function SongbookNavigation({ songId }) {
  const { status, data: songs } = useSongList();
  if (status !== LOAD_STATUS.SUCCESS) return null;
  const { previous, next } = getLibraryNeighbors(songs, songId);
  if (!previous && !next) return null;

  return (
    <nav className="songbook-nav" aria-label="Pasar de canción">
      {previous ? (
        <Link to={`/songs/${previous.id}`} className="songbook-nav__link" aria-label={`Anterior: ${previous.title}`}>
          <span className="songbook-nav__direction">
            <Icon name="back" size={16} />
            Anterior
          </span>
          <span className="songbook-nav__title">{formatSongTitle(previous.title)}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link
          to={`/songs/${next.id}`}
          className="songbook-nav__link songbook-nav__link--next"
          aria-label={`Siguiente: ${next.title}`}
        >
          <span className="songbook-nav__direction">
            Siguiente
            <Icon name="forward" size={16} />
          </span>
          <span className="songbook-nav__title">{formatSongTitle(next.title)}</span>
        </Link>
      )}
    </nav>
  );
}
