import { useState } from 'react';
import { useSearchParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import { formatChord, tryParseChord } from '../../music-engine/index.js';
import ChordVoicings from '../components/ChordVoicings.jsx';

const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const QUALITIES = [
  ['', 'Mayor'],
  ['m', 'Menor'],
  ['7', '7'],
  ['m7', 'm7'],
  ['maj7', 'maj7'],
  ['sus2', 'sus2'],
  ['sus4', 'sus4'],
  ['add9', 'add9'],
  ['6', '6'],
  ['9', '9'],
  ['dim', 'dim'],
  ['aug', 'aug'],
];
const DEFAULT_SYMBOL = 'C';

export default function ChordsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const symbol = searchParams.get('acorde') || DEFAULT_SYMBOL;
  const parsed = tryParseChord(symbol);
  const chord = parsed.ok ? parsed.chord : null;

  const showChord = (next) => setSearchParams({ acorde: formatChord(next) }, { replace: true });

  return (
    <>
      <PageHeader title="Acordes" description="Diagramas verificados y posiciones alternativas." />

      <ChordSearch key={symbol} initialValue={symbol} onSubmit={(next) => setSearchParams({ acorde: next }, { replace: true })} />

      {chord && (
        <>
          <ChipGroup label="Nota">
            {ROOTS.map((root) => (
              <Chip key={root} selected={chord.root === root} onClick={() => showChord({ root, quality: chord.quality, bass: null })}>
                {root}
              </Chip>
            ))}
          </ChipGroup>
          <ChipGroup label="Tipo">
            {QUALITIES.map(([quality, label]) => (
              <Chip
                key={label}
                selected={chord.quality === quality && !chord.bass}
                onClick={() => showChord({ root: chord.root, quality, bass: null })}
              >
                {label}
              </Chip>
            ))}
          </ChipGroup>

          <h2 className="chord-page__title">{formatChord(chord)}</h2>
          <ChordVoicings key={symbol} chord={chord} layout="grid" />
        </>
      )}
    </>
  );
}

function ChordSearch({ initialValue, onSubmit }) {
  const [value, setValue] = useState(initialValue);
  const parsed = tryParseChord(value);
  const invalid = value.trim() !== '' && !parsed.ok;

  return (
    <form
      className="chord-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed.ok) onSubmit(formatChord(parsed.chord));
      }}
    >
      <div className="form-field chord-search__field">
        <label htmlFor="chord-search-input">Buscar acorde</label>
        <input
          id="chord-search-input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Por ejemplo: F#m7, G/B, Cadd9"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck="false"
          aria-invalid={invalid}
          aria-describedby={invalid ? 'chord-search-error' : undefined}
        />
        {invalid && (
          <p id="chord-search-error" className="form-field__error">
            No reconozco ese acorde.
          </p>
        )}
      </div>
      <button type="submit" className="button button--primary" disabled={!parsed.ok}>
        Ver
      </button>
    </form>
  );
}

function ChipGroup({ label, children }) {
  return (
    <div className="chip-group" role="group" aria-label={label}>
      {children}
    </div>
  );
}

function Chip({ selected, onClick, children }) {
  return (
    <button type="button" className="chip" aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
