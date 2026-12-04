import { expect, test } from '@playwright/test';

async function createSong(page, { title, artist, key, category }) {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill(title);
  if (artist) await page.getByLabel('Artista').fill(artist);
  if (key) await page.getByLabel('Tonalidad original').selectOption(key);
  if (category) await page.getByLabel('Categoría').fill(category);
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

function songList(page) {
  return page.getByRole('list', { name: 'Canciones', exact: true });
}

test('creates the first song from the empty home page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Guitarra/ }).click();
  await expect(page.getByText('Tu cancionero está vacío')).toBeVisible();
  await page.locator('.empty-state').getByRole('link', { name: 'Añadir canción' }).click();

  await page.getByLabel('Título').fill('Wonderwall');
  await page.getByLabel('Artista').fill('Oasis');
  await page.getByLabel('Tonalidad original').selectOption('F#m');
  await page.getByRole('button', { name: 'Crear canción' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Wonderwall' })).toBeVisible();
  await expect(page).toHaveURL(/\/songs\/[0-9a-f-]{36}\/edit$/);
  await expect(page.getByLabel('Letra de la canción')).toBeVisible();

  await page.getByRole('link', { name: 'Ver canción' }).click();
  await expect(page.locator('.song-meta')).toContainText('F#m');

  await page.getByRole('link', { name: 'Canciones' }).first().click();
  await expect(songList(page).getByRole('link', { name: /Wonderwall/ })).toBeVisible();
});

test('requires a title', async ({ page }) => {
  await page.goto('/songs/new');
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await expect(page.getByText('El título es obligatorio.')).toBeVisible();
  await expect(page.getByLabel('Título')).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/songs\/new$/);
});

test('searches and filters, keeping filters and data after reload', async ({ page }) => {
  await createSong(page, { title: 'Corazón Espinado', artist: 'Santana', key: 'Am', category: 'Rock' });
  await createSong(page, { title: 'Wonderwall', artist: 'Oasis', key: 'F#m', category: 'Rock' });
  await createSong(page, { title: 'Hallelujah', artist: 'Leonard Cohen', key: 'C', category: 'Balada' });

  await page.goto('/songs');
  await expect(songList(page).getByRole('listitem')).toHaveCount(3);

  await page.getByRole('searchbox', { name: 'Buscar por título, artista o letra' }).fill('corazon');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(songList(page)).toContainText('Corazón Espinado');

  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByLabel('Categoría').selectOption('Rock');
  await expect(songList(page).getByRole('listitem')).toHaveCount(2);

  await page.getByLabel('Tonalidad').selectOption('F#m');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(page).toHaveURL(/category=Rock/);
  await expect(page).toHaveURL(/key=F%23m/);

  await page.reload();
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(songList(page)).toContainText('Wonderwall');
  await expect(page.getByText('1 de 3 canciones')).toBeVisible();
});

test('keeps the library filters when leaving and coming back, until they are cleared', async ({ page }) => {
  await createSong(page, { title: 'Wonderwall', key: 'F#m', category: 'Rock' });
  await createSong(page, { title: 'Hallelujah', key: 'C', category: 'Balada' });

  await page.goto('/songs');
  await page.getByLabel('Categoría').selectOption('Rock');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);

  // Another section, then back through the navigation (a plain /songs link).
  await page.locator('nav a[href="/"]:visible').first().click();
  await expect(page).not.toHaveURL(/\/songs/);
  await page.locator('nav a[href="/songs"]:visible').click();
  await expect(page).toHaveURL(/category=Rock/);
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(page.getByLabel('Categoría')).toHaveValue('Rock');

  // Clearing is the only way to drop them, and it sticks.
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(songList(page).getByRole('listitem')).toHaveCount(2);
  await page.locator('nav a[href="/"]:visible').first().click();
  await page.locator('nav a[href="/songs"]:visible').click();
  await expect(songList(page).getByRole('listitem')).toHaveCount(2);
  await expect(page).not.toHaveURL(/category=/);
});

