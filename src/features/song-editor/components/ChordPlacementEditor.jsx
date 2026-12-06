import { useState } from 'react';
import { formatChord } from '../../music-engine/index.js';
import { getSectionLabel } from '../../songs/components/songLabels.js';
import { buildLineSegments } from '../../songs/utils/lineSegments.js';
import { createId } from '../../../utils/createId.js';
import { removeChord, upsertChord } from '../utils/contentEdits.js';
import { copySectionChords, findChordCopyTargets } from '../utils/copySectionChords.js';
import { extractProgression, placeSequenceChord } from '../utils/chordSequence.js';
import { tokenizeWords } from '../utils/words.js';
import ChordSequenceBar from './ChordSequenceBar.jsx';
import ChordSelectorDialog from './ChordSelectorDialog.jsx';
import CopyChordsDialog from './CopyChordsDialog.jsx';

function preview(lyrics) {
  return lyrics.length > 30 ? `${lyrics.slice(0, 30)}…` : lyrics;
}

export default function ChordPlacementEditor({ sections, onChange, keyChords, songChords }) {
  const [target, setTarget] = useState(null);
  const [copySourceId, setCopySourceId] = useState(null);
  // { source, progression, index, completed, history }: the progression is a snapshot,
  // so placing chords on the source section itself does not change it.
  const [sequence, setSequence] = useState(null);

  if (sections.length === 0) {
    return <p className="editor-hint">Primero escribe o pega la letra en la pestaña «Letra».</p>;
  }

  const saveChord = ({ id, root, quality, bass }, placement) => {
    const chord = { id: id ?? createId(), root, quality, bass: bass ?? null, ...placement };
    onChange(upsertChord(sections, target.lineId, chord));
    setTarget(null);
  };

  const deleteChord = (chord) => {
    onChange(removeChord(sections, target.lineId, chord.id));
    setTarget(null);
  };

  const copySource = sections.find((section) => section.id === copySourceId);

  const copyChords = (targetIds) => {
    onChange(copySectionChords(sections, copySourceId, targetIds, createId));
    setCopySourceId(null);
  };

  const startSequence = (section) => {
    const progression = extractProgression(section).flatMap((line, lineIndex) => line.map((chord) => ({ chord, lineIndex })));
    setSequence({ source: section, progression, index: 0, completed: false, history: [] });
  };

  const advance = (current, nextIndex) => ({
    ...current,
    index: nextIndex % current.progression.length,
    completed: nextIndex >= current.progression.length,
  });

  const placeNext = (lineId, word) => {
    const { chord } = sequence.progression[sequence.index];
    onChange(placeSequenceChord(sections, lineId, chord, word, createId));
    setSequence((current) => ({
      ...advance(current, current.index + 1),
      history: [...current.history, { sections, index: current.index }],
    }));
  };

  const undoPlacement = () => {
    const last = sequence.history.at(-1);
    onChange(last.sections);
    setSequence((current) => ({ ...current, index: last.index, completed: false, history: current.history.slice(0, -1) }));
  };

  const selectInLine = (line, selection) => {
    if (sequence) placeNext(line.id, selection.word ?? null);
    else setTarget({ lineId: line.id, ...selection });
  };

  return (
    <div className={`chord-editor ${sequence ? 'chord-editor--sequence' : ''}`}>
      {sequence ? (
        <ChordSequenceBar
          source={sequence.source}
          progression={sequence.progression}
          index={sequence.index}
          completed={sequence.completed}
          canUndo={sequence.history.length > 0}
          onJump={(index) => setSequence((current) => ({ ...current, index, completed: false }))}
          onSkip={() => setSequence((current) => advance(current, current.index + 1))}
          onUndo={undoPlacement}
          onFinish={() => setSequence(null)}
        />
      ) : (
        <p className="editor-hint">
          Toca una palabra para ponerle un acorde. Usa <span aria-hidden="true">＋</span>
          <span className="visually-hidden">el botón Añadir</span> para un acorde al inicio de la línea.
        </p>
      )}
      {sections.map((section) => (
        <section key={section.id} className="chord-editor__section">
          <div className="chord-editor__section-header">
            <h2 className="section-title">{getSectionLabel(section)}</h2>
            {!sequence && (
              <div className="chord-editor__section-actions">
                {findChordCopyTargets(sections, section.id).length > 0 && (
                  <button
                    type="button"
                    className="button button--quiet chord-editor__copy"
                    aria-label={`Copiar acordes de «${getSectionLabel(section)}» a secciones con la misma letra`}
                    onClick={() => setCopySourceId(section.id)}
                  >
                    Copiar acordes
                  </button>
                )}
                {sections.length > 1 && section.lines.some((line) => line.chords.length > 0) && (
                  <button
                    type="button"
                    className="button button--quiet chord-editor__copy"
                    aria-label={`Colocar en secuencia los acordes de «${getSectionLabel(section)}» en otra sección`}
                    onClick={() => startSequence(section)}
                  >
                    Colocar en secuencia
                  </button>
                )}
              </div>
            )}
          </div>
          {section.lines.map((line) => (
            <EditableLine key={line.id} line={line} onSelect={(selection) => selectInLine(line, selection)} />
          ))}
        </section>
      ))}

      {target && (
        <ChordSelectorDialog
          key={`${target.lineId}-${target.word?.start ?? target.chord?.id ?? 'new'}`}
          target={target}
          keyChords={keyChords}
          songChords={songChords}
          onSave={saveChord}
          onRemove={deleteChord}
          onClose={() => setTarget(null)}
        />
      )}

      {copySource && (
        <CopyChordsDialog
          source={copySource}
          targets={findChordCopyTargets(sections, copySource.id)}
          onCopy={copyChords}
          onClose={() => setCopySourceId(null)}
        />
      )}
    </div>
  );
}

