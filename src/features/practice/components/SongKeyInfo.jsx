import { formatSemitones } from '../utils/practiceSettings.js';

/**
 * Original key, the key being played and (optionally) the category. The song
 * page hides the current key because its transpose control already shows it.
 */
export default function SongKeyInfo({ originalKey, practiceKey, semitones, category, showCurrent = true }) {
  return (
    <dl className="song-meta">
      <div className="song-meta__item">
        <dt>Original</dt>
        <dd>{originalKey ?? 'Sin tono'}</dd>
      </div>
      {showCurrent && (
        <div className="song-meta__item song-meta__item--key">
          <dt>Tocando en</dt>
          <dd data-testid="practice-key">
            {practiceKey ?? (semitones === 0 ? 'Original' : `${formatSemitones(semitones)} semitonos`)}
            {practiceKey && semitones !== 0 && <span className="song-meta__offset"> ({formatSemitones(semitones)})</span>}
          </dd>
        </div>
      )}
      {category && (
        <div className="song-meta__item">
          <dt>Categoría</dt>
          <dd>{category}</dd>
        </div>
      )}
    </dl>
  );
}
