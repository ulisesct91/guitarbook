import Icon from '../../../components/ui/Icon.jsx';
import { useTagsById } from '../hooks/useTags.js';
import { resolveSongTags } from '../services/tagService.js';

/**
 * The song's tags as small labels. With `onEdit` (song page) it is a list
 * ending with a button to change them; without it (inside a song row) it is
 * inline text, so rows stay single list items.
 */
export default function SongTags({ tagIds, onEdit, className = '' }) {
  const tagsById = useTagsById();
  const tags = resolveSongTags(tagIds, tagsById);

  if (!onEdit) {
    if (tags.length === 0) return null;
    return (
      <span className={`song-tags ${className}`}>
        <span className="visually-hidden">Etiquetas: </span>
        {tags.map((tag) => (
          <span key={tag.id} className="tag-label">
            {tag.name}
          </span>
        ))}
      </span>
    );
  }

  return (
    <ul className={`song-tags ${className}`} aria-label="Etiquetas">
      {tags.map((tag) => (
        <li key={tag.id} className="tag-label">
          {tag.name}
        </li>
      ))}
      <li>
        <button type="button" className="tag-label tag-label--edit" onClick={onEdit}>
          <Icon name={tags.length ? 'edit' : 'add'} size={13} />
          {tags.length ? 'Editar etiquetas' : 'Añadir etiqueta'}
        </button>
      </li>
    </ul>
  );
}
