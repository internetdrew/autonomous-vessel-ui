import { expect, test } from './app';

test('places and drags a waypoint using native map events', async ({ page }) => {
  await page.getByRole('button', { name: /show SR-01.*actions/i }).filter({ hasText: 'Stormrunner' }).click();
  await page.getByRole('button', { name: 'Plan a mission' }).click();
  await page.getByRole('button', { name: /waypoint route/i }).click();
  await page.locator('canvas.maplibregl-canvas').click({ position: { x: 330, y: 270 } });
  const waypoint = page.getByLabel('Mission waypoint 1');
  await expect(waypoint).toBeVisible();
  const row = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Remove waypoint 1' }) });
  const before = await row.innerText();
  await waypoint.hover();
  const coordinates = page.getByRole('tooltip').filter({ hasText: /° N, .*° W/ });
  await expect(coordinates).toBeVisible();
  const bounds = (await waypoint.boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 35, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => row.innerText()).not.toBe(before);
  await expect(page.getByRole('button', { name: 'Set mission speeds' })).toBeEnabled();
});

test('enters and exits fullscreen and restores focus after settings close', async ({ page }) => {
  await page.getByRole('button', { name: 'Enter fullscreen' }).click();
  await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement?.classList.contains('maplibregl-map'))).toBe(true);
  const settings = page.getByRole('button', { name: 'Map settings', exact: true });
  await settings.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Close map settings' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await page.getByRole('button', { name: 'Exit fullscreen' }).click();
  await expect(page.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible();
});

test('pans the map and toggles native attribution with the keyboard', async ({ page }) => {
  const vessel = page.getByRole('button', { name: /show SR-01.*actions/i }).filter({ hasText: 'Stormrunner' });
  await expect(vessel).toBeVisible();
  const canvas = page.locator('canvas.maplibregl-canvas');
  const bounds = (await canvas.boundingBox())!;
  const x = bounds.x + 250;
  const y = bounds.y + 200;
  const before = (await vessel.boundingBox())!.x;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await vessel.boundingBox())?.x).toBeGreaterThan(before + 40);

  const toggle = page.getByLabel('Toggle attribution');
  const details = toggle.locator('..');
  await toggle.focus();
  const wasExpanded = await details.evaluate(element => element.classList.contains('maplibregl-compact-show'));
  await page.keyboard.press('Enter');
  if (!wasExpanded) await expect(details).toHaveAttribute('open', '');
  else await expect(details).not.toHaveAttribute('open');
  await page.keyboard.press('Enter');
  if (!wasExpanded) await expect(details).not.toHaveAttribute('open');
  else await expect(details).toHaveAttribute('open', '');
  await expect(toggle).toBeFocused();
});
