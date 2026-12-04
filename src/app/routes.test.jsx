import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './routes.jsx';

// Data is loaded in effects, which do not run during server rendering, so
// data-driven pages render their loading state here. Behaviour with real data
// is covered by the Playwright end-to-end tests.
// Lazy pages resolve during router initialization, before rendering.
async function renderPath(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  if (!router.state.initialized) {
    await new Promise((resolve) => {
      const unsubscribe = router.subscribe((state) => {
        if (state.initialized) {
          unsubscribe();
          resolve();
        }
      });
    });
  }
  return renderToString(<RouterProvider router={router} />);
}

describe('routes', () => {
  it.each([
    ['/', '<h1>Tu espacio musical</h1>'],
    ['/songs', '<h1>Mis canciones</h1>'],
    ['/songs/new', '<h1>Nueva canción</h1>'],
    ['/songs/abc', 'Cargando canción…'],
    ['/songs/abc/edit', 'Cargando canción…'],
    ['/playlists', '<h1>Mis listas</h1>'],
    ['/playlists/xyz', 'Cargando lista…'],
    ['/chords', '<h1>Acordes</h1>'],
    ['/settings', '<h1>Ajustes</h1>'],
    ['/does-not-exist', '<h1>Página no encontrada</h1>'],
  ])('renders %s inside the app layout', async (path, expected) => {
    const html = await renderPath(path);
    expect(html).toContain(expected);
    expect(html).toContain('class="side-nav"');
    expect(html).toContain('class="bottom-nav"');
  });

  it('renders the practice screen without the app navigation', async () => {
    const html = await renderPath('/songs/abc/practice');
    expect(html).toContain('class="practice-page"');
    expect(html).toContain('Cargando canción…');
    expect(html).not.toContain('class="side-nav"');
    expect(html).not.toContain('class="bottom-nav"');
  });

  it.each([
    ['/modo', '¿Qué quieres hacer?'],
    ['/cantar', 'Cargando himnos…'],
    ['/cantar/abc', 'Cargando canción…'],
  ])('renders %s on its own, without the guitar navigation', async (path, expected) => {
    const html = await renderPath(path);
    expect(html).toContain(expected);
    expect(html).not.toContain('class="side-nav"');
    expect(html).not.toContain('class="bottom-nav"');
  });

  it('shows five items in the mobile navigation', async () => {
    const bottomNav = (await renderPath('/')).split('class="bottom-nav"')[1];
    expect(bottomNav.match(/<li>/g)).toHaveLength(5);
  });
});
