import { expect, test } from '@playwright/test';

async function createHymn(page, { title, hymnal, number, lyrics, chord }) {
  await page.goto('/songs/new');
  await page.getByLabel('Título').fill(title);
  if (hymnal) await page.getByLabel('Himnario', { exact: true }).fill(hymnal);
  if (number) await page.getByLabel('Número de himno').fill(String(number));
  await page.getByRole('button', { name: 'Crear canción' }).click();
  await page.getByLabel('Letra de la canción').fill(lyrics);
  await page.getByRole('button', { name: 'Acordes', exact: true }).click();
  if (!chord) {
    await expect(page.locator('.save-status')).toHaveText('Guardado');
    return;
  }
  await page.getByRole('button', { name: chord.word, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Acorde', { exact: true }).fill(chord.symbol);
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('button', { name: `${chord.word}, acorde ${chord.symbol}` })).toBeVisible();
  await expect(page.locator('.save-status')).toHaveText('Guardado');
}

test('asks guitar or sing when the app opens, and switches between them', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '¿Qué quieres hacer?' })).toBeVisible();
  await page.getByRole('button', { name: /Himnario/ }).click();
  await expect(page).toHaveURL(/\/cantar$/);

  await page.getByRole('link', { name: 'Modo guitarra' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu espacio musical' })).toBeVisible();
  // Already chosen: coming back to the start does not ask again.
  await page.locator('a[href="/cantar"]:visible').first().click();
  await expect(page).toHaveURL(/\/cantar$/);
  await page.getByRole('link', { name: 'Modo guitarra' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu espacio musical' })).toBeVisible();

  // A link to a song opens it directly.
  await page.goto('/songs');
  await expect(page.getByRole('heading', { level: 1, name: 'Mis canciones' })).toBeVisible();
});

test('finds a hymn by number and shows only its lyrics', async ({ page }) => {
  await createHymn(page, {
    title: 'Cuán grande es Él',
    hymnal: 'Himnos congregacionales',
    number: 145,
    // Long enough to scroll on any screen.
    lyrics: `[Estrofa]\nSeñor mi Dios al contemplar los cielos\n${'El firmamento y las estrellas mil\n'.repeat(30)}\n[Coro]\nCanta mi alma`,
    chord: { word: 'Señor', symbol: 'G' },
  });
  await createHymn(page, { title: 'Amigo soy de Dios', hymnal: 'Himnos infantiles', number: 12, lyrics: 'Amigo soy' });

  await page.goto('/cantar');
  const search = page.getByRole('searchbox', { name: 'Buscar por título, letra o número' });
  await search.fill('145');
  const hymns = page.getByRole('list', { name: 'Himnos' });
  await expect(hymns.getByRole('listitem')).toHaveCount(1);
  await expect(hymns).toContainText('145');
  await expect(hymns).toContainText('Himnos congregacionales');
  // The card previews the first lines.
  await expect(hymns).toContainText('Señor mi Dios al contemplar los cielos');
  await hymns.getByRole('link', { name: /Cuán grande es Él/ }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Cuán grande es Él' })).toBeVisible();
  await expect(page.getByText('Himnos congregacionales · 145')).toBeVisible();
  await expect(page.getByText('Señor mi Dios al contemplar los cielos')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Coro' })).toBeVisible();
  // Only the words: no chords, no tags, no key.
  await expect(page.locator('main')).not.toContainText(/\bG\b/);
  await expect(page.locator('.chord-seg__chord, .song-tags, .key-badge')).toHaveCount(0);

  // The size is kept for the next hymn.
  const lyrics = page.locator('.sing-stage');
  await page.getByRole('button', { name: 'Aumentar tamaño de letra' }).click();
  await expect(lyrics).toHaveAttribute('style', /--sing-scale: 1\.1/);

  // Dark by default, light on demand (remembered).
  await expect(page.locator('.sing-page')).toHaveClass(/theme-dark/);
  await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
  await expect(page.locator('.sing-page')).toHaveClass(/theme-light/);

  // Automatic scrolling, with its speed.
  await page.getByRole('button', { name: 'Más rápido' }).click();
  await expect(page.getByRole('group', { name: 'Desplazamiento automático' })).toContainText('1.3×');
  const play = page.getByRole('button', { name: 'Desplazar la letra automáticamente' });
  await play.click();
  await expect(page.getByRole('button', { name: 'Pausar desplazamiento' })).toHaveAttribute('aria-pressed', 'true');

  // Scrolling by hand pauses it, with a discreet way back.
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 200);
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Reanudar' }).click();
  await expect(page.getByRole('button', { name: 'Pausar desplazamiento' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reanudar' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Pausar desplazamiento' }).click();

  // Quick jump to a section.
  await page.getByRole('navigation', { name: 'Ir a una sección' }).getByRole('button', { name: 'Coro' }).click();
  await expect(page.getByText('Canta mi alma')).toBeInViewport();

  // Back to the search as it was.
  await page.getByRole('link', { name: 'Volver a la búsqueda' }).click();
  await expect(search).toHaveValue('145');
  await expect(hymns.getByRole('listitem')).toHaveCount(1);

  await page.getByRole('combobox', { name: 'Himnario' }).selectOption('Himnos infantiles');
  await search.fill('');
  await expect(hymns.getByRole('listitem')).toHaveCount(1);
  await hymns.getByRole('link', { name: /Amigo soy de Dios/ }).click();
  await expect(page.locator('.sing-stage')).toHaveAttribute('style', /--sing-scale: 1\.1/);
});

test('edits the hymn number of a song', async ({ page }) => {
  await createHymn(page, { title: 'Sublime gracia', hymnal: 'Himnos juveniles', number: 20, lyrics: 'Sublime gracia' });
  // A new song keeps its data panel open in the editor.
  await page.getByLabel('Número de himno').fill('21');
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  await page.getByRole('link', { name: 'Ver canción' }).click();
  await expect(page.getByText('Himnos juveniles · 21')).toBeVisible();
});

/** The line whose first row is on the reading bar, or null (gliding, or nothing there). */
function lineOnBar() {
  const bar = document.querySelector('.sing-focus').getBoundingClientRect();
  const lines = [...document.querySelectorAll('.sing-lyrics__line')];
  return lines.find((line) => Math.abs(line.getBoundingClientRect().top - bar.top) < 2)?.textContent ?? null;
}

test('the reading bar starts on the first line and stops only on sung lines', async ({ page }) => {
  await createHymn(page, {
    title: 'Abre los cielos',
    lyrics: '[Estrofa]\nPrimera línea\nSegunda línea\n\n[Coro]\nCORO\nTercera línea\nCuarta línea',
  });
  await page.goto('/cantar');
  await page.getByRole('link', { name: /Abre los cielos/ }).click();
  // Section names are announced but not shown, nor is "CORO" typed above the words.
  await expect(page.getByRole('heading', { name: 'Coro' })).toHaveClass('visually-hidden');
  await expect(page.locator('.sing-lyrics__line')).toHaveText(['Primera línea', 'Segunda línea', 'Tercera línea', 'Cuarta línea']);
  // On the bar before playing, also with other text sizes.
  await expect.poll(() => page.evaluate(lineOnBar)).toBe('Primera línea');
  await page.getByRole('button', { name: 'Reducir tamaño de letra' }).click();
  await expect.poll(() => page.evaluate(lineOnBar)).toBe('Primera línea');

  const faster = page.getByRole('button', { name: 'Más rápido' });
  while (await faster.isEnabled()) await faster.click();
  await page.evaluate(`
    window.visited = [];
    window.watchBar = setInterval(() => {
      const line = (${lineOnBar})();
      if (line && window.visited.at(-1) !== line) window.visited.push(line);
    }, 30);
  `);
  const play = page.getByRole('button', { name: 'Desplazar la letra automáticamente' });
  await play.click();
  await expect(page.getByRole('button', { name: 'Pausar desplazamiento' })).toBeVisible();
  // It stops by itself after the last line.
  await expect(play).toBeVisible({ timeout: 15_000 });
  const visited = await page.evaluate(() => window.visited);
  expect(visited).toEqual(['Primera línea', 'Segunda línea', 'Tercera línea', 'Cuarta línea']);
  expect(await page.evaluate(lineOnBar)).toBe('Cuarta línea');

  // Playing again starts over; a jump goes on from the chosen section.
  await play.click();
  await expect.poll(() => page.evaluate(lineOnBar)).toBe('Primera línea');
  await page.getByRole('navigation', { name: 'Ir a una sección' }).getByRole('button', { name: 'Coro' }).click();
  await expect.poll(() => page.evaluate(lineOnBar)).toBe('Tercera línea');
});
