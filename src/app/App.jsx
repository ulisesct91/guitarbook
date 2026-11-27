import { RouterProvider } from 'react-router';
import AppProviders from './providers.jsx';
import { router } from './router.jsx';

export default function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
