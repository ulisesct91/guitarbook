import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.jsx';
import { requestPersistentStorage } from './infrastructure/database/storagePersistence.js';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './styles/editor.css';
import './styles/practice.css';
import './styles/chords.css';
import './styles/settings.css';
import './styles/playlists.css';
import './styles/home.css';
import './styles/tags.css';
import './styles/sing.css';

requestPersistentStorage();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
