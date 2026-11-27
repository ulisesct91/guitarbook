import { expect, test } from '@playwright/test';

async function createSong(page, title, artist = '') {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill(title);
  if (artist) await page.getByLabel('Artista').fill(artist);
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill(`[Estrofa]\nLetra de ${title}`);
  await expect(page.locator('.save-status')).toHaveText('Guardado');
}

async function createPlaylist(page, name) {
  await page.goto('/playlists');
  await page.locator('.page-header').getByRole('button', { name: 'Nueva lista' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nueva lista' });
  await dialog.getByLabel('Nombre').fill(name);
  await dialog.getByRole('button', { name: 'Crear lista' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const songTitles = (page) => page.getByRole('list', { name: 'Canciones de la lista' }).locator('.song-list__title');

test('creates a playlist, adds, reorders and removes songs', async ({ page }) => {
  await createSong(page, 'Primera');
  await createSong(page, 'Segunda');
  await createSong(page, 'Tercera');

  await page.goto('/playlists');
  await expect(page.getByText('Todavía no tienes listas')).toBeVisible();
  await page.locator('.page-header').getByRole('button', { name: 'Nueva lista' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Crear lista' }).click();
  await expect(page.getByText('Escribe un nombre para la lista.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();

  await createPlaylist(page, 'Para practicar');
  await expect(page.getByText('La lista está vacía')).toBeVisible();

  await page.getByRole('button', { name: 'Añadir canciones' }).click();
  const picker = page.getByRole('dialog', { name: 'Añadir canciones a «Para practicar»' });
  await picker.getByLabel(/Tercera/).check();
  await picker.getByLabel(/Primera/).check();
  await picker.getByRole('searchbox').fill('seg');
  await picker.getByLabel(/Segunda/).check();
  await picker.getByRole('button', { name: 'Añadir 3' }).click();
  await expect(picker).toBeHidden();
  await expect(songTitles(page)).toHaveText(['Tercera', 'Primera', 'Segunda']);
  await expect(page.getByText('3 canciones')).toBeVisible();

  await page.getByRole('button', { name: 'Subir Primera' }).click();
  await expect(songTitles(page)).toHaveText(['Primera', 'Tercera', 'Segunda']);
  // Reordering works from the keyboard: focus stays on the moved song's button.
  await page.getByRole('button', { name: 'Bajar Primera' }).focus();
  await page.keyboard.press('Enter');
  await expect(songTitles(page)).toHaveText(['Tercera', 'Primera', 'Segunda']);
  await page.keyboard.press('Enter');
  await expect(songTitles(page)).toHaveText(['Tercera', 'Segunda', 'Primera']);

  await page.getByRole('button', { name: 'Quitar Segunda de la lista' }).click();
  await expect(songTitles(page)).toHaveText(['Tercera', 'Primera']);

  await page.getByRole('button', { name: 'Añadir canciones' }).click();
  await expect(page.getByRole('dialog').getByText('Ya está en la lista')).toHaveCount(2);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();

  // Still there after a reload: everything is stored locally.
  await page.reload();
  await expect(songTitles(page)).toHaveText(['Tercera', 'Primera']);
  await page.goto('/songs');
  await expect(page.getByRole('link', { name: /Segunda/ })).toBeVisible();
});

test('plays through a playlist with previous and next', async ({ page }) => {
  await createSong(page, 'Uno');
  await createSong(page, 'Dos');
  await createPlaylist(page, 'Domingo');
  await page.getByRole('button', { name: 'Añadir canciones' }).click();
  await page.getByRole('dialog').getByLabel(/Uno/).check();
  await page.getByRole('dialog').getByLabel(/Dos/).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Añadir 2' }).click();

  await page.getByRole('link', { name: 'Practicar la lista' }).click();
  await expect(page).toHaveURL(/\/practice\?lista=/);
  await expect(page.getByRole('heading', { level: 1, name: 'Uno' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Lista Domingo' });
  await expect(nav).toContainText('1 de 2');
  await expect(nav.getByRole('link', { name: /Anterior/ })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Siguiente: Dos' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dos' })).toBeVisible();
  await expect(nav).toContainText('2 de 2');
  await expect(nav.getByRole('link', { name: /Siguiente/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Domingo', exact: true }).first().click();
  await expect(page).toHaveURL(/\/playlists\//);
  await expect(page.getByRole('heading', { level: 1, name: 'Domingo' })).toBeVisible();
});

test('adds a song to playlists from the song page', async ({ page }) => {
  await createSong(page, 'Desde la canción');
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Añadir a listas' }).click();
  const dialog = page.getByRole('dialog', { name: 'Listas con «Desde la canción»' });
  await dialog.getByLabel('Nombre de la nueva lista').fill('Fáciles');
  await dialog.getByRole('button', { name: 'Crear y añadir' }).click();
  await expect(dialog.getByLabel('Fáciles')).toBeChecked();
  await dialog.getByLabel('Fáciles').uncheck();
  await expect(dialog.getByLabel('Fáciles')).not.toBeChecked();
  await dialog.getByLabel('Fáciles').check();
  await dialog.getByRole('button', { name: 'Listo' }).click();

  await page.goto('/playlists');
  await expect(page.getByRole('link', { name: /Fáciles\s*1 canción/ })).toBeVisible();
});

test('renames, deletes and restores a playlist without touching its songs', async ({ page }) => {
  await createSong(page, 'Se queda');
  await createPlaylist(page, 'Vieja');
  await page.getByRole('button', { name: 'Añadir canciones' }).click();
  await page.getByRole('dialog').getByLabel(/Se queda/).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Añadir 1' }).click();

  await page.getByRole('button', { name: 'Renombrar' }).click();
  await page.getByRole('dialog').getByLabel('Nombre').fill('Nueva');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Nueva' })).toBeVisible();

  await page.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('Las canciones no se borran. Puedes restaurar la lista desde Ajustes.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/playlists$/);
  await expect(page.getByText('Todavía no tienes listas')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Restaurar lista Nueva' }).click();
  await expect(page.getByText('La lista «Nueva» vuelve a estar disponible.')).toBeVisible();
  await page.goto('/playlists');
  await page.getByRole('link', { name: /Nueva/ }).click();
  await expect(songTitles(page)).toHaveText(['Se queda']);
});

test('shows songs in the trash as unavailable in the playlist', async ({ page }) => {
  await createSong(page, 'A la papelera');
  await createPlaylist(page, 'Con borrada');
  await page.getByRole('button', { name: 'Añadir canciones' }).click();
  await page.getByRole('dialog').getByLabel(/A la papelera/).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Añadir 1' }).click();
  const playlistUrl = page.url();

  await page.getByRole('link', { name: /A la papelera/ }).click();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/songs$/);

  await page.goto(playlistUrl);
  const list = page.getByRole('list', { name: 'Canciones de la lista' });
  await expect(list.getByText('En la papelera')).toBeVisible();
  await expect(list.getByRole('link')).toHaveCount(0);
  await expect(page.getByText('0 canciones')).toBeVisible();
});
