// @vitest-environment jsdom

import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { setupApp, vesselButton } from '../support/workflow';

async function openActivity(withDemoActivity = true) {
  const { user } = await setupApp({ withDemoActivity });
  await user.click(vesselButton('SR-01'));
  await user.click(screen.getByRole('button', { name: 'View activity' }));
  await screen.findByRole('combobox', { name: 'Filter activity by vessel' });
  return user;
}

test('filters activity by vessel and event type and expands event details', async () => {
  const user = await openActivity();
  const vessel = screen.getByRole('combobox', { name: 'Filter activity by vessel' });
  const type = screen.getByRole('combobox', { name: 'Filter event type' });
  const entry = (name: RegExp) => screen.getByRole('button', { name });
  expect(entry(/grid mission deployed/i)).toBeVisible();
  expect(screen.queryByRole('button', { name: /waypoint mission deployed/i })).not.toBeInTheDocument();

  await user.click(vessel);
  await user.click(await screen.findByRole('option', { name: 'All vessels' }));
  expect(await screen.findByRole('button', { name: /waypoint mission deployed/i })).toBeVisible();
  await user.click(vessel);
  await user.click(await screen.findByRole('option', { name: 'SR-01' }));
  expect(screen.queryByRole('button', { name: /waypoint mission deployed/i })).not.toBeInTheDocument();
  await user.click(type);
  await user.click(await screen.findByRole('option', { name: 'Commands' }));
  expect(screen.queryByRole('button', { name: /grid pass 1 completed/i })).not.toBeInTheDocument();

  const deployed = entry(/grid mission deployed/i);
  await user.click(deployed);
  expect(deployed).toHaveAttribute('aria-expanded', 'true');
  const details = document.getElementById(deployed.getAttribute('aria-controls')!)!;
  expect(within(details).getByText('Operator action')).toBeVisible();
  expect(within(details).getByText('Event ID')).toBeVisible();
});

test('shows an empty result for a vessel without activity', async () => {
  const user = await openActivity(false);
  expect(screen.getByText(/no activity for SR-01 yet/i)).toBeVisible();
  await user.click(screen.getByRole('combobox', { name: 'Filter event type' }));
  await user.click(await screen.findByRole('option', { name: 'Milestones' }));
  expect(screen.getByText(/no activity for SR-01 yet/i)).toBeVisible();
});

test('reads speed-change details with the keyboard and restores focus on close', async () => {
  const user = await openActivity();
  const vesselFilter = screen.getByRole('combobox', { name: 'Filter activity by vessel' });
  await user.click(vesselFilter);
  await user.click(await screen.findByRole('option', { name: 'PV-02' }));
  const change = screen.getByRole('button', { name: /speeds changed/i });
  change.focus();
  await user.keyboard('{Enter}');
  const details = screen.getByRole('table');
  expect(within(details).getByRole('columnheader', { name: 'Previous' })).toBeVisible();
  expect(within(details).getByRole('cell', { name: '12 kn' })).toBeVisible();
  await user.keyboard('{Enter}');
  expect(change).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByRole('button', { name: 'Close activity log' }));
  await waitFor(() => expect(vesselButton('SR-01')).toHaveFocus());
});