function EditableLine({ line, onSelect }) {
  const words = tokenizeWords(line.lyrics);
  const segments = buildLineSegments(line.lyrics, line.chords);

  // Group consecutive segments of the same word so each word is one button.
  const groups = [];
  for (const segment of segments) {
    const last = groups.at(-1);
    if (segment.wordIndex !== null && last?.wordIndex === segment.wordIndex) last.segments.push(segment);
    else groups.push({ wordIndex: segment.wordIndex, segments: [segment] });
  }

  return (
    <div className="editable-line">
      <button
        type="button"
        className="editable-line__add"
        aria-label={`Añadir acorde al inicio de la línea «${preview(line.lyrics) || 'vacía'}»`}
        onClick={() => onSelect({ word: null, charPosition: 0 })}
      >
        +
      </button>
      <div className="chord-line chord-line--editable">
        {groups.map((group) => {
          if (group.wordIndex === null) {
            return group.segments.map((segment) => (
              <span key={`${segment.start}-${segment.end}`} className="chord-seg">
                <span className="chord-seg__chord">
                  {segment.chords.map((chord) => (
                    <button
                      key={chord.id}
                      type="button"
                      className="chord-button"
                      aria-label={`Editar acorde ${formatChord(chord)}`}
                      onClick={() => onSelect({ word: null, chord })}
                    >
                      {formatChord(chord)}
                    </button>
                  ))}
                </span>
                <span className="chord-seg__text">{segment.text}</span>
              </span>
            ));
          }

          const word = words[group.wordIndex];
          const wordChords = line.chords.filter((chord) => chord.char_position >= word.start && chord.char_position < word.end);
          const label = wordChords.length
            ? `${word.text}, acorde ${wordChords.map(formatChord).join(' y ')}`
            : word.text;

          return (
            <button
              key={`word-${word.start}`}
              type="button"
              className={`word-button ${wordChords.length ? 'word-button--has-chord' : ''}`}
              aria-label={label}
              onClick={() => onSelect({ word, chords: wordChords })}
            >
              {group.segments.map((segment) => (
                <span key={`${segment.start}-${segment.end}`} className="chord-seg">
                  <span className="chord-seg__chord">{segment.chords.map(formatChord).join(' ')}</span>
                  <span className="chord-seg__text">{segment.text}</span>
                </span>
              ))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
