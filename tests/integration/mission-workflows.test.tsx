// @vitest-environment jsdom

import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { destinationFrom, INITIAL_CENTER } from '@/lib/vessel/navigation';
import { advanceSimulation, clickMap, dragWaypoint, setupApp, vesselButton } from '../support/workflow';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const cruise = () => screen.getByRole('spinbutton', { name: /exact straight-line speed/i });
const near = destinationFrom(INITIAL_CENTER, 90, 0.003);
const distant = destinationFrom(INITIAL_CENTER, 90, 1);

async function openPlanner(user: Awaited<ReturnType<typeof setupApp>>['user']) {
  await user.click(vesselButton('SR-01'));
  await user.click(button('Plan a mission'));
}

async function deployWaypoint(user: Awaited<ReturnType<typeof setupApp>>['user'], point: typeof INITIAL_CENTER) {
  await openPlanner(user);
  await user.click(await screen.findByRole('button', { name: /waypoint route/i }));
  clickMap(point);
  await user.click(button('Set mission speeds'));
  await user.click(button('Deploy'));
  await screen.findByRole('button', { name: 'Pause mission' });
}

test('edits, removes, undoes and restores waypoints before validating speeds', async () => {
  const { user } = await setupApp();
  await openPlanner(user);
  expect(vesselButton('PV-02')).toBeDisabled();
  expect(button('Map settings')).toBeDisabled();
  await user.click(await screen.findByRole('button', { name: /waypoint route/i }));
  expect(button('Set mission speeds')).toBeDisabled();
  clickMap(distant);
  clickMap(destinationFrom(INITIAL_CENTER, 45, 2));
  await user.click(button('Undo last waypoint'));
  expect(screen.queryByRole('button', { name: 'Remove waypoint 2' })).not.toBeInTheDocument();
  const moved: typeof INITIAL_CENTER = [-70.81, 42.30];
  dragWaypoint(screen.getByLabelText('Mission waypoint 1'), moved);
  expect(screen.getByText('42.3000° N, 70.8100° W')).toBeVisible();
  clickMap(distant);
  await user.click(button('Remove waypoint 2'));
  await user.click(button('Clear all waypoints'));
  expect(button('Set mission speeds')).toBeDisabled();
  await user.click(button('Restore cleared route'));
  expect(screen.getByText('42.3000° N, 70.8100° W')).toBeVisible();
  await user.click(button('Set mission speeds'));
  await user.clear(cruise());
  expect(button('Deploy')).toBeDisabled();
  await user.type(cruise(), '10');
  expect(button('Deploy')).toBeDisabled();
  await user.clear(cruise());
  await user.type(cruise(), '24');
  expect(button('Deploy')).toBeEnabled();
  await user.click(button('Back to route'));
  expect(screen.getByText('42.3000° N, 70.8100° W')).toBeVisible();
  await user.click(button('Back to mission type'));
  expect(await screen.findByRole('button', { name: /waypoint route/i })).toBeVisible();
});

test('creates a grid and handles both discard decisions', async () => {
  const { user } = await setupApp();
  await openPlanner(user);
  await user.click(await screen.findByRole('button', { name: /grid coverage/i }));
  expect(button('Set mission speeds')).toBeDisabled();
  clickMap(distant);
  for (const name of ['Width', 'Height', 'Grid rotation', 'Pass spacing']) {
    const field = screen.getByLabelText(name);
    const before = (field as HTMLInputElement).value;
    await user.click(button(`Increase ${name.toLowerCase()}`));
    expect(field).not.toHaveValue(before);
  }
  await user.click(button('Reposition grid'));
  expect(button('Set mission speeds')).toBeDisabled();
  await user.click(button('Keep current position'));
  expect(button('Set mission speeds')).toBeEnabled();
  await user.click(button('Reposition grid'));
  clickMap(destinationFrom(distant, 90, 1));
  expect(button('Set mission speeds')).toBeEnabled();
  await user.click(button('Set mission speeds'));
  const configuration = within(screen.getByLabelText('Grid configuration'));
  expect(configuration.getByText('5°')).toBeVisible();
  await user.click(button('Close mission planner'));
  const confirm = await screen.findByRole('alertdialog', { name: 'Discard mission plan?' });
  await user.click(within(confirm).getByRole('button', { name: 'Keep planning' }));
  expect(button('Deploy')).toBeEnabled();
  await user.click(button('Close mission planner'));
  await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard plan' }));
  await waitFor(() => expect(vesselButton('PV-02')).toBeEnabled());
  await openPlanner(user);
  await user.click(await screen.findByRole('button', { name: /grid coverage/i }));
  clickMap(distant);
  await user.click(button('Set mission speeds'));
  await user.click(button('Deploy'));
  expect(await screen.findByRole('button', { name: 'Pause mission' })).toBeVisible();
});

