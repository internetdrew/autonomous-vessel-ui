import { fileURLToPath } from 'node:url';
import { expect, test as base } from '@playwright/test';

const worker = fileURLToPath(new URL('./maplibre-gl-worker.mjs', import.meta.resolve('maplibre-gl')));
const transparentTile = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=',
  'base64',
);

export const test = base.extend({
  page: async ({ page, context }, runTest) => {
    await context.route('https://**/*', route => route.abort());
    await context.route('https://unpkg.com/maplibre-gl@*/dist/maplibre-gl-worker.mjs', route =>
      route.fulfill({ path: worker, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
    await context.route('https://basemaps.cartocdn.com/**/style.json', route =>
      route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: { version: 8, sources: {}, layers: [{ id: 'water', type: 'background', paint: { 'background-color': '#1a2428' } }] },
      }));
    await context.route('https://tiles.openseamap.org/seamark/**', route =>
      route.fulfill({ body: transparentTile, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
    await page.goto('/');
    await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
    await runTest(page);
  },
});

export { expect };
