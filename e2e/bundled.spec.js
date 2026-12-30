import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const { songs } = JSON.parse(readFileSync('public/himnario.json', 'utf8'));

test('a new user finds the songs that come with the app, also after reloading', async ({ page }) => {
  await page.goto('/cantar');
  await expect(page.getByText(`${songs.length} canciones`)).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByText(`${songs.length} canciones`)).toBeVisible();

  await page.getByRole('searchbox', { name: 'Buscar por título, letra o número' }).fill('Cuan Grande es El');
  await page.getByRole('list', { name: 'Himnos' }).getByRole('link').first().click();
  await expect(page).toHaveURL(/\/cantar\/[0-9a-f-]+/);
});
