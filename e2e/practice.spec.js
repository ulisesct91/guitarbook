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
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Hola, acorde G' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'cruel, acorde G/B' })).toBeVisible();

  await page.getByRole('link', { name: 'Ver canción' }).click();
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

  await autoScroll.click();
  await expect(autoScroll).toHaveAttribute('aria-pressed', 'false');
  const stoppedAt = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBe(stoppedAt);
});

test('enters and leaves the distraction-free view', async ({ page }) => {
  await createSongWithChords(page, SIMPLE);
  await page.getByRole('button', { name: 'Pantalla completa' }).click();

  const practice = page.locator('.practice');
  await expect(practice).toHaveClass(/practice--focus/);
  await expect(page.locator('.practice__focus-title')).toContainText('Práctica');
  // The practice view covers the page header and navigation.
  const headerCovered = await page.evaluate(() => {
    const box = document.querySelector('h1').getBoundingClientRect();
    const topElement = document.elementFromPoint(box.left + 5, box.top + box.height / 2);
    return Boolean(topElement?.closest('.practice'));
  });
  expect(headerCovered).toBe(true);

  await page.getByRole('button', { name: 'Salir de pantalla completa' }).click();
  await expect(practice).not.toHaveClass(/practice--focus/);
  await expect(page.getByRole('heading', { level: 1, name: 'Práctica' })).toBeVisible();
});

test('transposes by semitones when the song has no key', async ({ page }) => {
  await createSongWithChords(page, { ...SIMPLE, key: null });
  await expect(page.getByTestId('practice-key')).toHaveText('Original');

  await page.getByRole('button', { name: 'Bajar un semitono' }).click();
  await expect(chordLabels(page)).toHaveText(['F#', 'C#7', 'F#/A#']);
  await expect(page.getByTestId('practice-key')).toHaveText('−1 semitonos');
});
