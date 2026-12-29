import { test } from 'vitest';
import assert from 'node:assert/strict';
import { getFleetBounds } from '@/lib/vessel/fleet-bounds.ts';
import { destinationFrom, INITIAL_CENTER } from '@/lib/vessel/navigation.ts';

test('fleet bounds include every vessel and its range rings', () => {
  const positions = Array.from({ length: 50 }, (_, index) => destinationFrom(INITIAL_CENTER, index * 37, index / 5));
  const bounds = getFleetBounds(positions);
  assert.ok(bounds);
  const [[west, south], [east, north]] = bounds;
  for (const position of positions) {
    for (const heading of [0, 90, 180, 270]) {
      const [longitude, latitude] = destinationFrom(position, heading, 2);
      assert.ok(longitude >= west - 1e-9 && longitude <= east + 1e-9);
      assert.ok(latitude >= south && latitude <= north);
    }
  }
});

test('empty fleets fall back and single vessels have breathing room', () => {
  assert.equal(getFleetBounds([]), undefined);
  const bounds = getFleetBounds([INITIAL_CENTER]);
  assert.ok(bounds);
  const [[west, south], [east, north]] = bounds;
  assert.ok(west < INITIAL_CENTER[0] && east > INITIAL_CENTER[0]);
  assert.ok(south < INITIAL_CENTER[1] && north > INITIAL_CENTER[1]);
});

test('fleets across the date line fit the short longitude span', () => {
  const bounds = getFleetBounds([[179.8, 20], [-179.8, 20]]);
  assert.ok(bounds);
  const [[west], [east]] = bounds;
  assert.ok(east - west < 1);
});
