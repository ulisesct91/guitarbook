import { useId } from 'react';

export default function LyricsTextEditor({ value, onChange }) {
  const helpId = useId();
  return (
    <div className="lyrics-editor">
      <label htmlFor="lyrics-text" className="visually-hidden">
        Letra de la canción
      </label>
      <p id={helpId} className="editor-hint">
        Pega la letra completa. Deja una línea en blanco entre secciones y nómbralas con una línea como{' '}
        <code>[Coro]</code>, <code>[Estrofa 2]</code> o <code>[Puente]</code>. Los cambios se guardan solos.
      </p>
      <textarea
        id="lyrics-text"
        className="lyrics-editor__textarea"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={helpId}
        placeholder={'[Estrofa]\nPrimera línea de la canción\nSegunda línea\n\n[Coro]\n…'}
        spellCheck={false}
      />
    </div>
  );
}
