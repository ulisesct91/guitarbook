import { getSectionLabel } from '../../songs/components/songLabels.js';

/** Only the words: the same sections and lines as for guitar, without chords. */
export default function SingLyrics({ sections, style }) {
  return (
    <div className="sing-lyrics" style={style}>
      {sections.map((section) => {
        const lines = section.lines.filter((line) => line.lyrics.trim() !== '');
        if (lines.length === 0) return null;
        return (
          <section key={section.id} className="sing-lyrics__section">
            <h2 className="sing-lyrics__label">{getSectionLabel(section)}</h2>
            {lines.map((line) => (
              <p key={line.id} className="sing-lyrics__line">
                {line.lyrics}
              </p>
            ))}
          </section>
        );
      })}
    </div>
  );
}