test('keeps the keyboard open while typing the first search', async ({ page }) => {
  await createSong(page, { title: 'Wonderwall', category: 'Rock' });
  await createSong(page, { title: 'Hallelujah', category: 'Balada' });

  await page.goto('/songs');
  const search = page.getByRole('searchbox', { name: 'Buscar por título, artista o letra' });
  await search.click();
  await page.keyboard.type('w');
  // Past the search pause, the first search is saved and reaches the URL.
  await expect(page).toHaveURL(/q=w/);
  await expect(search).toBeFocused();
  await page.keyboard.type('onder');
  await expect(search).toHaveValue('wonder');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
});

test('marks favorites from the list and shows them on the home page', async ({ page }) => {
  await createSong(page, { title: 'Blackbird', artist: 'The Beatles' });
  await createSong(page, { title: 'Hurt', artist: 'Johnny Cash' });

  await page.goto('/songs');
  const favorite = page.getByRole('button', { name: 'Favorita: Hurt' });
  await expect(favorite).toHaveAttribute('aria-pressed', 'false');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');

  // The checkbox is controlled by the URL, which the router updates asynchronously.
  // The filter is a pill: users tap its label (the checkbox itself is visually hidden).
  const favoritesOnly = page.getByLabel('Solo favoritas');
  await page.getByText('Solo favoritas').click();
  await expect(favoritesOnly).toBeChecked();
  await expect(page).toHaveURL(/favorites=1/);
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);

  await page.goto('/');
  await page.getByRole('button', { name: /Guitarra/ }).click();
  await expect(page.getByRole('list', { name: 'Canciones favoritas' })).toContainText('Hurt');
  await expect(page.getByRole('list', { name: 'Canciones favoritas' })).not.toContainText('Blackbird');
});

test('edits song metadata from the editor', async ({ page }) => {
  await createSong(page, { title: 'Hallelujah', key: 'C' });
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await page.getByRole('link', { name: 'Editar' }).click();

  await expect(page.getByLabel('Título')).toHaveValue('Hallelujah');
  await page.getByLabel('Artista').fill('Jeff Buckley');
  await page.getByLabel('Tonalidad original').selectOption('D');
  await page.getByRole('button', { name: 'Guardar datos' }).click();

  await expect(page.locator('.page-header__description')).toHaveText('Jeff Buckley');
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await expect(page.locator('.song-meta')).toContainText('D');
});

test('asks for confirmation before deleting a song', async ({ page }) => {
  await createSong(page, { title: 'Yesterday' });
  await createSong(page, { title: 'Zombie' });
  await page.getByRole('link', { name: 'Ver canción' }).click();

  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  const dialog = page.getByRole('dialog', { name: '¿Eliminar «Zombie»?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Zombie' })).toBeVisible();

  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await dialog.getByRole('button', { name: 'Eliminar' }).click();

  await expect(page).toHaveURL(/\/songs$/);
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(songList(page)).not.toContainText('Zombie');
});

test('shows a not-found state for unknown songs', async ({ page }) => {
  await page.goto('/songs/00000000-0000-4000-8000-000000000000');
  await expect(page.getByText('Canción no encontrada')).toBeVisible();
});

test('finds songs by their lyrics, ignoring accents, punctuation and case', async ({ page }) => {
  await createSong(page, { title: 'Abre mi corazón' });
  await page.getByLabel('Letra de la canción').fill('[Estrofa]\n¡Abre Tú mi corazón!\nSaciado yo seré;');
  await expect(page.locator('.save-status')).toHaveText('Guardado');
  await createSong(page, { title: 'Otra' });

  await page.goto('/songs');
  const search = page.getByRole('searchbox', { name: 'Buscar por título, artista o letra' });
  await search.fill('SACIADO, YO SERE');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(songList(page)).toContainText('Abre mi corazón');
  await expect(songList(page)).toContainText('«Saciado yo seré;»');

  // A phrase across two lines also matches.
  await search.fill('corazon saciado');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
});

test('keeps every letter when typing fast in the search box', async ({ page }) => {
  await createSong(page, { title: 'Hay un lugar' });
  await createSong(page, { title: 'Otra canción' });
  await page.goto('/songs');

  const search = page.getByRole('searchbox', { name: 'Buscar por título, artista o letra' });
  await search.pressSequentially('hay un', { delay: 15 });
  await expect(search).toHaveValue('hay un');
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(page).toHaveURL(/q=hay\+un/);

  // Outside changes still reach the box.
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(search).toHaveValue('');
  await expect(songList(page).getByRole('listitem')).toHaveCount(2);
});
