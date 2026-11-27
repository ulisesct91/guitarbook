/**
 * A "word" is any run of non-whitespace characters, so punctuation stays
 * attached ("amor,"). Chord anchors and anchor reconciliation both rely on
 * this single definition.
 */
export function tokenizeWords(lyrics) {
  return Array.from(lyrics.matchAll(/\S+/g), (match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

export function isWholeWord(lyrics, start, end) {
  const before = start === 0 || /\s/.test(lyrics[start - 1]);
  const after = end === lyrics.length || /\s/.test(lyrics[end]);
  return before && after && start < end && !/\s/.test(lyrics.slice(start, end));
}

export function findWordAt(lyrics, position) {
  return tokenizeWords(lyrics).find((word) => position >= word.start && position < word.end) ?? null;
}

export function findWholeWordOccurrences(lyrics, text) {
  return tokenizeWords(lyrics).filter((word) => word.text === text);
}
