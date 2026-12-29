import { singSectionId } from '../utils/singSections.js';

/**
 * Only the words: the same sections and lines as for guitar, without chords.
 * Section names are not shown, only announced to screen readers; a gap
 * separates the parts. `sections` comes from describeSingSections.
 */
export default function SingLyrics({ sections, ref }) {
  return (
    <div className="sing-lyrics" ref={ref}>
      {sections.map((section) => (
        <section key={section.id} id={singSectionId(section.id)} className="sing-lyrics__section">
          <h2 className="visually-hidden">
            {section.label}
            {section.number && ` ${section.number}`}
          </h2>
          {section.lines.map((line) => (
            <p key={line.id} className={`sing-lyrics__line ${line.startsPart ? 'sing-lyrics__line--part' : ''}`}>
              {line.lyrics}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
