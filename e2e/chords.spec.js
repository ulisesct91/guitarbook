import { expect, test } from '@playwright/test';

test('chord library shows validated voicings and alternatives', async ({ page }) => {
  await page.goto('/chords');
  await expect(page.getByRole('heading', { level: 2, name: 'C', exact: true })).toBeVisible();
  const diagrams = page.getByRole('img', { name: /^Diagrama de C\./ });
  await expect(diagrams.first()).toHaveAccessibleName(/cuerda 5ª \(La\): traste 3, dedo 3/);
  expect(await diagrams.count()).toBeGreaterThan(1);

  await page.getByRole('group', { name: 'Tipo' }).getByRole('button', { name: 'Menor' }).click();
  await expect(page).toHaveURL(/acorde=Cm/);
  await expect(page.getByRole('img', { name: /^Diagrama de Cm\./ }).first()).toBeVisible();

  const search = page.getByLabel('Buscar acorde');
  await search.fill('G/B');
  await page.getByRole('button', { name: 'Ver', exact: true }).click();
  await expect(page.getByRole('img', { name: /^Diagrama de G\/B\./ }).first()).toBeVisible();

  await search.fill('H7');
  await expect(page.getByText('No reconozco ese acorde.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver', exact: true })).toBeDisabled();
});

test('tapping a chord in practice mode shows the diagram of the transposed chord', async ({ page }) => {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill('Diagramas');
  await page.getByLabel('Tonalidad original').selectOption('G');
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill('[Estrofa]\nHola mundo');
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  for (const [word, symbol] of [['Hola', 'G'], ['mundo', 'Em']]) {
    await page.getByRole('button', { name: word, exact: true }).click();
    await page.getByRole('dialog').getByLabel('Acorde', { exact: true }).fill(symbol);
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  }
  await expect(page.locator('.save-status')).toHaveText('Guardado');
  await page.getByRole('link', { name: 'Ver canción' }).click();

  await page.getByRole('button', { name: 'Subir un semitono' }).click();
  await page.getByRole('button', { name: 'Subir un semitono' }).click();
  await page.locator('.practice__lyrics').getByRole('button', { name: 'A', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'A' });
  await expect(dialog.getByRole('img', { name: /^Diagrama de A\./ })).toBeVisible();
  await expect(dialog.getByText(/^Posición 1 de \d+$/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Posición siguiente' }).click();
  await expect(dialog.getByText(/^Posición 2 de \d+$/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog).toBeHidden();

  await page.getByText('Acordes de la canción (2)').click();
  await expect(page.getByRole('button', { name: 'A: ver posiciones' })).toBeVisible();
  await page.getByRole('button', { name: 'F#m: ver posiciones' }).click();
  await expect(page.getByRole('dialog', { name: 'F#m' }).getByRole('img', { name: /^Diagrama de F#m\./ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});
