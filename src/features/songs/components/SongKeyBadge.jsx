/** Original key, plus the key it is practised in when transposed ("G → A"). */
export default function SongKeyBadge({ keys }) {
  if (!keys.original) return null;
  return (
    <span className="key-badge" title={keys.current ? 'Tonalidad original → tonalidad de práctica' : 'Tonalidad original'}>
      <span className="visually-hidden">Tonalidad </span>
      {keys.original}
      {keys.current && (
        <>
          <span aria-hidden="true">→</span>
          <span className="visually-hidden">, tocando en </span>
          <span className="key-badge__current">{keys.current}</span>
        </>
      )}
    </span>
  );
}
