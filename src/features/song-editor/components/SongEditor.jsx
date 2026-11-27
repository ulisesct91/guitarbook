import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { createId } from '../../../utils/createId.js';
import { formatChord, getDiatonicChords, isValidKey } from '../../music-engine/index.js';
import { applyConflictResolutions, reconcileLyrics } from '../utils/anchorReconciliation.js';
import { collectChordSymbols, contentSignature, ensureContentIds } from '../utils/contentEdits.js';
import { clearLyricsDraft, readLyricsDraft, writeLyricsDraft } from '../utils/lyricsDraftStorage.js';
import { parseLyricsText, serializeSections } from '../utils/lyricsText.js';
import AnchorConflictDialog from './AnchorConflictDialog.jsx';
import ChordPlacementEditor from './ChordPlacementEditor.jsx';
import LyricsTextEditor from './LyricsTextEditor.jsx';

const EDITOR_MODES = Object.freeze({ LYRICS: 'lyrics', CHORDS: 'chords' });
const AUTOSAVE_DELAY_MS = 800;

/**
 * Owns the editor state for one song. The content is edited locally and
 * every change is handed to `saveContent`; the live song from the database
 * is only used to initialize the editor.
 */
export default function SongEditor({ song, originalKey, saveContent, onDraftPendingChange = () => {} }) {
  const [initialDraft] = useState(() => readLyricsDraft(song.id));
  const [sections, setSections] = useState(song.sections);
  const [mode, setMode] = useState(initialDraft !== null || song.sections.length === 0 ? EDITOR_MODES.LYRICS : EDITOR_MODES.CHORDS);
  const [draft, setDraft] = useState(() => initialDraft ?? serializeSections(song.sections));
  const [recoveredDraft, setRecoveredDraft] = useState(initialDraft !== null);
  const [pendingConflicts, setPendingConflicts] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const savedSignature = useRef(contentSignature(song.sections));
  // Lyrics typed in this session and not applied yet (autosave waits for a pause in typing).
  const [draftPending, setDraftPending] = useState(false);

  const keyChords = useMemo(() => (isValidKey(originalKey) ? getDiatonicChords(originalKey) : []), [originalKey]);
  const songChords = useMemo(() => collectChordSymbols(sections, formatChord), [sections]);

  function commit(nextSections) {
    const withIds = ensureContentIds(nextSections, createId);
    const signature = contentSignature(withIds);
    if (signature === savedSignature.current) return;
    savedSignature.current = signature;
    setSections(withIds);
    // Every save is a full snapshot, so after a failure the next change saves everything again.
    saveContent(withIds).then((saved) => {
      if (!saved) savedSignature.current = null;
    });
  }

  /** Applies the lyrics draft. Returns false when chords need the user's decision. */
  function applyDraft(text) {
    const result = reconcileLyrics(sections, parseLyricsText(text));
    if (result.conflicts.length > 0) {
      setPendingConflicts(result);
      return false;
    }
    setPendingConflicts(null);
    setRecoveredDraft(false);
    setDraftPending(false);
    commit(result.sections);
    clearLyricsDraft(song.id);
    return true;
  }

  const autosaveDraft = useEffectEvent(() => applyDraft(draft));
  useEffect(() => {
    if (mode !== EDITOR_MODES.LYRICS) return undefined;
    const timeout = setTimeout(autosaveDraft, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [draft, mode]);

  function changeDraft(text) {
    setDraft(text);
    setDraftPending(true);
    writeLyricsDraft(song.id, text);
  }

  const reportDraftPending = useEffectEvent((pending) => onDraftPendingChange(pending));
  useEffect(() => reportDraftPending(draftPending), [draftPending]);

  // Leaving the editor right after typing must not leave the song without
  // those lyrics: apply them now. Ambiguous chords keep the draft stored
  // so the user resolves them on the next visit.
  const flushDraft = useEffectEvent(() => {
    if (mode === EDITOR_MODES.LYRICS && draftPending) applyDraft(draft);
  });
  useEffect(() => () => flushDraft(), []);

  function switchMode(nextMode) {
    if (nextMode === mode) return;
    if (nextMode === EDITOR_MODES.LYRICS) {
      setDraft(serializeSections(sections));
      setMode(nextMode);
      return;
    }
    if (applyDraft(draft)) {
      setMode(nextMode);
    } else {
      setReviewing({ thenMode: nextMode });
    }
  }

  function resolveConflicts(choices) {
    commit(applyConflictResolutions(pendingConflicts, choices));
    clearLyricsDraft(song.id);
    setPendingConflicts(null);
    if (reviewing?.thenMode) setMode(reviewing.thenMode);
    setReviewing(null);
  }

  function discardDraft() {
    setDraft(serializeSections(sections));
    clearLyricsDraft(song.id);
    setPendingConflicts(null);
    setRecoveredDraft(false);
  }

  return (
    <div className="song-editor">
      <div className="editor-tabs" role="group" aria-label="Modo de edición">
        <button type="button" className="editor-tabs__tab" aria-pressed={mode === EDITOR_MODES.LYRICS} onClick={() => switchMode(EDITOR_MODES.LYRICS)}>
          Letra
        </button>
        <button type="button" className="editor-tabs__tab" aria-pressed={mode === EDITOR_MODES.CHORDS} onClick={() => switchMode(EDITOR_MODES.CHORDS)}>
          Acordes
        </button>
      </div>

      {mode === EDITOR_MODES.LYRICS && recoveredDraft && (
        <StatusMessage
          title="Recuperamos cambios de letra sin guardar"
          action={
            <button type="button" className="button button--quiet" onClick={discardDraft}>
              Descartar esos cambios
            </button>
          }
        />
      )}

      {mode === EDITOR_MODES.LYRICS && pendingConflicts && !reviewing && (
        <div className="editor-notice" role="status">
          <span>
            {pendingConflicts.conflicts.length === 1
              ? 'Un acorde necesita que elijas dónde va. '
              : `${pendingConflicts.conflicts.length} acordes necesitan que elijas dónde van. `}
            La letra no se guarda hasta entonces.
          </span>
          <button type="button" className="button" onClick={() => setReviewing({ thenMode: null })}>
            Revisar acordes
          </button>
        </div>
      )}

      {mode === EDITOR_MODES.LYRICS ? (
        <LyricsTextEditor value={draft} onChange={changeDraft} />
      ) : (
        <ChordPlacementEditor sections={sections} onChange={commit} keyChords={keyChords} songChords={songChords} />
      )}

      {reviewing && pendingConflicts && (
        <AnchorConflictDialog conflicts={pendingConflicts.conflicts} onResolve={resolveConflicts} onCancel={() => setReviewing(null)} />
      )}
    </div>
  );
}
