import { formatSemitones } from '../utils/practiceSettings.js';

/** Original key, the key being played and (optionally) the category, as compact badges. */
export default function SongKeyInfo({ originalKey, practiceKey, semitones, category }) {
  return (
    <dl className="song-meta">
      <div className="song-meta__item">
        <dt>Tonalidad original</dt>
        <dd>{originalKey ?? 'Sin especificar'}</dd>
      </div>
      <div className="song-meta__item song-meta__item--key">
        <dt>Tocando en</dt>
        <dd data-testid="practice-key">
          {practiceKey ?? (semitones === 0 ? 'Original' : `${formatSemitones(semitones)} semitonos`)}
          {practiceKey && semitones !== 0 && <span className="song-meta__offset"> ({formatSemitones(semitones)})</span>}
        </dd>
      </div>
      {category && (
        <div className="song-meta__item">
          <dt>Categoría</dt>
          <dd>{category}</dd>
        </div>
      )}
    </dl>
  );
}