test('changes speeds, pauses and resumes, and logs an accepted abort', async () => {
  const { user } = await setupApp();
  await deployWaypoint(user, distant);
  advanceSimulation(2000);
  await user.click(button('Close mission control'));
  await user.click(vesselButton('SR-01'));
  const vessel = await screen.findByRole('dialog', { name: /SR-01.*Stormrunner/ });
  expect(within(vessel).getByText('In transit')).toBeVisible();
  expect(within(vessel).getByText('Next waypoint')).toBeVisible();
  expect(within(vessel).queryByText('0.0 kn')).not.toBeInTheDocument();
  await user.click(button('View mission'));
  await screen.findByRole('button', { name: 'Pause mission' });

  await user.click(button('Pause mission'));
  await user.click(button('Resume mission'));
  await user.click(button('Edit speeds'));
  await user.clear(cruise());
  await user.type(cruise(), '25');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(button('Edit speeds')).toHaveFocus());
  await user.click(button('Edit speeds'));
  expect(cruise()).toHaveValue(20);
  expect(button('Update speeds')).toBeDisabled();
  await user.clear(cruise());
  expect(screen.getByRole('alert')).toHaveTextContent(/whole-knot speeds/);
  expect(button('Update speeds')).toBeDisabled();
  await user.type(cruise(), '25');
  await user.click(button('Update speeds'));
  expect(screen.getByText('Mission speeds updated.')).toBeInTheDocument();

  await user.click(button('Abort mission'));
  await user.click(button('Stay on mission'));
  await waitFor(() => expect(button('Abort mission')).toHaveFocus());
  await user.click(button('Abort mission'));
  await user.click(button('Yes, abort'));
  const toast = await screen.findByText('mission aborted', { exact: false });
  expect(toast).toBeInTheDocument();
  await user.click(screen.getByLabelText('Dismiss notification'));
  await waitFor(() => expect(toast).not.toBeInTheDocument());
  await user.click(vesselButton('SR-01'));
  await user.click(button('View activity'));
  expect(await screen.findByRole('button', { name: /mission aborted/i })).toBeVisible();
});

test('plans another route from completed mission control', async () => {
  const { user } = await setupApp();
  await deployWaypoint(user, near);
  advanceSimulation(30_000);
  await user.click(await screen.findByRole('button', { name: 'Plan a new mission' }));
  expect(await screen.findByRole('button', { name: /waypoint route/i })).toBeVisible();
});

test('planning replaces the activity log and Escape closes an untouched planner', async () => {
  const { user } = await setupApp();
  await user.click(vesselButton('PV-02'));
  await user.click(button('View activity'));
  const log = await screen.findByRole('dialog', { name: 'Activity log' });
  await openPlanner(user);
  await screen.findByRole('button', { name: /waypoint route/i });
  await waitFor(() => expect(log).not.toBeInTheDocument());
  await user.keyboard('{Escape}');
  await waitFor(() => expect(vesselButton('SR-01')).toHaveFocus());
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  await user.click(vesselButton('PV-02'));
  await user.click(button('Plan a mission'));
  expect(await screen.findByRole('button', { name: /grid coverage/i })).toBeVisible();
});
