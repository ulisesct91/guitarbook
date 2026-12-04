import { expect, test } from '@playwright/test';

async function createSongWithChords(page, { key = 'G', lyrics, chords }) {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill('Práctica');
  if (key) await page.getByLabel('Tonalidad original').selectOption(key);
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill(lyrics);
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();

  for (const [word, symbol] of chords) {
    await page.getByRole('button', { name: word, exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Acorde', { exact: true }).fill(symbol);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.locator('.save-status')).toHaveText('Guardado');
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await page.getByRole('link', { name: 'Practicar canción' }).click();
}

function chordLabels(page) {
  return page.locator('.practice__lyrics .chord-seg__chord:not(:empty)');
}

const SIMPLE = { lyrics: '[Estrofa]\nHola mundo cruel', chords: [['Hola', 'G'], ['mundo', 'D7'], ['cruel', 'G/B']] };

test('transposes chords for display without changing the stored song', async ({ page }) => {
  await createSongWithChords(page, SIMPLE);
  await expect(chordLabels(page)).toHaveText(['G', 'D7', 'G/B']);
  await expect(page.getByTestId('practice-key')).toHaveText('G');

  const up = page.getByRole('button', { name: 'Subir un semitono' });
  await up.click();
  await up.click();
  await expect(chordLabels(page)).toHaveText(['A', 'E7', 'A/C#']);
  await expect(page.getByTestId('practice-key')).toHaveText('A (+2)');

  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByLabel('Tocar en').selectOption('Bb');
  await expect(chordLabels(page)).toHaveText(['Bb', 'F7', 'Bb/D']);

  await page.getByLabel('Notación').selectOption('sharps');
  await expect(chordLabels(page)).toHaveText(['A#', 'F7', 'A#/D']);
  await expect(page.getByTestId('practice-key')).toHaveText('A# (+3)');

  // The practice settings are remembered for this song...
  await page.reload();
  await expect(chordLabels(page)).toHaveText(['A#', 'F7', 'A#/D']);

  // ...while the stored chords are untouched.
  await page.getByRole('link', { name: 'Salir de la práctica' }).click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Hola, acorde G' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'cruel, acorde G/B' })).toBeVisible();

  await page.getByRole('link', { name: 'Ver canción' }).click();
  await page.getByRole('link', { name: 'Practicar canción' }).click();
  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByRole('button', { name: 'Volver al tono original' }).click();
  await expect(chordLabels(page)).toHaveText(['G', 'D7', 'G/B']);
});

test('changes and remembers the text size', async ({ page }) => {
  await createSongWithChords(page, SIMPLE);
  const lyrics = page.locator('.practice__lyrics');
  await expect(lyrics).toHaveAttribute('style', /--lyrics-scale: 1;?/);

  await page.getByRole('button', { name: 'Aumentar tamaño de letra' }).click();
  await page.getByRole('button', { name: 'Aumentar tamaño de letra' }).click();
  await expect(lyrics).toHaveAttribute('style', /--lyrics-scale: 1.2/);

  await page.reload();
  await expect(page.locator('.practice__lyrics')).toHaveAttribute('style', /--lyrics-scale: 1.2/);
});

test('scrolls automatically and stops on demand', async ({ page }) => {
  const lines = Array.from({ length: 80 }, (_, index) => `Linea numero ${index + 1} de la cancion`).join('\n');
  await createSongWithChords(page, { lyrics: `[Estrofa]\n${lines}`, chords: [['Linea', 'Am']] });

  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.getByLabel(/Velocidad de desplazamiento/).fill('10');
  await page.getByRole('button', { name: 'Más opciones' }).click();

  const autoScroll = page.getByRole('button', { name: 'Desplazamiento automático' });
  await autoScroll.click();
  await expect(autoScroll).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeGreaterThan(30);

  // While scrolling, the speed changes right from the toolbar.
  const speed = page.getByRole('group', { name: 'Velocidad de desplazamiento' });
  await expect(speed.getByRole('button', { name: 'Más rápido' })).toBeDisabled();
  await speed.getByRole('button', { name: 'Más lento' }).click();
  await speed.getByRole('button', { name: 'Más lento' }).click();
  await expect(speed.getByLabel('Velocidad 8')).toBeVisible();
  await speed.getByRole('button', { name: 'Más rápido' }).click();
  await expect(speed.getByLabel('Velocidad 9')).toBeVisible();

  await autoScroll.click();
  await expect(speed).toHaveCount(0);
  await expect(autoScroll).toHaveAttribute('aria-pressed', 'false');
  const stoppedAt = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBe(stoppedAt);
});

test('practises on its own screen without the app navigation', async ({ page }) => {
  await createSongWithChords(page, SIMPLE);
  await expect(page).toHaveURL(/\/songs\/[0-9a-f-]{36}\/practice$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Práctica' })).toBeVisible();
  await expect(page.locator('.side-nav, .bottom-nav')).toHaveCount(0);

  await page.getByRole('link', { name: 'Salir de la práctica' }).click();
  await expect(page).toHaveURL(/\/songs\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('link', { name: 'Practicar canción' })).toBeVisible();
});

test('transposes by semitones when the song has no key', async ({ page }) => {
  await createSongWithChords(page, { ...SIMPLE, key: null });
  await expect(page.getByTestId('practice-key')).toHaveText('Original');

  await page.getByRole('button', { name: 'Bajar un semitono' }).click();
  await expect(chordLabels(page)).toHaveText(['F#', 'C#7', 'F#/A#']);
  await expect(page.getByTestId('practice-key')).toHaveText('−1 semitonos');
});

test('switches practice between dark and light, remembering the choice', async ({ page }) => {
  await createSongWithChords(page, SIMPLE);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeVisible();
  await expect(html).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('link', { name: 'Salir de la práctica' }).click();
  // The rest of the app keeps its own (light) theme.
  await expect(html).toHaveAttribute('data-theme', 'light');
});
