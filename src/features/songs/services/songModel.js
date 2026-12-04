import { formatChord, formatKey, parseKey, tryParseChord } from '../../music-engine/index.js';

export const SECTION_TYPES = Object.freeze({
  INTRO: 'intro',
  VERSE: 'verse',
  PRE_CHORUS: 'pre-chorus',
  CHORUS: 'chorus',
  BRIDGE: 'bridge',
  INSTRUMENTAL: 'instrumental',
  OUTRO: 'outro',
  CUSTOM: 'custom',
});

export const EDITABLE_SONG_FIELDS = Object.freeze([
  'title',
  'artist',
  'original_key',
  'category',
  'hymnal',
  'hymn_number',
  'is_favorite',
  'tag_ids',
]);

export const HYMNAL_MAX_LENGTH = 60;
export const HYMN_NUMBER_MAX = 99999;

export class SongValidationError extends Error {
  constructor(issues) {
    super(`Invalid song data: ${issues.map((issue) => `${issue.path} ${issue.message}`).join('; ')}`);
    this.name = 'SongValidationError';
    this.issues = issues;
  }
}

function optionalText(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

/**
 * Validates and normalizes song metadata. With `partial`, only the provided
 * fields are checked and returned (used for updates).
 */
export function normalizeSongMetadata(input, { partial = false } = {}) {
  const issues = [];
  const result = {};
  const has = (field) => !partial || Object.hasOwn(input, field);

  for (const field of Object.keys(input)) {
    if (!EDITABLE_SONG_FIELDS.includes(field) && field !== 'sections') {
      issues.push({ path: field, message: 'is not an editable song field' });
    }
  }

  if (has('title')) {
    result.title = optionalText(input.title);
    if (!result.title) issues.push({ path: 'title', message: 'is required' });
  }
  if (has('artist')) result.artist = optionalText(input.artist);
  if (has('category')) result.category = optionalText(input.category);

  if (has('hymnal')) {
    result.hymnal = optionalText(input.hymnal);
    if (result.hymnal && result.hymnal.length > HYMNAL_MAX_LENGTH) {
      issues.push({ path: 'hymnal', message: `must be at most ${HYMNAL_MAX_LENGTH} characters` });
    }
  }

  if (has('hymn_number')) {
    // Forms send text; "" means no number.
    const raw = typeof input.hymn_number === 'string' ? input.hymn_number.trim() : input.hymn_number;
    const number = raw === undefined || raw === null || raw === '' ? null : /^\d+$/.test(String(raw)) ? Number(raw) : NaN;
    if (number !== null && !(Number.isInteger(number) && number >= 1 && number <= HYMN_NUMBER_MAX)) {
      issues.push({ path: 'hymn_number', message: `must be a whole number from 1 to ${HYMN_NUMBER_MAX}` });
    }
    result.hymn_number = number;
  }

  if (has('original_key')) {
    const key = optionalText(input.original_key);
    result.original_key = null;
    if (key) {
      try {
        result.original_key = formatKey(parseKey(key));
      } catch {
        issues.push({ path: 'original_key', message: `"${key}" is not a valid key` });
      }
    }
  }

  if (has('tag_ids')) {
    const value = input.tag_ids ?? [];
    if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || id === '')) {
      issues.push({ path: 'tag_ids', message: 'must be a list of tag ids' });
    } else {
      // A set, kept sorted so the same tags always compare equal (sync, backups).
      result.tag_ids = [...new Set(value)].sort();
    }
  }

  if (has('is_favorite')) {
    const value = input.is_favorite ?? false;
    if (typeof value !== 'boolean') issues.push({ path: 'is_favorite', message: 'must be a boolean' });
    result.is_favorite = value;
  }

  if (issues.length) throw new SongValidationError(issues);
  return result;
}

