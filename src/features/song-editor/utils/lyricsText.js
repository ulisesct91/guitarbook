import { SECTION_TYPES } from '../../songs/services/songModel.js';

const HEADER_PATTERN = /^\s*\[([^\]]+)\]\s*$/;

// Labels written when serializing; they must also appear in SECTION_ALIASES.
const CANONICAL_LABELS = {
  [SECTION_TYPES.INTRO]: 'Intro',
  [SECTION_TYPES.VERSE]: 'Estrofa',
  [SECTION_TYPES.PRE_CHORUS]: 'Pre-coro',
  [SECTION_TYPES.CHORUS]: 'Coro',
  [SECTION_TYPES.BRIDGE]: 'Puente',
  [SECTION_TYPES.INSTRUMENTAL]: 'Instrumental',
  [SECTION_TYPES.OUTRO]: 'Final',
};

// Spanish and English names. Longer aliases come first so "pre-coro" wins over "coro".
const SECTION_ALIASES = [
  ['pre-chorus', SECTION_TYPES.PRE_CHORUS],
  ['pre chorus', SECTION_TYPES.PRE_CHORUS],
  ['prechorus', SECTION_TYPES.PRE_CHORUS],
  ['pre-coro', SECTION_TYPES.PRE_CHORUS],
  ['pre coro', SECTION_TYPES.PRE_CHORUS],
  ['precoro', SECTION_TYPES.PRE_CHORUS],
  ['introduccion', SECTION_TYPES.INTRO],
  ['intro', SECTION_TYPES.INTRO],
  ['estrofa', SECTION_TYPES.VERSE],
  ['verso', SECTION_TYPES.VERSE],
  ['verse', SECTION_TYPES.VERSE],
  ['estribillo', SECTION_TYPES.CHORUS],
  ['chorus', SECTION_TYPES.CHORUS],
  ['coro', SECTION_TYPES.CHORUS],
  ['bridge', SECTION_TYPES.BRIDGE],
  ['puente', SECTION_TYPES.BRIDGE],
  ['instrumental', SECTION_TYPES.INSTRUMENTAL],
  ['interludio', SECTION_TYPES.INSTRUMENTAL],
  ['solo', SECTION_TYPES.INSTRUMENTAL],
  ['outro', SECTION_TYPES.OUTRO],
  ['final', SECTION_TYPES.OUTRO],
  ['coda', SECTION_TYPES.OUTRO],
];

function normalizeLabel(label) {
  return label.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** "[Coro]" -> chorus without name; "[Coro final]" -> chorus named "Coro final"; "[Rap]" -> custom "Rap". */
export function parseSectionHeader(label) {
  const trimmed = label.trim();
  const normalized = normalizeLabel(trimmed);
  for (const [alias, type] of SECTION_ALIASES) {
    if (normalized === alias) {
      return { type, name: normalizeLabel(CANONICAL_LABELS[type]) === alias ? null : trimmed };
    }
    if (normalized.startsWith(`${alias} `)) return { type, name: trimmed };
  }
  return { type: SECTION_TYPES.CUSTOM, name: trimmed };
}

export function formatSectionHeader(section) {
  return `[${section.name ?? CANONICAL_LABELS[section.type] ?? section.type}]`;
}

/**
 * Converts pasted text into sections. Blank lines separate sections, and a
 * line like "[Coro]" starts a new section of that type. Blocks without a
 * header are verses. A header with no lyrics gets one empty line so chords
 * can be placed on it (intros, instrumentals).
 */
export function parseLyricsText(text) {
  const sections = [];
  let current = null;

  const closeSection = () => {
    if (current && current.lines.length === 0) current.lines.push({ lyrics: '' });
    current = null;
  };

  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.replace(/\s+$/, '');
    const header = line.match(HEADER_PATTERN);

    if (header) {
      closeSection();
      current = { ...parseSectionHeader(header[1]), lines: [] };
      sections.push(current);
    } else if (line.trim() === '') {
      closeSection();
    } else {
      if (!current) {
        current = { type: SECTION_TYPES.VERSE, name: null, lines: [] };
        sections.push(current);
      }
      current.lines.push({ lyrics: line });
    }
  }
  closeSection();
  return sections;
}

export function serializeSections(sections) {
  return sections
    .map((section) => {
      const lyrics = section.lines.map((line) => line.lyrics);
      const onlyEmptyLine = lyrics.length === 1 && lyrics[0].trim() === '';
      return [formatSectionHeader(section), ...(onlyEmptyLine ? [] : lyrics)].join('\n');
    })
    .join('\n\n');
}
