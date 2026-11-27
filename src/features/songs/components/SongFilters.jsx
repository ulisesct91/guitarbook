import Icon from '../../../components/ui/Icon.jsx';
import { EMPTY_FILTERS, hasActiveFilters } from '../services/songFilters.js';

export default function SongFilters({ filters, onChange, categoryOptions, keyOptions }) {
  const update = (changes) => onChange({ ...filters, ...changes });

  return (
    <div className="song-filters" role="search">
      <label className="search-field">
        <span className="visually-hidden">Buscar por título o artista</span>
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder="Buscar por título o artista"
          value={filters.query}
          onChange={(event) => update({ query: event.target.value })}
        />
      </label>

      <div className="song-filters__row">
        <label className="select-field">
          <span className="visually-hidden">Categoría</span>
          <select value={filters.category} onChange={(event) => update({ category: event.target.value })}>
            <option value="">Categorías</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>

        <label className="select-field">
          <span className="visually-hidden">Tonalidad</span>
          <select value={filters.key} onChange={(event) => update({ key: event.target.value })}>
            <option value="">Tonalidades</option>
            {keyOptions.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>

        <label className="toggle-field">
          <input
            type="checkbox"
            checked={filters.favoritesOnly}
            onChange={(event) => update({ favoritesOnly: event.target.checked })}
          />
          <span>Solo favoritas</span>
        </label>

        {hasActiveFilters(filters) && (
          <button type="button" className="button button--quiet" onClick={() => onChange(EMPTY_FILTERS)}>
            Limpiar filtros
          </button>
        )}
      </div>
    </div>
  );
}
