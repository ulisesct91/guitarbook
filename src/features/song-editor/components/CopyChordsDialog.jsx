import { useState } from 'react';
import Modal from '../../../components/ui/Modal.jsx';
import { getSectionLabel } from '../../songs/components/songLabels.js';

function firstLyrics(section) {
  const text = section.lines.find((line) => line.lyrics.trim())?.lyrics ?? '';
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

function describeMatch(target) {
  if (target.matchedLines === target.totalLines) return 'Misma letra';
  return `${target.matchedLines} de ${target.totalLines} líneas iguales`;
}

/**
 * Lets the user choose which sections receive the chords of `source`.
 * Sections with exactly the same lyrics are preselected.
 */
export default function CopyChordsDialog({ source, targets, onCopy, onClose }) {
  const [selected, setSelected] = useState(
    () => new Set(targets.filter((t) => t.matchedLines === t.totalLines && !t.alreadyEqual).map((t) => t.section.id)),
  );

  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const replacing = targets.some((t) => t.replacesChords && selected.has(t.section.id));

  return (
    <Modal title={`Copiar acordes de «${getSectionLabel(source)}»`} onClose={onClose}>
      <p className="modal__description">
        Los acordes se copian a las líneas con letra idéntica. Las líneas distintas no cambian.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onCopy([...selected]);
        }}
      >
        <ul className="copy-targets">
          {targets.map((target) => (
            <li key={target.section.id}>
              <label className="copy-target">
                <input type="checkbox" checked={selected.has(target.section.id)} onChange={() => toggle(target.section.id)} />
                <span>
                  <span className="copy-target__name">
                    {getSectionLabel(target.section)} <q>{firstLyrics(target.section)}</q>
                  </span>
                  <span className="copy-target__hint">
                    {describeMatch(target)}
                    {target.alreadyEqual && ' · ya tiene estos acordes'}
                    {target.replacesChords && ' · se reemplazarán sus acordes'}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {replacing && (
          <p className="copy-targets__warning" role="status">
            Algunas líneas elegidas ya tienen otros acordes; se reemplazarán por los de «{getSectionLabel(source)}».
          </p>
        )}
        <div className="modal__actions">
          <button type="button" className="button" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={selected.size === 0}>
            Copiar acordes
          </button>
        </div>
      </form>
    </Modal>
  );
}
