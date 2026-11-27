import { useCallback } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { getSongService } from '../services/songService.js';

export default function FavoriteButton({ song, size = 22 }) {
  const toggle = useCallback(
    () => getSongService().setFavorite(song.id, !song.is_favorite),
    [song.id, song.is_favorite],
  );
  const { run, pending, error } = useAsyncAction(toggle);

  return (
    <span className="favorite-button">
      <button
        type="button"
        className={`icon-button ${song.is_favorite ? 'icon-button--active' : ''}`}
        aria-label={`Favorita: ${song.title}`}
        aria-pressed={song.is_favorite}
        title={song.is_favorite ? 'Quitar de favoritas' : 'Marcar como favorita'}
        onClick={() => run()}
        disabled={pending}
      >
        <Icon name="star" size={size} filled={song.is_favorite} />
      </button>
      {error && (
        <span role="alert" className="inline-error">
          No se guardó
        </span>
      )}
    </span>
  );
}
