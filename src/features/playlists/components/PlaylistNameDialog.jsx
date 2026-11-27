import { useId, useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import { InvalidPlaylistNameError, PLAYLIST_NAME_MAX_LENGTH } from '../services/playlistService.js';

/** Asks for a playlist name, to create or rename one. */
export default function PlaylistNameDialog({ title, initialName = '', submitLabel, onSubmit, onClose }) {
  const inputId = useId();
  const errorId = useId();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onSubmit(name);
    } catch (caught) {
      if (!(caught instanceof InvalidPlaylistNameError)) console.error(caught);
      setError(caught instanceof InvalidPlaylistNameError ? 'Escribe un nombre para la lista.' : 'No se pudo guardar. Inténtalo de nuevo.');
      setPending(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="form-field">
          <label htmlFor={inputId}>Nombre</label>
          <input
            id={inputId}
            value={name}
            maxLength={PLAYLIST_NAME_MAX_LENGTH}
            placeholder="Por ejemplo: Canciones del domingo"
            autoComplete="off"
            autoFocus
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {error && (
            <p id={errorId} className="form-field__error">
              {error}
            </p>
          )}
        </div>
        <div className="modal__actions">
          <button type="button" className="button" onClick={onClose} disabled={pending}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={pending}>
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
