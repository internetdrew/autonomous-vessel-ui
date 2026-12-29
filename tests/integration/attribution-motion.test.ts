// @vitest-environment jsdom

import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { animate } from 'motion';
import { animateAttributionCollapse } from '@/lib/attribution-motion';

vi.mock('motion', () => ({ animate: vi.fn() }));

function setup(reduced = false) {
  const pending: (() => void)[] = [];
  vi.mocked(animate).mockImplementation(() => {
    const promise = new Promise<void>(resolve => pending.push(resolve));
    return Object.assign(promise, { cancel: vi.fn() }) as unknown as ReturnType<
      typeof animate
    >;
  });
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener() {},
    removeEventListener() {},
  }));

  const attribution = document.createElement('details');
  attribution.className = 'maplibregl-compact maplibregl-compact-show';
  attribution.open = true;
  attribution.style.border = '1px solid';
  attribution.innerHTML =
    '<summary class="maplibregl-ctrl-attrib-button"></summary><div class="maplibregl-ctrl-attrib-inner" style="opacity: 0.5"></div>';
  const button = attribution.querySelector('summary')!;
  vi.spyOn(button, 'click').mockImplementation(() =>
    assert.fail('attribution must never synthesize a click'),
  );
  return {
    controls: animateAttributionCollapse(attribution),
    button,
    attribution,
    classes: { has: (value: string) => attribution.classList.contains(value) },
    attributes: { has: (value: string) => attribution.hasAttribute(value) },
    pending,
  };
}

test('timed collapse closes native details without generating clicks', async () => {
  const { controls, classes, attributes, pending } = setup();
  controls.collapse();
  assert.ok(classes.has('maplibregl-compact-show'));
  pending[0]();
  await Promise.resolve();
  assert.equal(classes.has('maplibregl-compact-show'), false);
  assert.equal(attributes.has('open'), false);
  controls.destroy();
});

test('reduced motion collapses directly with no animation or generated input', () => {
  const { controls, classes, attributes, pending } = setup(true);
  controls.collapse();
  assert.equal(classes.has('maplibregl-compact-show'), false);
  assert.equal(attributes.has('open'), false);
  assert.equal(pending.length, 0);
  controls.destroy();
});

test('a real second press cancels collapse and stale completion cannot close credits', async () => {
  const { controls, button, pending, classes, attributes } = setup();
  controls.collapse();
  button.dispatchEvent(
    new MouseEvent('click', { detail: 1, cancelable: true }),
  );
  pending[0]();
  await Promise.resolve();
  assert.ok(classes.has('maplibregl-compact-show'));
  assert.ok(attributes.has('open'));
  controls.destroy();
  button.dispatchEvent(
    new MouseEvent('click', { detail: 1, cancelable: true }),
  );
  assert.equal(pending.length, 4, 'destroy detaches input listeners');
});

test('unmount cancels pending completion without changing attribution state', async () => {
  const { controls, classes, pending } = setup();
  controls.collapse();
  controls.destroy();
  pending[0]();
  await Promise.resolve();
  assert.ok(classes.has('maplibregl-compact-show'));
});

test('keyboard toggles immediately without generating animation or input', () => {
  const { controls, button, classes, attributes, pending } = setup();
  const press = () =>
    button.dispatchEvent(
      new MouseEvent('click', { detail: 0, cancelable: true }),
    );
  press();
  assert.equal(classes.has('maplibregl-compact-show'), false);
  assert.equal(attributes.has('open'), false);
  press();
  assert.ok(classes.has('maplibregl-compact-show'));
  assert.ok(attributes.has('open'));
  assert.equal(pending.length, 0);
  controls.destroy();
});

test('pointer entry reverses automatic collapse and stale close cannot win', async () => {
  const { controls, attribution, classes, pending } = setup();
  controls.collapse();
  attribution.dispatchEvent(new MouseEvent('mouseenter'));
  assert.equal(pending.length, 4);
  pending[0]();
  await Promise.resolve();
  assert.ok(classes.has('maplibregl-compact-show'));
  pending[2]();
  await Promise.resolve();
  assert.ok(classes.has('maplibregl-compact-show'));
  controls.destroy();
});
