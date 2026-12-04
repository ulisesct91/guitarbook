// Desktop shows the full labels; mobile keeps the five short items required
// by the product spec (Home, Songs, Add, Playlists, Settings).
export const NAVIGATION_ITEMS = [
  { to: '/', label: 'Inicio', shortLabel: 'Inicio', icon: 'home', end: true, mobile: true },
  { to: '/songs', label: 'Mis canciones', shortLabel: 'Canciones', icon: 'songs', end: true, mobile: true },
  { to: '/playlists', label: 'Mis listas', shortLabel: 'Listas', icon: 'playlists', mobile: true },
  { to: '/chords', label: 'Biblioteca de acordes', shortLabel: 'Acordes', icon: 'chords', mobile: false },
  { to: '/songs/new', label: 'Añadir canción', shortLabel: 'Añadir', icon: 'add', end: true, mobile: true },
];

export const ADD_SONG_ITEM = NAVIGATION_ITEMS.find((item) => item.to === '/songs/new');

export const SETTINGS_ITEM = { to: '/settings', label: 'Ajustes', shortLabel: 'Ajustes', icon: 'settings', mobile: true };

/** Mobile order: Inicio, Canciones, Añadir, Listas, Ajustes. */
export const MOBILE_ITEMS = ['/', '/songs', '/songs/new', '/playlists', '/settings'].map((to) =>
  [...NAVIGATION_ITEMS, SETTINGS_ITEM].find((item) => item.to === to),
);

/** Switch to sing mode (lyrics only), outside the guitar navigation. */
export const SING_MODE_ITEM = Object.freeze({ to: '/cantar', label: 'Modo cantar', icon: 'sing' });
