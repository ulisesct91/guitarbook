/**
 * Longest-common-subsequence alignment between two sequences.
 * Returns an array where result[i] is the index in `b` matched to a[i], or -1.
 * Common prefix and suffix are trimmed first, so typical edits (a few
 * characters changed in a line, a few lines changed in a song) stay cheap.
 */
export function alignSequences(a, b, equals = Object.is) {
  const mapping = new Array(a.length).fill(-1);

  let prefix = 0;
  while (prefix < a.length && prefix < b.length && equals(a[prefix], b[prefix])) {
    mapping[prefix] = prefix;
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    equals(a[a.length - 1 - suffix], b[b.length - 1 - suffix])
  ) {
    mapping[a.length - 1 - suffix] = b.length - 1 - suffix;
    suffix += 1;
  }

  const rows = a.length - prefix - suffix;
  const cols = b.length - prefix - suffix;
  if (rows === 0 || cols === 0) return mapping;

  // lengths[i][j] = LCS length of a[prefix+i..] and b[prefix+j..] (middle part only).
  const width = cols + 1;
  const lengths = new Uint32Array((rows + 1) * width);
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      lengths[i * width + j] = equals(a[prefix + i], b[prefix + j])
        ? lengths[(i + 1) * width + j + 1] + 1
        : Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1]);
    }
  }

  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (equals(a[prefix + i], b[prefix + j])) {
      mapping[prefix + i] = prefix + j;
      i += 1;
      j += 1;
    } else if (lengths[(i + 1) * width + j] >= lengths[i * width + j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return mapping;
}

/**
 * Character alignment between two strings (see alignSequences). Works on
 * UTF-16 code units so indices match String#slice and stored char positions.
 */
export function alignCharacters(oldText, newText) {
  return alignSequences(oldText.split(''), newText.split(''));
}

const MIN_LINE_SIMILARITY = 0.4;

/** Share of characters two lines have in common (Dice coefficient over the LCS), 0..1. */
export function lineSimilarity(a, b) {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  const common = alignCharacters(a, b).filter((index) => index !== -1).length;
  return (2 * common) / (a.length + b.length);
}

/**
 * Pairs the unmatched lines of one gap as edited versions of each other,
 * keeping their order and maximizing total similarity. Lines that are not
 * similar enough stay unpaired (treated as inserted or removed).
 */
function pairGap(gapOld, gapNew, oldLines, newLines) {
  const rows = gapOld.length;
  const cols = gapNew.length;
  const width = cols + 1;
  const score = new Float64Array((rows + 1) * width);
  const similarity = (i, j) => lineSimilarity(oldLines[gapOld[i]], newLines[gapNew[j]]);
  const similarities = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => similarity(i, j)));

  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      const skip = Math.max(score[(i + 1) * width + j], score[i * width + j + 1]);
      const match = similarities[i][j] >= MIN_LINE_SIMILARITY ? similarities[i][j] + score[(i + 1) * width + j + 1] : -1;
      score[i * width + j] = Math.max(skip, match);
    }
  }

  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    const sim = similarities[i][j];
    if (sim >= MIN_LINE_SIMILARITY && score[i * width + j] === sim + score[(i + 1) * width + j + 1]) {
      pairs.push([gapOld[i], gapNew[j]]);
      i += 1;
      j += 1;
    } else if (score[(i + 1) * width + j] >= score[i * width + j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pairs;
}

/**
 * Pairs old lines with new lines: identical lines are matched by LCS, then
 * the unmatched lines inside each gap are paired by similarity (edited
 * versions of each other). Returns, for each new line, the index of its old
 * line or -1, plus the old line indices that have no counterpart.
 */
export function pairLines(oldLines, newLines) {
  const exact = alignSequences(oldLines, newLines);
  const newToOld = new Array(newLines.length).fill(-1);
  const removed = [];

  let previousOld = -1;
  let previousNew = -1;
  const anchors = exact
    .map((newIndex, oldIndex) => [oldIndex, newIndex])
    .filter(([, newIndex]) => newIndex !== -1);
  anchors.push([oldLines.length, newLines.length]);

  for (const [anchorOld, anchorNew] of anchors) {
    const gapOld = [];
    const gapNew = [];
    for (let o = previousOld + 1; o < anchorOld; o += 1) gapOld.push(o);
    for (let n = previousNew + 1; n < anchorNew; n += 1) gapNew.push(n);

    const paired = new Set();
    for (const [oldIndex, newIndex] of pairGap(gapOld, gapNew, oldLines, newLines)) {
      newToOld[newIndex] = oldIndex;
      paired.add(oldIndex);
    }
    removed.push(...gapOld.filter((oldIndex) => !paired.has(oldIndex)));

    if (anchorOld < oldLines.length) newToOld[anchorNew] = anchorOld;
    previousOld = anchorOld;
    previousNew = anchorNew;
  }

  return { newToOld, removed };
}
