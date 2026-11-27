import Icon from '../../../components/ui/Icon.jsx';
import { formatSemitones } from '../utils/practiceSettings.js';

/** − key + stepper. Changes are display-only: the stored chords are never modified. */
export default function TransposeControl({ practiceKey, semitones, onTranspose, className = '' }) {
  return (
    <div className={`transpose-control ${className}`} role="group" aria-label="Transponer">
      <button type="button" className="icon-button" aria-label="Bajar un semitono" onClick={() => onTranspose(-1)}>
        <Icon name="minus" />
      </button>
      <output className="transpose-control__value" aria-live="polite" aria-label="Transposición">
        {/* Keyed so a change replays the small highlight animation. */}
        {/* Without a known key the semitone offset is the main value. */}
        <span key={`${practiceKey}${semitones}`} className="transpose-control__key">
          {practiceKey ?? formatSemitones(semitones)}
        </span>
        <span className="transpose-control__offset">{practiceKey ? formatSemitones(semitones) : 'semitonos'}</span>
      </output>
      <button type="button" className="icon-button" aria-label="Subir un semitono" onClick={() => onTranspose(1)}>
        <Icon name="add" />
      </button>
    </div>
  );
}
