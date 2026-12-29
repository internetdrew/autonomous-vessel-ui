// @vitest-environment jsdom

import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { setupApp, vesselButton } from '../support/workflow';

test('switches vessel panels and restores keyboard focus when closed', async () => {
  const { user } = await setupApp();
  const stormrunner = vesselButton('SR-01');
  const selkie = vesselButton('PV-02');
  stormrunner.focus();
  await user.keyboard('{Enter}');
  const first = await screen.findByRole('dialog', { name: /SR-01/ });
  expect(within(first).getByText('Idle')).toBeVisible();
  expect(within(first).getByText('0.0 kn')).toBeVisible();
  await user.click(selkie);
  const second = await screen.findByRole('dialog', { name: /PV-02/ });
  expect(first).not.toBeInTheDocument();
  expect(within(second).getByText('Idle')).toBeVisible();
  await user.click(
    within(second).getByRole('button', { name: 'Close vessel actions' }),
  );
  await waitFor(() => expect(selkie).toHaveFocus());
});

test('forwards map controls and toggles map settings', async () => {
  const { user, map } = await setupApp();
  const button = (name: string | RegExp) =>
    screen.getByRole('button', { name });
  const zoom = map.getZoom();
  await user.click(button('Zoom in'));
  expect(map.getZoom()).toBe(zoom + 1);
  await user.click(button('Zoom out'));
  expect(map.getZoom()).toBe(zoom);
  await user.click(button(/reset.*north|reset.*bearing/i));
  expect(map.resetNorthPitch).toHaveBeenCalledOnce();
  await user.click(button('Fit fleet in view'));
  expect(map.fitBounds).toHaveBeenCalledOnce();
  await user.click(button('Map settings'));
  const seamarks = screen.getByRole('switch', { name: 'Seamarks' });
  const rings = screen.getByRole('switch', { name: 'Range rings' });
  expect(seamarks).toBeChecked();
  expect(map.getLayer('openseamap-seamarks-overlay')).toBeDefined();
  expect(rings).not.toBeChecked();
  await user.click(seamarks);
  await user.click(rings);
  expect(seamarks).not.toBeChecked();
  expect(map.getLayer('openseamap-seamarks-overlay')).toBeUndefined();
  await user.click(seamarks);
  expect(map.getLayer('openseamap-seamarks-overlay')).toBeDefined();
  expect(rings).toBeChecked();
  const rangeRings = document.querySelectorAll('.vessel-range-rings[data-visible="true"]');
  expect(rangeRings).toHaveLength(2);
  await user.click(button('Close map settings'));
  await waitFor(() => expect(button('Map settings')).toHaveFocus());
});
