export function formatChord({ root, quality = '', bass = null }) {
  if (!root) throw new TypeError('A chord needs a root note to be formatted');
  return bass ? `${root}${quality}/${bass}` : `${root}${quality}`;
}
