import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

async function createSong(page, title, lyrics = '[Estrofa]\nHola mundo') {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill(lyrics);
  await expect(page.locator('.save-status')).toHaveText('Guardado');
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

test('deleted songs go to the trash and can be restored', async ({ page }) => {
  await createSong(page, 'Para la papelera');
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await expect(page.getByText('Irá a la papelera; puedes restaurarla desde Ajustes.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/songs$/);
  await expect(page.getByRole('link', { name: /Para la papelera/ })).toHaveCount(0);

  await page.goto('/settings');
  const trash = page.getByRole('list', { name: 'Canciones eliminadas' });
  await expect(trash.getByText('Para la papelera')).toBeVisible();
  await page.getByRole('button', { name: 'Restaurar Para la papelera' }).click();
  await expect(page.getByText('«Para la papelera» vuelve a estar en tu biblioteca.')).toBeVisible();
  await expect(page.getByText('La papelera está vacía.')).toBeVisible();

  await page.goto('/songs');
  await expect(page.getByRole('link', { name: /Para la papelera/ })).toBeVisible();
});

test('downloads a backup and restores it, asking about songs that changed', async ({ page }) => {
  await createSong(page, 'Respaldada');

  await page.goto('/settings');
  await expect(page.getByText('Todavía no has descargado ninguna copia.')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar copia' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^guitarbook-copia-\d{4}-\d{2}-\d{2}\.json$/);
  const backupPath = await download.path();
  const backup = JSON.parse(await readFile(backupPath, 'utf8'));
  expect(backup.data.songs.map((song) => song.title)).toContain('Respaldada');
  await expect(page.getByText(/^Última copia:/)).toBeVisible();

  // Change the song after the backup, then restore the older copy.
  await page.goto('/songs');
  await page.getByRole('link', { name: /Respaldada/ }).click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByText('Datos de la canción').click();
  await page.getByLabel('Título').fill('Respaldada y editada');
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  await expect(page.locator('.save-status')).toHaveText('Guardado');

  await page.goto('/settings');
  await page.getByLabel('Archivo de copia de seguridad').setInputFiles(backupPath);
  const dialog = page.getByRole('dialog', { name: 'Restaurar copia de seguridad' });
  await expect(dialog.getByText(/1 canción es distinta/)).toBeVisible();
  await expect(dialog.getByText('Respaldada y editada (en la copia: «Respaldada»)')).toBeVisible();
  await expect(dialog.getByLabel('Conservar las de este dispositivo')).toBeChecked();
  await dialog.getByLabel('Guardar ambas').check();
  await dialog.getByRole('button', { name: 'Restaurar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Restauración completada: 1 guardada como copia/)).toBeVisible();

  await page.goto('/songs');
  await expect(page.getByRole('link', { name: /Respaldada y editada/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Respaldada \(copia\)/ })).toBeVisible();
});

test('rejects files that are not backups without changing anything', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Archivo de copia de seguridad').setInputFiles({
    name: 'otra-cosa.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(page.getByText('Ese archivo no es una copia de seguridad de ICIAR himnario.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('permanently deletes a song from the trash after confirmation', async ({ page }) => {
  await createSong(page, 'Borrar para siempre');
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/songs$/);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Eliminar definitivamente Borrar para siempre' }).click();
  const confirm = page.getByRole('dialog', { name: '¿Eliminar «Borrar para siempre» para siempre?' });
  await expect(confirm.getByText('Se borrará de este y de todos tus dispositivos. No se puede deshacer.')).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('list', { name: 'Canciones eliminadas' }).getByText('Borrar para siempre')).toBeVisible();

  await page.getByRole('button', { name: 'Eliminar definitivamente Borrar para siempre' }).click();
  await confirm.getByRole('button', { name: 'Eliminar para siempre' }).click();
  await expect(page.getByText('La papelera está vacía.')).toBeVisible();
});

test('explains that sync is optional when it is not configured', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Sincronización' })).toBeVisible();
  await expect(page.getByText(/La sincronización entre dispositivos no está configurada/)).toBeVisible();
});
