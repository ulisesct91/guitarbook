import { Navigate } from 'react-router';
import HomePage from '../features/songs/pages/HomePage.jsx';
import { useAppModeStore } from '../store/appModeStore.js';

/** Guitar home; when the app has just opened, first the guitar / sing choice. */
export default function HomeEntry() {
  const choicePending = useAppModeStore((state) => state.choicePending);
  return choicePending ? <Navigate to="/modo" replace /> : <HomePage />;
}
