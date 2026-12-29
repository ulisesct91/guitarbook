import { isSungLine } from '../utils/singPacing.js';
import { singSectionId } from '../utils/singSections.js';

/**
 * Only the words: the same sections and lines as for guitar, without chords.
 * The section number is a quiet badge beside its name, apart from the words.
 * Lines that only name a part ("CORO", "2") are marked so the bar skips them.
 * `sections` comes from describeSingSections.
 */
export default function SingLyrics({ sections, ref }) {
  return (
    <div className="sing-lyrics" ref={ref}>
      {sections.map((section) => (
        <section key={section.id} id={singSectionId(section.id)} className="sing-lyrics__section">
          <h2 className="sing-lyrics__label">
            {section.label}
            {section.number && <span className="sing-lyrics__number">{section.number}</span>}
          </h2>
          {section.lines.map((line) => (
            <p key={line.id} className="sing-lyrics__line" data-cue={isSungLine(line.lyrics) ? undefined : ''}>
              {line.lyrics}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
