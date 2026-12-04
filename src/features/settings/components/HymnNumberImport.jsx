import { useCallback, useRef, useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { getHymnNumberImport, InvalidHymnListError, parseHymnList } from '../services/hymnNumberImport.js';

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function describeSummary({ filled, alreadySet }) {
  if (filled === 0 && alreadySet === 0) return 'Ninguna canción de esta biblioteca coincide con los himnos del archivo.';
  const parts = [`Se completó el himnario y número de ${plural(filled, 'canción', 'canciones')}.`];
  if (alreadySet > 0) parts.push(`${plural(alreadySet, 'ya tenía', 'ya tenían')} número y no se ${alreadySet === 1 ? 'tocó' : 'tocaron'}.`);
  return parts.join(' ');
}

/** Fills hymnal and number of songs imported from a hymn list, from that same file. */
export default function HymnNumberImport() {
  const fileInputRef = useRef(null);
  const [result, setResult] = useState(null);
  const fill = useCallback(async (file) => {
    const hymns = parseHymnList(await file.text());
    const summary = await getHymnNumberImport().fillHymnNumbers(hymns);
    setResult(describeSummary(summary));
  }, []);
  const filling = useAsyncAction(fill);

  const onFileChosen = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    setResult(null);
    await filling.run(file);
  };

  return (
    <div className="settings-subsection">
      <h3 className="settings-section__subtitle">Himnarios</h3>
      <p className="settings-section__text">
        Si importaste himnos desde una lista (por ejemplo <code>himnos.json</code>), elige ese mismo archivo para completar
        el himnario y el número de cada himno. No cambia la letra, los acordes ni los números que ya hayas puesto.
      </p>
      <div className="settings-section__actions">
        <button type="button" className="button" disabled={filling.pending} onClick={() => fileInputRef.current.click()}>
          {filling.pending ? 'Completando…' : 'Completar números de himno'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-label="Lista de himnos"
          onChange={onFileChosen}
        />
      </div>
      {filling.error && (
        <StatusMessage variant="error">
          {filling.error instanceof InvalidHymnListError
            ? 'El archivo no es una lista de himnos válida.'
            : 'No se pudieron completar los números. Inténtalo de nuevo.'}
        </StatusMessage>
      )}
      {result && <StatusMessage>{result}</StatusMessage>}
    </div>
  );
}
