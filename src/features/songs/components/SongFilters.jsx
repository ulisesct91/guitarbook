import { EMPTY_FILTERS, hasActiveFilters, SORT_ORDERS } from '../services/songFilters.js';
import SongSearchField from './SongSearchField.jsx';

const SORT_LABELS = {
  [SORT_ORDERS.TITLE]: 'Título (A–Z)',
  [SORT_ORDERS.ARTIST]: 'Artista (A–Z)',
  [SORT_ORDERS.RECENTLY_ADDED]: 'Añadidas recientemente',
  [SORT_ORDERS.RECENTLY_UPDATED]: 'Modificadas recientemente',
};

/** `onQueryChange` receives the search text after a pause in typing. */
export default function SongFilters({ filters, onChange, onQueryChange, categoryOptions, keyOptions }) {
  const update = (changes) => onChange({ ...filters, ...changes });

  return (
    <div className="song-filters" role="search">
      <SongSearchField value={filters.query} onSearch={onQueryChange} />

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

        <label className="select-field">
          <span className="visually-hidden">Ordenar por</span>
          <select value={filters.sort} onChange={(event) => update({ sort: event.target.value })}>
            {Object.values(SORT_ORDERS).map((sort) => (
              <option key={sort} value={sort}>
                {SORT_LABELS[sort]}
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
          <button type="button" className="button button--quiet" onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}>
            Limpiar filtros
          </button>
        )}
      </div>
    </div>
  );
}
