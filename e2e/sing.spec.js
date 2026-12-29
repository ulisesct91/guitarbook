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
  const bar = document.querySelector('.sing-focus')?.getBoundingClientRect();
  const lines = [...document.querySelectorAll('.sing-lyrics__line')];
  return lines.find((line) => bar && Math.abs(line.getBoundingClientRect().top - bar.top) < 2)?.textContent ?? null;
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

const VERSES = Array.from({ length: 24 }, (_, i) => `Verso número ${i + 1}`);
const LONG_HYMN = ['[Estrofa]', ...VERSES.slice(0, 8), '[Coro]', ...VERSES.slice(8, 16), '[Estrofa]', ...VERSES.slice(16)].join('\n');

async function openLongHymn(page) {
  await createHymn(page, { title: 'Himno largo', lyrics: LONG_HYMN });
  await page.goto('/cantar');
  await page.getByRole('link', { name: /Himno largo/ }).click();
  await expect.poll(() => page.evaluate(lineOnBar)).toBe('Verso número 1');
}
const expectOnBar = (page, number) => expect.poll(() => page.evaluate(lineOnBar)).toBe(`Verso número ${number}`);
const playButton = (page) => page.locator('.sing-dock__play');

test('the keyboard and a remote lead the hymn, with the focus on any button', async ({ page }) => {
  await openLongHymn(page);
  // The clicked button keeps the focus, and still does not take the keys.
  await playButton(page).click();
  await page.keyboard.press('PageDown');
  await expectOnBar(page, 9);
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press(' ');
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'Más rápido' }).click();
  await page.keyboard.press('ArrowDown');
  await expectOnBar(page, 10);
  await page.keyboard.press('ArrowUp');
  await expectOnBar(page, 9);
  await page.keyboard.press('PageDown');
  await expectOnBar(page, 17);
  await page.keyboard.press('c');
  await expectOnBar(page, 9);
  await page.keyboard.press('PageUp');
  await expectOnBar(page, 1);

  const speed = page.getByRole('group', { name: 'Desplazamiento automático' });
  await page.keyboard.press('+');
  await expect(speed).toContainText('1.7×');
  await page.keyboard.press('-');
  await expect(speed).toContainText('1.3×');
  // A bounce of the remote does not skip a section.
  await page.evaluate(() => {
    for (let i = 0; i < 2; i += 1) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
  });
  await expectOnBar(page, 9);

  // Moving with Tab, Space presses the focused button.
  await page.getByRole('button', { name: 'Más lento' }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press(' ');
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'true');
});

test('the bar covers the whole line, also when it wraps, and the arrows go line by line', async ({ page }) => {
  const lyrics = ['Dios está aquí', 'Tan cierto como la mañana se levanta el sol', 'Tan cierto que cuando le hablo Él me puede oír', 'Amén'];
  await createHymn(page, { title: 'Dios está aquí', lyrics: lyrics.join('\n') });
  await page.goto('/cantar');
  await page.getByRole('link', { name: /Dios está aquí/ }).click();
  /** The line that starts and ends with the bar, and how many rows it has. */
  const covered = () =>
    page.evaluate(() => {
      const bar = document.querySelector('.sing-focus')?.getBoundingClientRect();
      const line = [...document.querySelectorAll('.sing-lyrics__line')].find((element) => {
        const box = element.getBoundingClientRect();
        return bar && Math.abs(box.top - bar.top) < 2 && Math.abs(box.bottom - bar.bottom) < 2;
      });
      return line && [line.textContent, Math.round(line.offsetHeight / parseFloat(getComputedStyle(line).lineHeight))];
    });
  const expected = [[lyrics[0], 1], [lyrics[1], 2], [lyrics[2], 2], [lyrics[3], 1]];
  await expect.poll(covered).toEqual(expected[0]);
  for (const line of expected.slice(1)) {
    await page.keyboard.press('ArrowDown');
    await expect.poll(covered).toEqual(line);
  }
  for (const line of expected.slice(0, 3).reverse()) {
    await page.keyboard.press('ArrowUp');
    await expect.poll(covered).toEqual(line);
  }
  // A larger text makes both taller.
  await page.keyboard.press('ArrowDown');
  await page.getByRole('button', { name: 'Aumentar tamaño de letra' }).evaluate((button) => button.click());
  await expect.poll(async () => (await covered())?.[0]).toBe(lyrics[1]);
});

test('any scroll that is not its own pauses it, and it does not pull the page back', async ({ page }) => {
  await openLongHymn(page);
  await playButton(page).click();
  await page.waitForTimeout(800);
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'true');
  // Like dragging the scroll bar: no wheel, touch or key events.
  const dragged = await page.evaluate(() => {
    window.scrollTo({ top: 600, behavior: 'instant' });
    return window.scrollY;
  });
  await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.scrollY)).toBe(dragged);
});

test('keeps the line on the bar when the screen or the text size changes', async ({ page }) => {
  await openLongHymn(page);
  const { width, height } = page.viewportSize();
  await page.keyboard.press('PageDown');
  await expectOnBar(page, 9);
  // Paused.
  await page.setViewportSize({ width, height: height - 200 });
  await expectOnBar(page, 9);
  await page.setViewportSize({ width: width - 100, height });
  await expectOnBar(page, 9);
  const larger = page.getByRole('button', { name: 'Aumentar tamaño de letra' });
  // The control is off screen by now: click it without scrolling to it.
  for (let i = 0; i < 12; i += 1) await larger.evaluate((button) => button.click());
  await expectOnBar(page, 9);

  // Playing: it neither moves the line nor counts as a scroll by hand.
  await playButton(page).click();
  await page.setViewportSize({ width, height: height - 200 });
  await expectOnBar(page, 9);
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'true');
});

test('a reload comes back to the same line; opening the hymn again starts over', async ({ page }) => {
  await openLongHymn(page);
  await page.keyboard.press('PageDown');
  await page.keyboard.press('ArrowDown');
  await expectOnBar(page, 10);
  await page.reload();
  await expectOnBar(page, 10);
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('link', { name: 'Volver a la búsqueda' }).evaluate((link) => link.click());
  await page.getByRole('link', { name: /Himno largo/ }).click();
  await expectOnBar(page, 1);
});
