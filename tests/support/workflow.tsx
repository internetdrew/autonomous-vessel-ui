import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, vi } from 'vitest';
import App from '@/App';
import type { Coordinate } from '@/lib/vessel/navigation';
import { Marker, TestMap } from './maplibre';

vi.mock('maplibre-gl', async () => (await import('./maplibre')).mapLibre);

// jsdom has no Web Animations API. Keep Base UI's frame-based close lifecycle
// so detached trigger payloads transfer before an outgoing popover unmounts.
Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
  configurable: true,
  value: () => [],
});
afterAll(() => Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations'));

let emptyActivity = false;
let time = 0;
let nextFrame = 0;
const frames = new Map<number, FrameRequestCallback>();

vi.mock('@/lib/vessel/simulation', async importOriginal => {
  const original = await importOriginal<typeof import('@/lib/vessel/simulation')>();
  const clock = {
    now: () => time,
    request(callback: FrameRequestCallback) {
      frames.set(++nextFrame, callback);
      return nextFrame;
    },
    cancel(id: number) { frames.delete(id); },
  };
  return {
    ...original,
    createVesselSimulation: (...[provided, propulsion, position, heading, activity]: Parameters<typeof original.createVesselSimulation>) =>
      original.createVesselSimulation(provided ?? clock, propulsion, position, heading, emptyActivity ? [] : activity),
  };
});

afterEach(() => {
  cleanup();
  emptyActivity = false;
  frames.clear();
  time = 0;
  nextFrame = 0;
});

export async function setupApp({ withDemoActivity = true } = {}) {
  emptyActivity = !withDemoActivity;
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: media.includes('prefers-reduced-motion'),
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  const user = userEvent.setup();
  render(<App />);
  await screen.findAllByRole('button', { name: /show SR-01.*actions/i });
  return { user, map: TestMap.current };
}

export function clickMap([lng, lat]: Coordinate) {
  const map = TestMap.current;
  const canvas = map.getCanvas();
  canvas.addEventListener('click', originalEvent => {
    map.fire('click', { lngLat: { lng, lat }, originalEvent });
  }, { once: true });
  act(() => canvas.click());
}

export function dragWaypoint(button: HTMLElement, position: Coordinate) {
  const entry = [...Marker.attached].find(([element]) => element.contains(button));
  if (!entry) throw new Error('No MapLibre marker for waypoint');
  const [, marker] = entry;
  act(() => {
    marker.fire('dragstart');
    marker.setLngLat(position);
    marker.fire('drag');
    marker.fire('dragend');
  });
}

export function advanceSimulation(milliseconds: number) {
  act(() => {
    const end = time + milliseconds;
    while (time < end && frames.size) {
      time = Math.min(time + 1000 / 60, end);
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach(callback => callback(time));
    }
    time = end;
  });
}

// The identity label and the hull expose the same action. The label is the tab stop.
export function vesselButton(id: 'SR-01' | 'PV-02') {
  const buttons = screen.getAllByRole('button', { name: new RegExp(`show ${id}.*actions`, 'i') });
  const label = buttons.find(button => button.tabIndex === 0);
  if (!label) throw new Error(`No keyboard entry point for ${id}`);
  return label;
}
