import { formatChord } from '../../music-engine/index.js';
import { buildLineSegments } from '../utils/lineSegments.js';
import { getSectionLabel } from './songLabels.js';

/** Read-only lyrics with each chord above the character it belongs to. */
export default function ChordLyrics({ sections, renderChord = formatChord }) {
  return (
    <div className="chord-lyrics">
      {sections.map((section) => (
        <section key={section.id} className="chord-lyrics__section">
          <h2 className="section-title">{getSectionLabel(section)}</h2>
          {section.lines.map((line) => (
            <ChordLine key={line.id} line={line} renderChord={renderChord} />
          ))}
        </section>
      ))}
    </div>
  );
}

function ChordLine({ line, renderChord }) {
  const hasChords = line.chords.length > 0;
  if (!hasChords && line.lyrics.trim() === '') return null;

  return (
    <p className="chord-line">
      {buildLineSegments(line.lyrics, line.chords).map((segment) => (
        <span key={`${segment.start}-${segment.end}`} className="chord-seg">
          {hasChords && <span className="chord-seg__chord">{segment.chords.map(renderChord).join(' ')}</span>}
          <span className="chord-seg__text">{segment.text}</span>
        </span>
      ))}
    </p>
  );
}
