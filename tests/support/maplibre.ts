import { vi } from 'vitest';
import type { Coordinate } from '@/lib/vessel/navigation';

class Events {
  private listeners = new Map<string, Set<(event?: unknown) => void>>();

  on(name: string, callback: (event?: unknown) => void): void;
  on(name: string, layer: string, callback: (event?: unknown) => void): void;
  on(name: string, callbackOrLayer: string | ((event?: unknown) => void), callback?: (event?: unknown) => void) {
    const listener = typeof callbackOrLayer === 'string' ? callback! : callbackOrLayer;
    const group = this.listeners.get(name) ?? new Set();
    group.add(listener);
    this.listeners.set(name, group);
  }

  off(name: string, listenerOrLayer: string | ((event?: unknown) => void), callback?: (event?: unknown) => void) {
    this.listeners.get(name)?.delete(typeof listenerOrLayer === 'string' ? callback! : listenerOrLayer);
  }

  fire(name: string, event?: unknown) {
    this.listeners.get(name)?.forEach(listener => listener(event));
  }
}

export class TestMap extends Events {
  static current: TestMap;
  painter = {};
  private canvas = document.createElement('canvas');
  private sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
  private layers = new Map<string, { id: string }>();
  private center: Coordinate;
  private zoom: number;
  private container: HTMLElement;

  constructor({ container, center, zoom }: { container: HTMLElement; center: Coordinate; zoom: number }) {
    super();
    this.container = container;
    container.classList.add('maplibregl-map');
    this.center = center;
    this.zoom = zoom;
    TestMap.current = this;
    container.append(this.canvas);
    queueMicrotask(() => {
      this.fire('style.load');
      this.fire('load');
    });
  }

  getContainer() { return this.container; }
  getCanvas() { return this.canvas; }
  getCenter() { return lngLat(this.center); }
  getZoom() { return this.zoom; }
  getBearing() { return 0; }
  getPitch() { return 0; }
  isMoving() { return false; }
  project() { return { x: 320, y: 240 }; }
  getStyle() { return { layers: [...this.layers.values()] }; }
  remove() { this.canvas.remove(); }

  jumpTo({ center, zoom }: { center?: Coordinate; zoom?: number }) {
    this.center = center ?? this.center;
    this.zoom = zoom ?? this.zoom;
    this.fire('move');
  }

  easeTo = vi.fn(this.jumpTo);
  fitBounds = vi.fn();
  resetNorthPitch = vi.fn();
  zoomTo = vi.fn((zoom: number) => this.jumpTo({ zoom }));

  addSource(id: string) { this.sources.set(id, { setData: vi.fn().mockResolvedValue(undefined) }); }
  getSource(id: string) { return this.sources.get(id); }
  removeSource(id: string) { this.sources.delete(id); }
  addLayer(layer: { id: string }) { this.layers.set(layer.id, layer); }
  getLayer(id: string) { return this.layers.get(id); }
  removeLayer(id: string) { this.layers.delete(id); }
  setPaintProperty() {}
  setFeatureState() {}
}

function lngLat([lng, lat]: Coordinate) { return { lng, lat }; }

export class Marker extends Events {
  static attached = new Map<HTMLElement, Marker>();
  private element: HTMLElement;
  private position: Coordinate = [0, 0];
  private rotation = 0;
  private offset = { x: 0, y: 0 };
  private rotationAlignment = 'auto';
  private pitchAlignment = 'auto';
  private draggable: boolean;

  constructor({ element, draggable = false }: { element: HTMLElement; draggable?: boolean }) {
    super();
    this.element = element;
    this.draggable = draggable;
  }

  getElement() { return this.element; }
  getLngLat() { return lngLat(this.position); }
  setLngLat(position: Coordinate) { this.position = position; return this; }
  getRotation() { return this.rotation; }
  setRotation(rotation: number) { this.rotation = rotation; return this; }
  getOffset() { return this.offset; }
  setOffset([x, y]: [number, number]) { this.offset = { x, y }; }
  getRotationAlignment() { return this.rotationAlignment; }
  setRotationAlignment(value: string) { this.rotationAlignment = value; }
  getPitchAlignment() { return this.pitchAlignment; }
  setPitchAlignment(value: string) { this.pitchAlignment = value; }
  isDraggable() { return this.draggable; }
  setDraggable(value: boolean) { this.draggable = value; }
  addTo(map: TestMap) {
    map.getContainer().append(this.element);
    Marker.attached.set(this.element, this);
    return this;
  }
  remove() {
    Marker.attached.delete(this.element);
    this.element.remove();
  }
}

export class Popup {
  private element?: HTMLElement;
  private position: Coordinate = [0, 0];

  setMaxWidth() { return this; }
  setOffset() { return this; }
  setDOMContent(element: HTMLElement) { this.element = element; }
  setLngLat(position: ReturnType<typeof lngLat>) { this.position = [position.lng, position.lat]; return this; }
  getLngLat() { return lngLat(this.position); }
  isOpen() { return this.element?.isConnected ?? false; }
  addTo(map: TestMap) { if (this.element) map.getContainer().append(this.element); }
  remove() { this.element?.remove(); }
}

export const mapLibre = {
  Map: TestMap,
  Marker,
  Popup,
  getWorkerUrl: () => 'test-worker',
};
