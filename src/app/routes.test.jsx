import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './routes.jsx';

function renderPath(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return renderToString(<RouterProvider router={router} />);
}

describe('routes', () => {
  it.each([
    ['/', 'Inicio'],
    ['/songs', 'Canciones'],
    ['/songs/new', 'Nueva canción'],
    ['/songs/abc', 'Canción'],
    ['/songs/abc/edit', 'Editar canción'],
    ['/playlists', 'Listas'],
    ['/playlists/xyz', 'Lista'],
    ['/chords', 'Acordes'],
    ['/settings', 'Ajustes'],
    ['/does-not-exist', 'Página no encontrada'],
  ])('renders %s inside the app layout', (path, title) => {
    const html = renderPath(path);
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain('class="side-nav"');
    expect(html).toContain('class="bottom-nav"');
  });

  it('passes route params to detail pages', () => {
    expect(renderPath('/songs/abc')).toContain('Identificador: abc');
  });

  it('shows five items in the mobile navigation', () => {
    const bottomNav = renderPath('/').split('class="bottom-nav"')[1];
    expect(bottomNav.match(/<li>/g)).toHaveLength(5);
  });
});
