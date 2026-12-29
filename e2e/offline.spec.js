import { expect, test } from '@playwright/test';

test('works without a connection once installed', async ({ page, context }) => {
  await page.goto('/');
  // The service worker takes control after precaching the whole app.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByText('ICIAR himnario ya funciona sin conexión.')).toBeVisible();
  await page.getByRole('button', { name: 'Entendido' }).click();

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /Guitarra/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu espacio musical' })).toBeVisible();

  // Create and practise a song offline, including lazily loaded pages and chord diagrams.
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill('Sin conexión');
  await page.getByLabel('Tonalidad original').selectOption('G');
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill('[Estrofa]\nHola mundo');
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  await page.getByRole('button', { name: 'Hola', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Acorde', { exact: true }).fill('G');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.save-status')).toHaveText('Guardado');
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await page.getByRole('link', { name: 'Practicar canción' }).click();

  await page.locator('.practice__lyrics').getByRole('button', { name: 'G', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('img', { name: /^Diagrama de G\./ })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/songs');
  await expect(page.getByRole('link', { name: /Sin conexión/ })).toBeVisible();
});
