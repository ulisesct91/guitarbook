/**
 * Placeholder shapes while local data loads. The label stays available to
 * screen readers (and to tests) while sighted users see the page's outline.
 *
 * Variants: "list" (song or playlist rows), "song" (title, key bar, lyrics).
 */
export default function Skeleton({ label, variant = 'list', rows = 6 }) {
  return (
    <div className={`skeleton skeleton--${variant}`} role="status">
      <span className="visually-hidden">{label}</span>
      {variant === 'song' ? (
        <div aria-hidden="true">
          <span className="skeleton__bar skeleton__bar--eyebrow" />
          <span className="skeleton__bar skeleton__bar--title" />
          <span className="skeleton__bar skeleton__bar--rule" />
          {Array.from({ length: rows }, (_, index) => (
            <span key={index} className="skeleton__lyric">
              <span className="skeleton__bar skeleton__bar--chord" />
              <span className="skeleton__bar skeleton__bar--line" style={{ width: `${62 + ((index * 17) % 30)}%` }} />
            </span>
          ))}
        </div>
      ) : (
        <div aria-hidden="true">
          {Array.from({ length: rows }, (_, index) => (
            <span key={index} className="skeleton__row">
              <span className="skeleton__bar skeleton__bar--row-title" style={{ width: `${45 + ((index * 23) % 35)}%` }} />
              <span className="skeleton__bar skeleton__bar--row-meta" />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
