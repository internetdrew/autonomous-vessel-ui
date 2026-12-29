import type { Locator, Page } from '@playwright/test';
import { expect, test } from './app';

async function swipe(page: Page, target: Locator, distance: number) {
  const bounds = (await target.boundingBox())!;
  const x = Math.round(bounds.x + bounds.width / 2);
  const y = Math.round(bounds.y + bounds.height / 2);
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 12; step++) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y + Math.round(distance * step / 12) }],
      });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

test('swipes drawers, toggles mission snap points, and deploys a waypoint route', async ({ page }) => {
  const vessel = page.getByRole('button', { name: /show SR-01.*actions/i }).filter({ hasText: 'Stormrunner' });
  await vessel.tap();
  const actions = page.getByRole('dialog', { name: /SR-01.*Stormrunner/ });
  await expect(actions).toBeVisible();
  await swipe(page, actions.getByText('Idle'), 260);
  await expect(actions).toBeHidden();
  await expect(vessel).toBeFocused();

  await vessel.tap();
  await page.getByRole('button', { name: 'Plan a mission' }).tap();
  await page.getByRole('button', { name: /waypoint route/i }).tap();
  await page.locator('canvas.maplibregl-canvas').tap({ position: { x: 75, y: 250 } });
  const expand = page.getByRole('button', { name: 'Expand mission details' });
  const collapse = page.getByRole('button', { name: 'Collapse mission details' });
  await expect(expand).toBeVisible();
  await swipe(page, expand, -180);
  await expect(collapse).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove waypoint 1' })).toBeVisible();
  await swipe(page, collapse, 105);
  await expect(expand).toBeVisible();
  await expand.tap();
  await expect(collapse).toBeVisible();
  await collapse.tap();
  await expect(expand).toBeVisible();

  await page.getByRole('button', { name: 'Set mission speeds' }).tap();
  await page.getByRole('button', { name: 'Deploy', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Pause mission' })).toBeVisible();
  await page.getByRole('button', { name: 'Close mission control' }).tap();
  await expect(vessel).toBeFocused();
});
