import { useState } from 'react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { LOAD_STATUS } from '../../../hooks/useObservable.js';
import { showToast } from '../../../store/toastStore.js';
import { useSongList } from '../../songs/hooks/useSongs.js';
import { useTagList } from '../hooks/useTags.js';
import { DuplicateTagNameError, getTagService, InvalidTagNameError, TAG_NAME_MAX_LENGTH } from '../services/tagService.js';

function getTagErrorMessage(error, fallback) {
  if (error instanceof InvalidTagNameError) return 'Escribe un nombre para la etiqueta.';
  if (error instanceof DuplicateTagNameError) return `Ya tienes una etiqueta llamada «${error.tagName}».`;
  return fallback;
}

function plural(count) {
  return count === 1 ? '1 canción' : `${count} canciones`;
}

/** Settings: create, rename and delete the tags songs can carry. */
export default function TagsSection() {
  const tags = useTagList();
  const songs = useSongList();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState(null);

  const usage = new Map();
  for (const song of songs.data ?? []) for (const id of song.tag_ids ?? []) usage.set(id, (usage.get(id) ?? 0) + 1);

  async function run(action, fallback) {
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      if (!(caught instanceof InvalidTagNameError || caught instanceof DuplicateTagNameError)) console.error(caught);
      setError(getTagErrorMessage(caught, fallback));
      return false;
    }
  }

  const create = async (event) => {
    event.preventDefault();
    const submitted = newName;
    if (await run(() => getTagService().createTag(submitted), 'No se pudo crear la etiqueta.')) {
      setNewName((current) => (current === submitted ? '' : current));
    }
  };

  const rename = async (event) => {
    event.preventDefault();
    if (await run(() => getTagService().renameTag(editing.id, editing.name), 'No se pudo renombrar la etiqueta.')) {
      setEditing(null);
    }
  };

  const remove = async () => {
    const tag = deleting;
    setDeleting(null);
    const done = await run(() => getTagService().deleteTag(tag.id), 'No se pudo eliminar la etiqueta.');
    if (!done) return;
    showToast(`Etiqueta «${tag.name}» eliminada`, {
      action: {
        label: 'Deshacer',
        onSelect: () => getTagService().restoreTag(tag.id).catch((caught) => setError(getTagErrorMessage(caught, 'No se pudo restaurar.'))),
      },
    });
  };

  return (
    <section className="settings-section" aria-labelledby="tags-title">
      <h2 id="tags-title" className="settings-section__title">
        Etiquetas
      </h2>
      <p className="settings-section__text">
        Agrupa tus canciones a tu manera («Fácil», «Domingo», «Para aprender») y filtra por ellas en Mis canciones. Una
        canción puede tener varias o ninguna.
      </p>

      <form className="inline-form" onSubmit={create} noValidate>
        <label className="visually-hidden" htmlFor="settings-new-tag">
          Nombre de la nueva etiqueta
        </label>
        <input
          id="settings-new-tag"
          className="inline-form__input"
          value={newName}
          maxLength={TAG_NAME_MAX_LENGTH}
          placeholder="Nueva etiqueta"
          autoComplete="off"
          onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit" className="button">
          Crear etiqueta
        </button>
      </form>

      {error && <StatusMessage variant="error">{error}</StatusMessage>}
      {tags.status === LOAD_STATUS.ERROR && <StatusMessage variant="error">No se pudieron cargar las etiquetas.</StatusMessage>}
      {tags.status === LOAD_STATUS.SUCCESS && tags.data.length === 0 && (
        <p className="settings-section__meta">Todavía no tienes etiquetas.</p>
      )}
      {tags.status === LOAD_STATUS.SUCCESS && tags.data.length > 0 && (
        <ul className="trash-list tag-manage-list" aria-label="Tus etiquetas">
          {tags.data.map((tag) => (
            <li key={tag.id} className="trash-list__item">
              {editing?.id === tag.id ? (
                <form className="inline-form tag-rename" onSubmit={rename} noValidate>
                  <label className="visually-hidden" htmlFor={`rename-${tag.id}`}>
                    Nuevo nombre para {tag.name}
                  </label>
                  <input
                    id={`rename-${tag.id}`}
                    className="inline-form__input"
                    value={editing.name}
                    maxLength={TAG_NAME_MAX_LENGTH}
                    autoComplete="off"
                    autoFocus
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                    onKeyDown={(event) => event.key === 'Escape' && setEditing(null)}
                  />
                  <button type="submit" className="button button--primary">
                    Guardar
                  </button>
                  <button type="button" className="button button--quiet" onClick={() => setEditing(null)}>
                    Cancelar
                  </button>
                </form>
              ) : (
                <>
                  <span className="trash-list__info">
                    <span className="trash-list__title">
                      <span className="tag-label">{tag.name}</span>
                    </span>
                    <span className="trash-list__meta">{plural(usage.get(tag.id) ?? 0)}</span>
                  </span>
                  <span className="trash-list__actions">
                    <button
                      type="button"
                      className="button button--quiet"
                      aria-label={`Renombrar ${tag.name}`}
                      onClick={() => setEditing({ id: tag.id, name: tag.name })}
                    >
                      Renombrar
                    </button>
                    <button
                      type="button"
                      className="button button--danger-quiet"
                      aria-label={`Eliminar ${tag.name}`}
                      onClick={() => setDeleting(tag)}
                    >
                      Eliminar
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`¿Eliminar la etiqueta «${deleting?.name ?? ''}»?`}
        description={
          usage.get(deleting?.id)
            ? `Se quitará de ${plural(usage.get(deleting.id))}. Las canciones no se borran.`
            : 'Ninguna canción la usa.'
        }
        confirmLabel="Eliminar etiqueta"
        destructive
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