function validateAnchor(chord, lyrics, path, issues) {
  const { anchor_text: text, anchor_start: start, anchor_end: end, char_position: position } = chord;
  const anchorFields = [text, start, end];

  // Chords without an anchor (line start, instrumental lines) carry no anchor fields at all.
  if (anchorFields.every((field) => field === null || field === undefined)) return;
  if (anchorFields.some((field) => field === null || field === undefined)) {
    issues.push({ path, message: 'anchor_text, anchor_start and anchor_end must be set together' });
    return;
  }
  if (!isNonNegativeInteger(start) || !isNonNegativeInteger(end) || start >= end || end > lyrics.length) {
    issues.push({ path, message: 'anchor range is outside the line lyrics' });
    return;
  }
  if (lyrics.slice(start, end) !== text) {
    issues.push({ path, message: `anchor_text "${text}" does not match the lyrics at ${start}-${end}` });
  }
  if (position < start || position >= end) {
    issues.push({ path, message: 'char_position must fall inside its anchor' });
  }
}

function normalizeChordEvent(chord, lyrics, path, issues) {
  const parsed = tryParseChord(formatChord({ root: chord.root ?? '', quality: chord.quality ?? '', bass: chord.bass ?? null }));
  const sameParts =
    parsed.ok &&
    parsed.chord.root === chord.root &&
    parsed.chord.quality === (chord.quality ?? '') &&
    parsed.chord.bass === (chord.bass ?? null);
  if (!sameParts) issues.push({ path, message: 'is not a valid chord (root, quality, bass)' });

  if (!isNonNegativeInteger(chord.char_position) || chord.char_position > lyrics.length) {
    issues.push({ path: `${path}.char_position`, message: 'must be an integer within the line' });
  } else {
    validateAnchor(chord, lyrics, path, issues);
  }

  return {
    id: chord.id,
    root: chord.root,
    quality: chord.quality ?? '',
    bass: chord.bass ?? null,
    char_position: chord.char_position,
    anchor_text: chord.anchor_text ?? null,
    anchor_start: chord.anchor_start ?? null,
    anchor_end: chord.anchor_end ?? null,
  };
}

function normalizeLine(line, path, issues) {
  const lyrics = typeof line.lyrics === 'string' ? line.lyrics : '';
  if (typeof line.lyrics !== 'string') issues.push({ path: `${path}.lyrics`, message: 'must be a string' });
  if (/[\r\n]/.test(lyrics)) issues.push({ path: `${path}.lyrics`, message: 'must be a single line' });

  const chords = Array.isArray(line.chords) ? line.chords : [];
  return {
    id: line.id,
    lyrics,
    chords: chords.map((chord, index) => normalizeChordEvent(chord, lyrics, `${path}.chords[${index}]`, issues)),
  };
}

function normalizeSection(section, path, issues) {
  if (!Object.values(SECTION_TYPES).includes(section.type)) {
    issues.push({ path: `${path}.type`, message: `"${section.type}" is not a section type` });
  }
  const name = optionalText(section.name);
  if (section.type === SECTION_TYPES.CUSTOM && !name) {
    issues.push({ path: `${path}.name`, message: 'is required for custom sections' });
  }

  const lines = Array.isArray(section.lines) ? section.lines : [];
  return {
    id: section.id,
    type: section.type,
    name,
    lines: lines.map((line, index) => normalizeLine(line, `${path}.lines[${index}]`, issues)),
  };
}

/**
 * Validates song content (sections -> lines -> chord events), assigns missing
 * ids and rejects duplicated ones. Positions follow array order.
 */
export function normalizeSongContent(sections, createId) {
  if (!Array.isArray(sections)) throw new SongValidationError([{ path: 'sections', message: 'must be an array' }]);

  const issues = [];
  const seenIds = new Set();
  const assignId = (entity, path) => {
    if (entity.id === undefined || entity.id === null) {
      entity.id = createId();
    } else if (typeof entity.id !== 'string' || seenIds.has(entity.id)) {
      issues.push({ path: `${path}.id`, message: 'must be a unique string' });
    }
    seenIds.add(entity.id);
  };

  const normalized = sections.map((section, index) => normalizeSection(section, `sections[${index}]`, issues));
  normalized.forEach((section, sectionIndex) => {
    const sectionPath = `sections[${sectionIndex}]`;
    assignId(section, sectionPath);
    section.lines.forEach((line, lineIndex) => {
      const linePath = `${sectionPath}.lines[${lineIndex}]`;
      assignId(line, linePath);
      line.chords.forEach((chord, chordIndex) => assignId(chord, `${linePath}.chords[${chordIndex}]`));
    });
  });

  if (issues.length) throw new SongValidationError(issues);
  return normalized;
}
