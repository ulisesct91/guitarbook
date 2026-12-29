import { FONT_SIZE, stepFontSize } from '../utils/practiceSettings.js';

/**
 * A− / A+ for the lyrics size; shares the per-song preference with practice mode.
 * With `showSigns`, the buttons read "A−" and "A+" instead of a small and a large A.
 */
export default function TextSizeControl({ fontSize, onChange, className = '', showSigns = false }) {
  const resizeBy = (direction) => onChange((current) => ({ font_size: stepFontSize(current.font_size, direction) }));

  return (
    <div className={`text-size-control ${className}`} role="group" aria-label="Tamaño de letra">
      <button
        type="button"
        className="icon-button text-size-control__button"
        aria-label="Reducir tamaño de letra"
        data-tooltip="Letra más pequeña"
        disabled={fontSize <= FONT_SIZE.MIN}
        onClick={() => resizeBy(-1)}
      >
        <span aria-hidden="true">{showSigns ? 'A−' : 'A'}</span>
      </button>
      <button
        type="button"
        className="icon-button text-size-control__button text-size-control__button--large"
        aria-label="Aumentar tamaño de letra"
        data-tooltip="Letra más grande"
        disabled={fontSize >= FONT_SIZE.MAX}
        onClick={() => resizeBy(1)}
      >
        <span aria-hidden="true">{showSigns ? 'A+' : 'A'}</span>
      </button>
    </div>
  );
}
