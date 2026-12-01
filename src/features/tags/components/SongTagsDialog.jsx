import { useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { getSongService } from '../../songs/services/songService.js';
import { formatSongTitle } from '../../songs/utils/formatSongTitle.js';
import { useTagList } from '../hooks/useTags.js';
import { getTagService, InvalidTagNameError, TAG_NAME_MAX_LENGTH } from '../services/tagService.js';

/** From a song: tick the tags it carries (none, one or several), or create a new one. */
export default function SongTagsDialog({ song, onClose }) {
  const tags = useTagList();
  const [newName, setNewName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Checkboxes respond at once; the choice applies until the stored song catches up.
  const [optimistic, setOptimistic] = useState({ basis: null, checked: new Map() });
  const carried = new Set(song.tag_ids ?? []);
  const isChecked = (tagId) =>
    optimistic.basis === song.tag_ids && optimistic.checked.has(tagId) ? optimistic.checked.get(tagId) : carried.has(tagId);

  async function run(action, failure) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      if (!(caught instanceof InvalidTagNameError)) console.error(caught);
      setError(caught instanceof InvalidTagNameError ? 'Escribe un nombre para la etiqueta.' : failure);
    } finally {
      setBusy(false);
    }
  }

  const toggle = (tag) => {
    const add = !isChecked(tag.id);
    setOptimistic({ basis: song.tag_ids, checked: new Map(optimistic.checked).set(tag.id, add) });
    return run(async () => {
      try {
        await getSongService().setSongTag(song.id, tag.id, add);
      } catch (caught) {
        setOptimistic({ basis: null, checked: new Map() });
        throw caught;
      }
    }, 'No se pudo cambiar la etiqueta. Inténtalo de nuevo.');
  };

  const create = (event) => {
    event.preventDefault();
    const submitted = newName;
    run(async () => {
      const tag = await getTagService().createTag(submitted);
      await getSongService().setSongTag(song.id, tag.id, true);
      // Keep anything typed meanwhile (e.g. the next tag).
      setNewName((current) => (current === submitted ? '' : current));
    }, 'No se pudo crear la etiqueta. Inténtalo de nuevo.');
  };

  const ready = tags.status === LOAD_STATUS.SUCCESS;

  return (
    <Modal title={`Etiquetas de «${formatSongTitle(song.title)}»`} onClose={onClose}>
      {tags.status === LOAD_STATUS.ERROR && <StatusMessage variant="error">No se pudieron cargar las etiquetas.</StatusMessage>}
      {ready && tags.data.length === 0 && (
        <p className="modal__description">
          Todavía no tienes etiquetas. Crea la primera, por ejemplo «Fácil» o «Domingo»:
        </p>
      )}
      {ready && tags.data.length > 0 && (
        <ul className="tag-pick-list" aria-label="Tus etiquetas">
          {tags.data.map((tag) => (
            <li key={tag.id}>
              <label className="tag-pick">
                <input type="checkbox" checked={isChecked(tag.id)} onChange={() => toggle(tag)} />
                <span>{tag.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      <form className="inline-form" onSubmit={create} noValidate>
        <label className="visually-hidden" htmlFor="new-tag-name">
          Nombre de la nueva etiqueta
        </label>
        <input
          id="new-tag-name"
          className="inline-form__input"
          value={newName}
          maxLength={TAG_NAME_MAX_LENGTH}
          placeholder="Nueva etiqueta"
          autoComplete="off"
          onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit" className="button" disabled={busy}>
          Crear y añadir
        </button>
      </form>

      {error && <StatusMessage variant="error">{error}</StatusMessage>}
      <div className="modal__actions">
        <button type="button" className="button button--primary" onClick={onClose}>
          Listo
        </button>
      </div>
    </Modal>
  );
}
