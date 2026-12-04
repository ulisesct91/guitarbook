import { expect, test } from '@playwright/test';

async function createSong(page, title) {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await expect(page.getByLabel('Letra de la canción')).toBeVisible();
}

async function openSong(page, title) {
  await page.goto('/songs');
  await page.getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

function songList(page) {
  return page.getByRole('list', { name: 'Canciones', exact: true });
}

test('creates tags from a song, filters by them and manages them in settings', async ({ page }) => {
  await createSong(page, 'Cuán grande es Él');
  await createSong(page, 'Wonderwall');
  await createSong(page, 'Blackbird');

  // A song with two tags, created from the song page.
  await openSong(page, 'Cuán grande es Él');
  await page.getByRole('button', { name: 'Añadir etiqueta' }).click();
  let dialog = page.getByRole('dialog', { name: /Etiquetas de/ });
  await dialog.getByLabel('Nombre de la nueva etiqueta').fill('Domingo');
  await dialog.getByRole('button', { name: 'Crear y añadir' }).click();
  await dialog.getByLabel('Nombre de la nueva etiqueta').fill('Fácil');
  await dialog.getByRole('button', { name: 'Crear y añadir' }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Domingo' })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Fácil' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('list', { name: 'Etiquetas' })).toContainText('Domingo');

  // Another song with one of the existing tags; the third keeps none.
  await openSong(page, 'Blackbird');
  await page.getByRole('button', { name: 'Añadir etiqueta' }).click();
  dialog = page.getByRole('dialog', { name: /Etiquetas de/ });
  await dialog.getByText('Fácil').click();
  await expect(dialog.getByRole('checkbox', { name: 'Fácil' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Listo' }).click();

  // Filter: favourites first, then tags.
  await page.goto('/songs');
  const pills = page.locator('.song-filters__row .filter-pill');
  await expect(pills.nth(0)).toContainText('Solo favoritas');
  await expect(pills.nth(1)).toContainText('Etiquetas');
  await page.getByRole('combobox', { name: 'Etiqueta', exact: true }).selectOption({ label: 'Fácil' });
  await expect(songList(page).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Etiqueta', exact: true }).selectOption({ label: 'Domingo' });
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(songList(page)).toContainText('Cuán grande es Él');
  await page.getByRole('combobox', { name: 'Etiqueta', exact: true }).selectOption({ label: 'Con alguna etiqueta' });
  await expect(songList(page).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Etiqueta', exact: true }).selectOption({ label: 'Sin etiquetas' });
  await expect(songList(page).getByRole('listitem')).toHaveCount(1);
  await expect(songList(page)).toContainText('Wonderwall');
  // Filters are kept between visits; clear them for the steps below.
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();

  // Taking a tag off a song.
  await openSong(page, 'Cuán grande es Él');
  await page.getByRole('button', { name: 'Editar etiquetas' }).click();
  dialog = page.getByRole('dialog', { name: /Etiquetas de/ });
  await dialog.getByText('Domingo').click();
  await expect(dialog.getByRole('checkbox', { name: 'Domingo' })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('list', { name: 'Etiquetas' })).not.toContainText('Domingo');

  // Rename and delete (with undo) in settings.
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Renombrar Fácil' }).click();
  await page.getByLabel('Nuevo nombre para Fácil').fill('Sencilla');
  await page.getByRole('button', { name: 'Guardar' }).click();
  const tagList = page.getByRole('list', { name: 'Tus etiquetas' });
  await expect(tagList).toContainText('Sencilla');
  await expect(tagList).toContainText('2 canciones');

  await page.getByRole('button', { name: 'Eliminar Sencilla' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar etiqueta' }).click();
  await expect(tagList).not.toContainText('Sencilla');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(tagList).toContainText('Sencilla');

  // Tags survive a reload (stored locally).
  await page.reload();
  await expect(page.getByRole('list', { name: 'Tus etiquetas' })).toContainText('Sencilla');
});
