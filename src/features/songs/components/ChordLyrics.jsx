import { formatChord } from '../../music-engine/index.js';
import { buildLineSegments, groupSegmentsForDisplay } from '../utils/lineSegments.js';
import { getSectionLabel } from './songLabels.js';

/**
 * Read-only lyrics with each chord above the character it belongs to.
 * `renderChord` turns a stored chord into its displayed symbol (e.g. transposed).
 */
export default function ChordLyrics({ sections, renderChord = formatChord, className = '', style }) {
  return (
    <div className={`chord-lyrics ${className}`} style={style}>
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

  const groups = groupSegmentsForDisplay(buildLineSegments(line.lyrics, line.chords), (segment) =>
    segment.chords.map(renderChord).join(' '),
  );

  return (
    <p className="chord-line">
      {groups.map((group) => (
        <span key={group.start} className="chord-seg">
          {hasChords && <span className="chord-seg__chord">{group.label}</span>}
          <span className="chord-seg__text">{group.text}</span>
        </span>
      ))}
    </p>
  );
}
