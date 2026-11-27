import AppLayout from '../components/layout/AppLayout.jsx';
import NotFoundPage from '../components/layout/NotFoundPage.jsx';
import HomePage from '../features/songs/pages/HomePage.jsx';
import SongsPage from '../features/songs/pages/SongsPage.jsx';
import NewSongPage from '../features/songs/pages/NewSongPage.jsx';
import SongPage from '../features/songs/pages/SongPage.jsx';
import EditSongPage from '../features/songs/pages/EditSongPage.jsx';
import PlaylistsPage from '../features/playlists/pages/PlaylistsPage.jsx';
import PlaylistPage from '../features/playlists/pages/PlaylistPage.jsx';
import ChordsPage from '../features/chord-library/pages/ChordsPage.jsx';
import SettingsPage from '../features/settings/pages/SettingsPage.jsx';

export const routes = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'songs', element: <SongsPage /> },
      { path: 'songs/new', element: <NewSongPage /> },
      { path: 'songs/:id', element: <SongPage /> },
      { path: 'songs/:id/edit', element: <EditSongPage /> },
      { path: 'playlists', element: <PlaylistsPage /> },
      { path: 'playlists/:id', element: <PlaylistPage /> },
      { path: 'chords', element: <ChordsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
