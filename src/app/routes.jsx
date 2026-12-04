import AppLayout from '../components/layout/AppLayout.jsx';
import NotFoundPage from '../components/layout/NotFoundPage.jsx';
import ModeChooserPage from '../components/layout/ModeChooserPage.jsx';
import RouteErrorPage from '../components/layout/RouteErrorPage.jsx';
import HomeEntry from './HomeEntry.jsx';
import SongsPage from '../features/songs/pages/SongsPage.jsx';
import NewSongPage from '../features/songs/pages/NewSongPage.jsx';
import SongPage from '../features/songs/pages/SongPage.jsx';
import PlaylistsPage from '../features/playlists/pages/PlaylistsPage.jsx';
import PlaylistPage from '../features/playlists/pages/PlaylistPage.jsx';
import PracticePage from '../features/practice/pages/PracticePage.jsx';
import SingSearchPage from '../features/sing/pages/SingSearchPage.jsx';
import SingSongPage from '../features/sing/pages/SingSongPage.jsx';

// Pages used less often while playing load on demand, so the library and
// practice mode open faster. The service worker precaches them for offline use.
const lazyPage = (load) => async () => ({ Component: (await load()).default });

export const routes = [
  // Practice and sing mode are screens of their own, without the app navigation.
  { path: '/songs/:id/practice', element: <PracticePage />, errorElement: <RouteErrorPage /> },
  { path: '/modo', element: <ModeChooserPage />, errorElement: <RouteErrorPage /> },
  { path: '/cantar', element: <SingSearchPage />, errorElement: <RouteErrorPage /> },
  { path: '/cantar/:id', element: <SingSongPage />, errorElement: <RouteErrorPage /> },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <HomeEntry /> },
          { path: 'songs', element: <SongsPage /> },
          { path: 'songs/new', element: <NewSongPage /> },
          { path: 'songs/:id', element: <SongPage /> },
          { path: 'songs/:id/edit', lazy: lazyPage(() => import('../features/songs/pages/EditSongPage.jsx')) },
          { path: 'playlists', element: <PlaylistsPage /> },
          { path: 'playlists/:id', element: <PlaylistPage /> },
          { path: 'chords', lazy: lazyPage(() => import('../features/chord-library/pages/ChordsPage.jsx')) },
          { path: 'settings', lazy: lazyPage(() => import('../features/settings/pages/SettingsPage.jsx')) },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
