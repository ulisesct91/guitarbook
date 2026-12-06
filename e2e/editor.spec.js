import { expect, test } from '@playwright/test';

const LYRICS = '[Estrofa]\nHola mundo cruel\nOtra linea mas\n\n[Coro]\nLa la la';

async function createSongWithLyrics(page, { title = 'Prueba', key, lyrics = LYRICS } = {}) {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill(title);
  if (key) await page.getByLabel('Tonalidad original').selectOption(key);
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill(lyrics);
  await openChordMode(page);
}

function saveStatus(page) {
  return page.locator('.save-status');
}

async function openChordMode(page) {
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Acordes', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(saveStatus(page)).toHaveText('Guardado');
}

async function openLyricsMode(page) {
  await page.getByRole('button', { name: 'Letra', exact: true }).click();
}

async function placeChord(page, wordName, symbol) {
  await page.getByRole('button', { name: wordName, exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Acorde', { exact: true }).fill(symbol);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(saveStatus(page)).toHaveText('Guardado');
}

test('turns pasted lyrics into sections and places chords on words', async ({ page }) => {
  await createSongWithLyrics(page);

  await expect(page.getByRole('heading', { name: 'Estrofa' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Coro' })).toBeVisible();

  await placeChord(page, 'mundo', 'Em');
  await expect(page.getByRole('button', { name: 'mundo, acorde Em' })).toBeVisible();

  await page.getByRole('button', { name: 'Añadir acorde al inicio de la línea «Hola mundo cruel»' }).click();
  await expect(page.getByRole('dialog', { name: 'Acorde al inicio de la línea' })).toBeVisible();
  await page.getByRole('dialog').getByLabel('Acorde', { exact: true }).fill('G');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Hola, acorde G' })).toBeVisible();
  await expect(saveStatus(page)).toHaveText('Guardado');

  await page.reload();
  await expect(page.getByRole('button', { name: 'mundo, acorde Em' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hola, acorde G' })).toBeVisible();

  await page.getByRole('link', { name: 'Ver canción' }).click();
  const firstLine = page.locator('.chord-line').first();
  await expect(firstLine.locator('.chord-seg__chord')).toHaveText(['G', '', 'Em', '', '']);
  await expect(firstLine.locator('.chord-seg__text')).toHaveText(['Hola', ' ', 'mundo', ' ', 'cruel']);
});

test('places a chord on a specific letter and validates symbols', async ({ page }) => {
  await createSongWithLyrics(page);

  await page.getByRole('button', { name: 'cruel', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Letra 3: u' }).click();

  const input = dialog.getByLabel('Acorde', { exact: true });
  await input.fill('Hm7');
  await expect(dialog.getByText('No se reconoce «Hm7» como acorde.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Guardar' })).toBeDisabled();

  await input.fill('F#m7/C#');
  await dialog.getByRole('button', { name: 'Guardar' }).click();

  const word = page.getByRole('button', { name: 'cruel, acorde F#m7/C#' });
  await expect(word.locator('.chord-seg__text')).toHaveText(['cr', 'uel']);
  await expect(word.locator('.chord-seg__chord')).toHaveText(['', 'F#m7/C#']);
});

test('suggests chords from the key and the song, and removes chords', async ({ page }) => {
  await createSongWithLyrics(page, { key: 'G' });
  await placeChord(page, 'Hola', 'Cadd9');

  await page.getByRole('button', { name: 'mundo', exact: true }).click();
  const suggestions = page.getByRole('group', { name: 'Acordes sugeridos' });
  await expect(suggestions.locator('.chord-suggestion__symbol')).toHaveText(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim', 'Cadd9']);
  // The key's chords in degree order, primary ones (I, IV, V) told apart; outside chords last.
  await expect(suggestions.getByRole('button', { name: 'Cadd9, ya en la canción' })).toBeVisible();
  await expect(suggestions.getByRole('button', { name: 'G, grado I, principal de la tonalidad' })).toBeVisible();
  await expect(suggestions.getByRole('button', { name: 'Am, grado ii, de la tonalidad' })).toBeVisible();
  await suggestions.getByRole('button', { name: 'D, grado V, principal de la tonalidad' }).click();
  await expect(page.getByRole('button', { name: 'mundo, acorde D' })).toBeVisible();

  await page.getByRole('button', { name: 'mundo, acorde D' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar acorde' }).click();
  await expect(page.getByRole('button', { name: 'mundo', exact: true })).toBeVisible();
  await expect(saveStatus(page)).toHaveText('Guardado');
});

test('keeps chords attached to their words when lyrics change around them', async ({ page }) => {
  await createSongWithLyrics(page);
  await placeChord(page, 'mundo', 'Em');
  await placeChord(page, 'La', 'C');

  await openLyricsMode(page);
  const textarea = page.getByLabel('Letra de la canción');
  await textarea.fill(
    '[Intro]\n\n[Estrofa]\nHola hola mundo cruel\nOtra linea mas\n\n[Coro]\nLa la la',
  );
  await openChordMode(page);

  await expect(page.getByRole('heading', { name: 'Intro' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'mundo, acorde Em' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'La, acorde C' })).toBeVisible();
});

test('asks where a chord goes when its word changes', async ({ page }) => {
  await createSongWithLyrics(page);
  await placeChord(page, 'mundo', 'Em');

  await openLyricsMode(page);
  await page.getByLabel('Letra de la canción').fill(LYRICS.replace('mundo', 'cielo'));
  await expect(page.getByText('Un acorde necesita que elijas dónde va.')).toBeVisible();

  await page.getByRole('button', { name: 'Revisar acordes' }).click();
  const dialog = page.getByRole('dialog', { name: 'Revisa dónde van estos acordes' });
  await expect(dialog.getByRole('radio', { name: 'Sobre «cielo»' })).toBeChecked();
  await expect(dialog.getByRole('radio', { name: 'Eliminar el acorde' })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Aplicar' }).click();

  await openChordMode(page);
  await expect(page.getByRole('button', { name: 'cielo, acorde Em' })).toBeVisible();
});

test('never drops chords on deleted lines without confirmation, and recovers drafts', async ({ page }) => {
  await createSongWithLyrics(page);
  await placeChord(page, 'linea', 'D');

  await openLyricsMode(page);
  await page.getByLabel('Letra de la canción').fill(LYRICS.replace('Otra linea mas\n', ''));

  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Revisa dónde van estos acordes' });
  await expect(dialog.getByText('Su línea «Otra linea mas» se eliminó.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Seguir editando la letra' }).click();

  // The unresolved draft survives a reload and the chord is still stored.
  await page.reload();
  await expect(page.getByText('Recuperamos cambios de letra sin guardar')).toBeVisible();
  await expect(page.getByLabel('Letra de la canción')).not.toContainText('Otra linea mas');

  await page.getByRole('button', { name: 'Descartar esos cambios' }).click();
  await expect(page.getByLabel('Letra de la canción')).toHaveValue(/Otra linea mas/);
  await openChordMode(page);
  await expect(page.getByRole('button', { name: 'linea, acorde D' })).toBeVisible();
});

test('keeps lyrics typed right before leaving the editor', async ({ page }) => {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill('Prisa');
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill('[Estrofa]\nEscrito con prisa');
  await expect(page.locator('.save-status')).toHaveText('Cambios sin guardar');
  // Leave before the autosave pause ends.
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await expect(page.locator('.chord-lyrics')).toContainText('Escrito con prisa');
  await page.reload();
  await expect(page.locator('.chord-lyrics')).toContainText('Escrito con prisa');
});

test('copies the chords of a chorus to the repeated choruses', async ({ page }) => {
  await createSongWithLyrics(page, {
    lyrics: '[Coro]\nCanta mi alma\nGloria a Dios\n\n[Estrofa]\nOtra cosa\n\n[Coro]\nCanta mi alma\nGloria a Dios\n\n[Coro]\nCanta mi alma\nGloria al Rey',
  });

  await expect(page.getByRole('button', { name: /^Copiar acordes/ })).toHaveCount(0);
  await placeChord(page, 'Canta', 'G');
  await placeChord(page, 'Gloria', 'D7');

  await page.getByRole('button', { name: /^Copiar acordes de «Coro»/ }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Copiar acordes de «Coro»' });
  const identical = dialog.getByRole('checkbox', { name: /Misma letra/ });
  const partial = dialog.getByRole('checkbox', { name: /1 de 2 líneas iguales/ });
  await expect(identical).toBeChecked();
  await expect(partial).not.toBeChecked();
  await partial.check();
  await dialog.getByRole('button', { name: 'Copiar acordes' }).click();
  await expect(dialog).toBeHidden();
  await expect(saveStatus(page)).toHaveText('Guardado');

  await expect(page.getByRole('button', { name: 'Canta, acorde G' })).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Gloria, acorde D7' })).toHaveCount(2);
  // The line that differs keeps no chords.
  await expect(page.getByRole('button', { name: 'Gloria', exact: true })).toHaveCount(1);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Canta, acorde G' })).toHaveCount(3);
});

test('places the progression of a verse on another verse in sequence', async ({ page }) => {
  await createSongWithLyrics(page, {
    lyrics: '[Estrofa]\nCuando la noche cae\nsobre mí\n\n[Estrofa]\nTu amor me guarda\nen la tormenta',
  });

  await placeChord(page, 'Cuando', 'G');
  await placeChord(page, 'noche', 'C');
  await placeChord(page, 'sobre', 'D7');

  await page.getByRole('button', { name: /^Colocar en secuencia los acordes de «Estrofa»/ }).first().click();
  const bar = page.getByRole('region', { name: 'Colocar acordes en secuencia' });
  await expect(bar).toContainText('Siguiente: G (1 de 3)');

  await page.getByRole('button', { name: 'Tu', exact: true }).click();
  await expect(bar).toContainText('Siguiente: C (2 de 3)');
  await page.getByRole('button', { name: 'me', exact: true }).click();
  // Wrong word: undo and place it again.
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('button', { name: 'me', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'guarda', exact: true }).click();
  await page.getByRole('button', { name: 'Añadir acorde al inicio de la línea «en la tormenta»' }).click();
  await expect(bar).toContainText('Progresión completa');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(bar).toBeHidden();
  await expect(saveStatus(page)).toHaveText('Guardado');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Tu, acorde G' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'guarda, acorde C' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'en, acorde D7' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'me', exact: true })).toBeVisible();
});
