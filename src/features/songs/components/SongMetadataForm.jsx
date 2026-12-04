import { useId, useState } from 'react';
import { KEY_MODES, listKeys } from '../../music-engine/index.js';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { HYMNAL_MAX_LENGTH } from '../services/songModel.js';
import { getFieldErrors, getSongErrorMessage } from './songLabels.js';

const EMPTY_VALUES = { title: '', artist: '', original_key: '', category: '', hymnal: '', hymn_number: '' };
const MAJOR_KEYS = listKeys(KEY_MODES.MAJOR);
const MINOR_KEYS = listKeys(KEY_MODES.MINOR);

function toFormValues(song) {
  return Object.fromEntries(Object.keys(EMPTY_VALUES).map((field) => [field, song?.[field] == null ? '' : String(song[field])]));
}

export default function SongMetadataForm({
  initialSong,
  submitLabel,
  onSubmit,
  onCancel,
  categoryOptions = [],
  hymnalOptions = [],
}) {
  const [values, setValues] = useState(() => toFormValues(initialSong));
  const { run, pending, error } = useAsyncAction(onSubmit);
  const fieldErrors = getFieldErrors(error);
  const categoryListId = useId();
  const hymnalListId = useId();
  const keyIsCustom = values.original_key && ![...MAJOR_KEYS, ...MINOR_KEYS].includes(values.original_key);

  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  return (
    <form
      className="song-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        run(values);
      }}
    >
      <div className="form-field">
        <label htmlFor="song-title">Título</label>
        <input
          id="song-title"
          value={values.title}
          onChange={update('title')}
          required
          autoComplete="off"
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? 'song-title-error' : undefined}
        />
        {fieldErrors.title && (
          <p id="song-title-error" className="form-field__error">
            {fieldErrors.title}
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="song-artist">Artista</label>
        <input id="song-artist" value={values.artist} onChange={update('artist')} autoComplete="off" />
      </div>

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="song-key">Tonalidad original</label>
          <select
            id="song-key"
            value={values.original_key}
            onChange={update('original_key')}
            aria-invalid={Boolean(fieldErrors.original_key)}
            aria-describedby={fieldErrors.original_key ? 'song-key-error' : undefined}
          >
            <option value="">Sin especificar</option>
            {keyIsCustom && <option value={values.original_key}>{values.original_key}</option>}
            <optgroup label="Mayores">
              {MAJOR_KEYS.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </optgroup>
            <optgroup label="Menores">
              {MINOR_KEYS.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </optgroup>
          </select>
          {fieldErrors.original_key && (
            <p id="song-key-error" className="form-field__error">
              {fieldErrors.original_key}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="song-category">Categoría</label>
          <input
            id="song-category"
            value={values.category}
            onChange={update('category')}
            list={categoryListId}
            autoComplete="off"
            placeholder="Ej.: Rock, Alabanza, Fácil"
          />
          <datalist id={categoryListId}>
            {categoryOptions.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="song-hymnal">Himnario</label>
          <input
            id="song-hymnal"
            value={values.hymnal}
            onChange={update('hymnal')}
            list={hymnalListId}
            maxLength={HYMNAL_MAX_LENGTH}
            autoComplete="off"
            placeholder="Ej.: Himnos congregacionales"
            aria-invalid={Boolean(fieldErrors.hymnal)}
            aria-describedby={fieldErrors.hymnal ? 'song-hymnal-error' : undefined}
          />
          <datalist id={hymnalListId}>
            {hymnalOptions.map((hymnal) => (
              <option key={hymnal} value={hymnal} />
            ))}
          </datalist>
          {fieldErrors.hymnal && (
            <p id="song-hymnal-error" className="form-field__error">
              {fieldErrors.hymnal}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="song-hymn-number">Número de himno</label>
          <input
            id="song-hymn-number"
            value={values.hymn_number}
            onChange={update('hymn_number')}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="Ej.: 145"
            aria-invalid={Boolean(fieldErrors.hymn_number)}
            aria-describedby={fieldErrors.hymn_number ? 'song-hymn-number-error' : undefined}
          />
          {fieldErrors.hymn_number && (
            <p id="song-hymn-number-error" className="form-field__error">
              {fieldErrors.hymn_number}
            </p>
          )}
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {getSongErrorMessage(error)}
        </p>
      )}

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="button" onClick={onCancel} disabled={pending}>
            Cancelar
          </button>
        )}
        <button type="submit" className="button button--primary" disabled={pending}>
          {pending ? 'Guardando…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
