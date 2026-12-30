import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

/** Starts every test with an empty songbook instead of the songs that come with the app. */
export const test = base.extend({
  emptyHymnal: [
    async ({ context }, use) => {
      await context.route('**/himnario.json', (route) =>
        route.fulfill({ json: { format: 'guitarbook-himnario', generated_at: '2026-01-01T00:00:00.000Z', songs: [] } }),
      );
      await use();
    },
    { auto: true },
  ],
});
