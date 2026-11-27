import { Link } from 'react-router';
import Skeleton from '../../../components/ui/Skeleton.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';

/**
 * Renders loading / error / not-found feedback for a song query, or the
 * children (as a render function) once the song is available.
 */
export default function SongLoadState({ result, children }) {
  if (result.status === LOAD_STATUS.LOADING) return <Skeleton variant="song" label="Cargando canción…" />;
  if (result.status === LOAD_STATUS.ERROR) {
    return (
      <StatusMessage variant="error" title="No se pudo cargar la canción">
        Recarga la página para intentarlo de nuevo.
      </StatusMessage>
    );
  }
  if (!result.data) {
    return (
      <StatusMessage title="Canción no encontrada" action={<Link to="/songs">Ver todas las canciones</Link>}>
        No existe o fue eliminada.
      </StatusMessage>
    );
  }
  return children(result.data);
}
