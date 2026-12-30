async function sha1Hex(text) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Stable UUID (version 5 layout) from the hex SHA-1 of a text key. */
export function stableIdFromSha1Hex(hex) {
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** The same text always gives the same UUID, on any device. */
export async function stableIdFromText(text) {
  return stableIdFromSha1Hex(await sha1Hex(text));
}

/**
 * Copies sections giving each section and line an id derived from the song id
 * and its order: the UUID of the song with its first block replaced by a
 * counter. Two devices that build the same song get the same ids.
 */
export function withPositionalIds(songId, sections) {
  let count = 0;
  const nextId = () => {
    count += 1;
    return `${count.toString(16).padStart(8, '0')}${songId.slice(8)}`;
  };
  return sections.map((section) => ({
    ...section,
    id: nextId(),
    lines: section.lines.map((line) => ({ ...line, id: nextId() })),
  }));
}
