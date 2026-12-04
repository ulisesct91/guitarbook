import { useEffect, useState } from 'react';
import Icon from '../../../components/ui/Icon.jsx';
import { SEARCH_DEBOUNCE_MS } from '../services/songFilters.js';

const LABEL = 'Buscar por título, artista o letra';

/**
 * Search box that owns what is typed, so fast typing is never overwritten by
 * a slower round trip through the URL. `onSearch` runs after a pause in
 * typing (at once when cleared); outside changes to `value`, such as
 * "Limpiar filtros" or going back, replace the text.
 */
export default function SongSearchField({ value, onSearch, label = LABEL }) {
  const [text, setText] = useState(value);
  const [sent, setSent] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);

  if (value !== previousValue) {
    setPreviousValue(value);
    // Our own search coming back from the URL must not undo newer keystrokes.
    if (value !== sent) {
      setText(value);
      setSent(value);
    }
  }

  useEffect(() => {
    if (text === sent) return undefined;
    const timer = setTimeout(
      () => {
        setSent(text);
        onSearch(text);
      },
      text === '' ? 0 : SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [text, sent, onSearch]);

  return (
    <label className="search-field">
      <span className="visually-hidden">{label}</span>
      <Icon name="search" size={18} />
      <input type="search" placeholder={label} value={text} onChange={(event) => setText(event.target.value)} />
    </label>
  );
}
