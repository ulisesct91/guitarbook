import { describeVoicing, getBarreSpans } from '../services/voicingLayout.js';

const STRING_GAP = 16;
const FRET_GAP = 20;
const LEFT = 22;
const TOP = 26;
const FRETS_SHOWN = 4;
const STRINGS = 6;
const WIDTH = LEFT + STRING_GAP * (STRINGS - 1) + 14;
const HEIGHT = TOP + FRET_GAP * FRETS_SHOWN + 8;
const DOT_RADIUS = 6.5;

const stringX = (string) => LEFT + string * STRING_GAP;
const fretY = (fret) => TOP + (fret - 0.5) * FRET_GAP;

/**
 * Guitar chord box: strings run vertically (low E on the left), frets
 * horizontally. A thick nut is drawn when the shape starts at the 1st fret,
 * otherwise the starting fret number is shown on the left.
 */
export default function ChordDiagram({ voicing, name, size = 'medium' }) {
  const barres = getBarreSpans(voicing);
  const barreCovered = new Set(barres.flatMap((barre) => barre.strings));

  return (
    <svg
      className={`chord-diagram chord-diagram--${size}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={describeVoicing(voicing, name)}
    >
      {voicing.baseFret === 1 ? (
        <rect className="chord-diagram__nut" x={LEFT - 1} y={TOP - 4} width={STRING_GAP * (STRINGS - 1) + 2} height={4} />
      ) : (
        <text className="chord-diagram__base-fret" x={LEFT - 8} y={fretY(1) + 4} textAnchor="end">
          {voicing.baseFret}
        </text>
      )}

      {Array.from({ length: FRETS_SHOWN + 1 }, (_, fret) => (
        <line
          key={`fret-${fret}`}
          className="chord-diagram__line"
          x1={LEFT}
          x2={stringX(STRINGS - 1)}
          y1={TOP + fret * FRET_GAP}
          y2={TOP + fret * FRET_GAP}
        />
      ))}
      {Array.from({ length: STRINGS }, (_, string) => (
        <line
          key={`string-${string}`}
          className="chord-diagram__line"
          x1={stringX(string)}
          x2={stringX(string)}
          y1={TOP}
          y2={TOP + FRETS_SHOWN * FRET_GAP}
        />
      ))}

      {voicing.frets.map((fret, string) => {
        if (fret > 0) return null;
        const x = stringX(string);
        return fret < 0 ? (
          <text key={`open-${string}`} className="chord-diagram__muted" x={x} y={TOP - 10} textAnchor="middle">
            ×
          </text>
        ) : (
          <circle key={`open-${string}`} className="chord-diagram__open" cx={x} cy={TOP - 14} r={4} />
        );
      })}

      {barres.map((barre) => {
        const from = stringX(barre.from);
        const to = stringX(barre.to);
        return (
          <g key={`barre-${barre.fret}`}>
            <rect
              className="chord-diagram__dot"
              x={from - DOT_RADIUS}
              y={fretY(barre.fret) - DOT_RADIUS}
              width={to - from + DOT_RADIUS * 2}
              height={DOT_RADIUS * 2}
              rx={DOT_RADIUS}
            />
            {barre.finger > 0 && (
              <text className="chord-diagram__finger" x={(from + to) / 2} y={fretY(barre.fret) + 3.5} textAnchor="middle">
                {barre.finger}
              </text>
            )}
          </g>
        );
      })}

      {voicing.frets.map((fret, string) => {
        if (fret <= 0 || barreCovered.has(string)) return null;
        const finger = voicing.fingers[string];
        return (
          <g key={`dot-${string}`}>
            <circle className="chord-diagram__dot" cx={stringX(string)} cy={fretY(fret)} r={DOT_RADIUS} />
            {finger > 0 && (
              <text className="chord-diagram__finger" x={stringX(string)} y={fretY(fret) + 3.5} textAnchor="middle">
                {finger}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
