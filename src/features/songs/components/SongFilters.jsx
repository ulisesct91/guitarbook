import Icon from '../../../components/ui/Icon.jsx';
import { EMPTY_FILTERS, hasActiveFilters, SORT_ORDERS } from '../services/songFilters.js';
import FilterSelect from './FilterSelect.jsx';
import SongSearchField from './SongSearchField.jsx';

const SORT_OPTIONS = [
  { value: SORT_ORDERS.TITLE, label: 'Título (A–Z)' },
  { value: SORT_ORDERS.ARTIST, label: 'Artista (A–Z)' },
  { value: SORT_ORDERS.RECENTLY_ADDED, label: 'Añadidas recientemente' },
  { value: SORT_ORDERS.RECENTLY_UPDATED, label: 'Modificadas recientemente' },
];

const asOptions = (values) => values.map((value) => ({ value, label: value }));

/** `onQueryChange` receives the search text after a pause in typing. */
export default function SongFilters({ filters, onChange, onQueryChange, categoryOptions, keyOptions }) {
  const update = (changes) => onChange({ ...filters, ...changes });

  return (
    <div className="song-filters" role="search">
      <SongSearchField value={filters.query} onSearch={onQueryChange} />

      <div className="song-filters__row">
        <FilterSelect
          label="Categoría"
          icon="category"
          placeholder="Categorías"
          value={filters.category}
          options={asOptions(categoryOptions)}
          onChange={(category) => update({ category })}
        />
        <FilterSelect
          label="Tonalidad"
          icon="musicKey"
          placeholder="Tonalidades"
          value={filters.key}
          options={asOptions(keyOptions)}
          onChange={(key) => update({ key })}
        />
        <FilterSelect
          label="Ordenar por"
          icon="sort"
          value={filters.sort}
          options={SORT_OPTIONS}
          active={false}
          onChange={(sort) => update({ sort })}
        />

        <label className={`filter-pill ${filters.favoritesOnly ? 'filter-pill--active' : ''}`}>
          <input
            type="checkbox"
            className="filter-pill__check"
            checked={filters.favoritesOnly}
            onChange={(event) => update({ favoritesOnly: event.target.checked })}
          />
          <Icon name="star" size={15} filled={filters.favoritesOnly} />
          <span>Solo favoritas</span>
        </label>

        {hasActiveFilters(filters) && (
          <button
            type="button"
            className="filter-clear"
            onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}
          >
            Limpiar filtros
          </button>
        )}
      </div>
    </div>
  );
}
