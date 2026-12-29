// @vitest-environment jsdom

import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createVesselRenderer } from '@/components/vessel/renderer';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import type { FeatureCollection, LineString } from 'geojson';
import type { LineLayerSpecification, GeoJSONSourceSpecification } from 'maplibre-gl';
import * as navigation from '@/lib/vessel/navigation.ts';
import { createVesselSimulation } from '@/lib/vessel/simulation.ts';
import { createMissionDraft } from '@/lib/vessel/mission.ts';

type RouteData = FeatureCollection<LineString>;
type RouteSource = {
  specification: GeoJSONSourceSpecification & { data: RouteData };
  data: RouteData;
  writes: number;
  setData: (data: RouteData) => Promise<void>;
};

test('boat, rings, trail, and camera render one authoritative frame without a default route', async () => {
  const markers: Marker[] = [];
  const listeners = new Map<string, Set<() => void>>();
  const sources = new Map<string, RouteSource>();
  const layers = new Map<string, LineLayerSpecification>();
  class Marker {
    element: HTMLElement;
    position?: navigation.Coordinate;
    heading?: number;
    removed?: boolean;

    constructor({ element }: { element: HTMLElement }) {
      this.element = element;
      markers.push(this);
    }
    getElement() { return this.element; }
    setLngLat(position: navigation.Coordinate) { this.position = position; return this; }
    setRotation(heading: number) { this.heading = heading; return this; }
    addTo() { document.body.append(this.element); return this; }
    remove() { this.removed = true; this.element.remove(); }
  }
  const errors: Error[] = [];
  let rejectUpdates = false;
  let cameraWrites = 0;
  let camera = navigation.INITIAL_CENTER;
  const emit = (name: string) => { for (const callback of listeners.get(name) ?? []) callback(); };
  const map = {
    jumpTo({ center }: { center: navigation.Coordinate }) { cameraWrites++; camera = center; emit('move'); },
    getCenter: () => ({ lng: camera[0], lat: camera[1] }),
    fire: (name: string, event: { error: Error }) => { if (name === 'error') errors.push(event.error); },
    getZoom: () => 12.5,
    addSource(id: string, specification: RouteSource['specification']) {
      sources.set(id, { specification, writes: 0, data: structuredClone(specification.data), setData(data: RouteData) {
        this.data = structuredClone(data); this.writes++; return rejectUpdates ? Promise.reject(new Error('Worker failed')) : Promise.resolve();
      } });
    },
    getSource: (id: string) => sources.get(id),
    removeSource(id: string) { assert.ok(![...layers.values()].some(layer => layer.source === id)); sources.delete(id); },
    addLayer(layer: LineLayerSpecification) { layers.set(layer.id, layer); },
    getLayer: (id: string) => layers.get(id),
    removeLayer: (id: string) => layers.delete(id),
    on(name: string, callback: () => void) { const group = listeners.get(name) ?? new Set(); group.add(callback); listeners.set(name, group); },
    off(name: string, callback: () => void) { listeners.get(name)?.delete(callback); },
  };
  let now = 0, next = 0;
  const scheduled = new Map<number, FrameRequestCallback>();
  const simulation = createVesselSimulation({ now: () => now, request: callback => { scheduled.set(++next, callback); return next; }, cancel: id => scheduled.delete(id) });
  let pans = 0;
  const vesselMarker = new Marker({ element: document.createElement('div') });
  const renderer = createVesselRenderer(map as unknown as Parameters<typeof createVesselRenderer>[0], { Marker } as unknown as Parameters<typeof createVesselRenderer>[1], simulation,
    { marker: vesselMarker as unknown as import('maplibre-gl').Marker },
    { follow: true, showRangeRings: true }, () => pans++);
  assert.equal([...layers.values()].some(layer => layer.id.endsWith('-route')), false, 'no default waypoint route');
  const tail = [...layers.values()].find(layer => layer.id.endsWith('-tail'));
  assert.ok(tail);
  const live = sources.get(tail.source);
  const history = [...sources].find(([id]) => id.endsWith('-history'))?.[1];
  const future = [...sources].find(([id]) => id.endsWith('-future'))?.[1];
  assert.ok(live && history && future);
  const historyLayer = [...layers.values()].find(layer => layer.id.endsWith('-history-line'));
  const remainingLayer = [...layers.values()].find(layer => layer.id.endsWith('-remaining'));
  const futureLayer = [...layers.values()].find(layer => layer.source.endsWith('-future'));
  assert.ok(historyLayer?.paint && remainingLayer?.paint && tail.paint && futureLayer?.paint);
  assert.equal(historyLayer.paint['line-color'], remainingLayer.paint['line-color'], 'travelled and upcoming paths share route teal');
  assert.equal(tail.paint['line-color'], historyLayer.paint['line-color'], 'the live tip matches the travelled line');
  assert.equal(historyLayer.paint['line-dasharray'], undefined, 'travelled path is solid');
  assert.equal(tail.paint['line-dasharray'], undefined, 'live travelled tip is solid');
  assert.deepEqual(remainingLayer.paint['line-dasharray'], [3, 2], 'current leg ahead is dashed');
  assert.deepEqual(futureLayer.paint['line-dasharray'], [3, 2], 'future legs are dashed');
  assert.equal(document.querySelector('svg line, svg polyline') !== null, false, 'no SVG route or trail');
  const initialCameraWrites = cameraWrites;
  renderer.setOptions({ follow: true, showRangeRings: true });
  assert.equal(cameraWrites, initialCameraWrites, 'unchanged center does not trigger camera events');
  const style = JSON.parse(JSON.stringify({
    version: 8,
    sources: Object.fromEntries([...sources].map(([id, source]) => [id, source.specification])),
    layers: [...layers.values()],
  }));
  assert.deepEqual(validateStyleMin(style), [], 'native line layers satisfy the installed MapLibre style specification');
  simulation.setVisible(true);
  simulation.deploy({ ...createMissionDraft(12), origin: navigation.INITIAL_CENTER, waypoints: [navigation.WAYPOINT] });
  simulation.setPlaying(true);
  let snapshots = 0;
  simulation.subscribe(() => snapshots++);
  function step() {
    now += 1000 / 60;
    const callbacks = [...scheduled.values()]; scheduled.clear();
    for (const callback of callbacks) callback(now);
  }
  const oldUI = simulation.getSnapshot();
  const futureWrites = future.writes;
  step();
  assert.equal(simulation.getSnapshot(), oldUI, 'UI did not tick');
  assert.equal(markers[0].position, simulation.getFrame().position);
  assert.equal(vesselMarker.heading, simulation.getFrame().heading, 'hull heading matches live movement');
  assert.ok(Number(vesselMarker.element.style.getPropertyValue('--wake-opacity')) > 0, 'wake is visible underway');
  assert.equal(markers[1].position, simulation.getFrame().position);
  assert.equal(camera, simulation.getFrame().position);
  assert.deepEqual(live.data.features[0].geometry.coordinates.at(-1), simulation.getFrame().position, 'trail tip uses live frame');
  assert.deepEqual(live.data.features[1].geometry.coordinates[0], simulation.getFrame().position, 'remaining route starts at the same live position');
  assert.deepEqual(live.data.features[1].geometry.coordinates[1], navigation.WAYPOINT);
  for (let i = 0; i < 1199; i++) step();
  assert.ok(snapshots <= 80);
  assert.ok(history.data.features[0].geometry.coordinates.length > 2, 'sampled track is a native geographic line');
  assert.ok(history.writes < 40, 'history is not rebuilt every frame');
  assert.deepEqual(live.data.features[0].geometry.coordinates[1], simulation.getFrame().position);
  assert.equal(live.data.features.length, 2, 'per-frame source contains only the trail tip and current leg');
  assert.equal(future.writes, futureWrites, 'future route is not rebuilt each frame');
  const pendingBefore = [...scheduled.keys()];
  renderer.setOptions({ follow: false, showRangeRings: false });
  assert.deepEqual([...scheduled.keys()], pendingBefore, 'display toggles do not restart simulation');
  assert.equal(markers[1].element.children[0].getAttribute('data-visible'), 'false');
  const writesBeforePan = live.writes;
  camera = [camera[0] + 0.01, camera[1]];
  emit('move');
  assert.equal(live.writes, writesBeforePan, 'camera changes do not rebuild geographic lines');
  emit('dragstart');
  assert.equal(pans, 1);
  simulation.setMultiplier(3600);
  for (let i = 0; i < 100 && simulation.getFrame().playing; i++) step();
  assert.equal(simulation.getFrame().phase, 'complete');
  for (const source of sources.values()) assert.equal(source.data.features.length, 0, 'completion clears all route and trail sources');
  simulation.deploy({ ...createMissionDraft(12), waypoints: [navigation.destinationFrom(navigation.WAYPOINT, 90, 1), navigation.destinationFrom(navigation.WAYPOINT, 90, 2)] });
  step();
  assert.equal(future.data.features.length, 1);
  assert.ok(history.data.features.length > 0);
  simulation.abort();
  for (const source of sources.values()) assert.equal(source.data.features.length, 0, 'abort clears all route and trail sources');
  emit('move');
  for (const source of sources.values()) assert.equal(source.data.features.length, 0, 'camera changes cannot restore an ended mission');
  simulation.reset();
  assert.equal(history.data.features.length, 0);
  assert.equal(live.data.features.length, 0);
  assert.equal(markers[0].position, simulation.getFrame().position);
  rejectUpdates = true;
  simulation.setSpeed(18);
  await Promise.resolve();
  assert.equal(errors.length, 1, 'active worker failure uses MapLibre error event');
  errors.length = 0;
  simulation.setSpeed(12);
  renderer.destroy();
  renderer.destroy(); // Strict Mode/style changes can repeat cleanup paths.
  await Promise.resolve();
  assert.equal(errors.length, 0, 'pending worker failure is harmless after disposal');
  assert.equal(layers.size, 0, 'native line layers cleaned up');
  assert.equal(sources.size, 0, 'native line sources cleaned up');
  assert.equal(vesselMarker.removed, undefined, 'mapcn retains ownership of its marker');
  assert.equal(markers[1].removed, true, 'renderer removes only its own markers');
  assert.ok([...listeners.values()].every(group => group.size === 0));
  assert.equal(document.body.querySelector('svg'), null);
  rejectUpdates = false;
  // The mapcn isLoaded effect tears down before setStyle and reattaches once
  // the replacement style loads. Recreate against the same simulation/marker.
  simulation.setVisible(true);
  simulation.deploy({ ...createMissionDraft(12), origin: navigation.INITIAL_CENTER, waypoints: [navigation.WAYPOINT] });
  simulation.setPlaying(true);
  step();
  const replacement = createVesselRenderer(map as unknown as Parameters<typeof createVesselRenderer>[0], { Marker } as unknown as Parameters<typeof createVesselRenderer>[1], simulation,
    { marker: vesselMarker as unknown as import('maplibre-gl').Marker }, { follow: false, showRangeRings: true }, () => pans++);
  assert.equal(layers.size, 5, 'trail and remaining-route layers recreated after a style swap');
  const replacementTail = [...layers.values()].find(layer => layer.id.endsWith('-tail'));
  assert.ok(replacementTail);
  const replacementLive = sources.get(replacementTail.source);
  assert.ok(replacementLive);
  assert.deepEqual(replacementLive.data.features[0].geometry.coordinates[1], simulation.getFrame().position, 'restores current position, not initial position');
  replacement.destroy();
  assert.equal(layers.size, 0);
  assert.equal(sources.size, 0);
});
