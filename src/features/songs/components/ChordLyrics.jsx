import { Fragment } from 'react';
import { formatChord } from '../../music-engine/index.js';
import { buildLineSegments, groupIntoUnbreakableRuns, groupSegmentsForDisplay } from '../utils/lineSegments.js';
import { getSectionLabel } from './songLabels.js';

/**
 * Read-only lyrics with each chord above the character it belongs to.
 * `renderChord` turns a stored chord into its displayed symbol (e.g. transposed).
 * With `onChordSelect`, chords become buttons that report the stored chord.
 */
export default function ChordLyrics({ sections, renderChord = formatChord, onChordSelect, className = '', style }) {
  return (
    <div className={`chord-lyrics ${className}`} style={style}>
      {sections.map((section) => (
        <section key={section.id} className="chord-lyrics__section">
          <h2 className="section-title">{getSectionLabel(section)}</h2>
          {section.lines.map((line) => (
            <ChordLine key={line.id} line={line} renderChord={renderChord} onChordSelect={onChordSelect} />
          ))}
        </section>
      ))}
    </div>
  );
}

function ChordLine({ line, renderChord, onChordSelect }) {
  const hasChords = line.chords.length > 0;
  if (!hasChords && line.lyrics.trim() === '') return null;

  const groups = groupSegmentsForDisplay(buildLineSegments(line.lyrics, line.chords), (segment) =>
    segment.chords.map(renderChord).join(' '),
  );

  return (
    <p className="chord-line">
      {groupIntoUnbreakableRuns(groups).map((run) => (
        <span key={run[0].start} className="chord-word">
          {run.map((group) => (
            <span key={group.start} className="chord-seg">
              {hasChords && (
                <span className="chord-seg__chord">
                  {onChordSelect
                    ? group.chords.map((chord, index) => (
                        <Fragment key={chord.id}>
                          {index > 0 && ' '}
                          <button type="button" className="chord-button" onClick={() => onChordSelect(chord)}>
                            {renderChord(chord)}
                          </button>
                        </Fragment>
                      ))
                    : group.label}
                </span>
              )}
              <span className="chord-seg__text">{group.text}</span>
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
