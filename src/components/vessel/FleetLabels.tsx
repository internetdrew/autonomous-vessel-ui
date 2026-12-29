import { centerMapOnVessel } from '@/lib/mission-camera';
import { getVesselIdentity } from '@/lib/vessel/vessel';
import { useFleetInteraction, useFleetInteractions } from '@/lib/vessel/use-interactions';
import { selectActiveVesselId, selectPlanningVesselId } from '@/lib/vessel/interactions';
import { useLayoutEffect, useRef } from 'react';
import { useMap } from '@/components/ui/map';
import { placeVesselLabel, relativeLabelRect } from '@/lib/vessel/label-placement';
import type { LabelRect, LabelSide } from '@/lib/vessel/label-placement';
import type { Vessel } from '@/lib/vessel/vessel';

// Separate viewport overlay: vessel headings never rotate the identity text.
export function FleetLabels({ vessels, onFocusVessel }: { vessels: readonly Vessel[]; onFocusVessel: () => void }) {
  const interactions = useFleetInteractions();
  const selectedVesselId = useFleetInteraction(selectActiveVesselId);
  const popoverVesselId = useFleetInteraction(state => state.popoverVesselId);
  const planningVesselId = useFleetInteraction(selectPlanningVesselId);
  const lockedVesselId = planningVesselId;
  const { map, isLoaded } = useMap();
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!map || !isLoaded || !root.current) return;
    const overlay = root.current;
    const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    let pendingOpen: (() => void) | undefined;
    const entries = vessels.map(vessel => {
      const label = document.createElement('button');
      label.type = 'button';
      label.setAttribute('aria-label', `Show ${getVesselIdentity(vessel)} actions`);
      label.setAttribute('aria-haspopup', 'dialog');
      label.setAttribute('aria-expanded', 'false');
      // Keep taps on badges out of map gestures and waypoint placement.
      const stopPropagation = (event: Event) => event.stopPropagation();
      label.addEventListener('mousedown', stopPropagation);
      label.addEventListener('touchstart', stopPropagation);
      label.addEventListener('click', event => {
        event.stopPropagation();
        if (selectPlanningVesselId(interactions.getSnapshot())) return;
        if (pendingOpen) {
          map.off('moveend', pendingOpen);
          pendingOpen = undefined;
          map.stop();
        }
        label.focus({ preventScroll: true });
        const openDetails = () => {
          if (document.activeElement !== label || selectPlanningVesselId(interactions.getSnapshot()) ||
              interactions.getSnapshot().popoverVesselId === vessel.id) return;
          const hull = map.getContainer().querySelector(`[data-vessel-hull="${CSS.escape(vessel.id)}"]`);
          hull?.closest('button')?.click();
        };
        if (label.dataset.offscreen !== 'true') {
          openDetails();
          return;
        }
        onFocusVessel();
        pendingOpen = () => {
          pendingOpen = undefined;
          openDetails();
        };
        map.once('moveend', pendingOpen);
        centerMapOnVessel(map, vessel);
      });
      label.className = 'vessel-identity';
      label.dataset.vesselId = vessel.id;
      const content = document.createElement('span');
      content.className = 'vessel-identity-content block w-max';
      const fleetId = document.createElement('span');
      fleetId.textContent = vessel.id;
      const series = document.createElement('span');
      series.className = 'vessel-identity-series mt-px block font-sans text-[10px]/3 font-normal text-neutral-400';
      series.textContent = vessel.series.label;
      content.append(fleetId, series);
      label.append(content);
      overlay.append(label);
      return { vessel, label, side: 'below' as LabelSide };
    });
    const update = () => {
      const overlayBounds = overlay.getBoundingClientRect();
      const viewport = { width: overlay.clientWidth, height: overlay.clientHeight };
      if (!overlayBounds.width || !overlayBounds.height) return;
      const images = [...map.getContainer().querySelectorAll<SVGSVGElement>('[data-vessel-hull]')];
      // Batch all geometry reads before positioning any labels.
      const measurements = entries.flatMap(entry => {
        const image = images.find(image => image.dataset.vesselHull === entry.vessel.id);
        if (!image) return [];
        const outline = image.querySelector<SVGGeometryElement>('path');
        if (!outline) return [];
        // Use rendered CSS bounds, not SVG screen matrices: ancestor transforms
        // and zoom are not represented consistently by getScreenCTM in WebKit.
        const bounds = relativeLabelRect(outline.getBoundingClientRect(), overlayBounds, viewport);
        // A small inset allowance includes the hull stroke in collision checks.
        const hull = { x: bounds.x - 1, y: bounds.y - 1, width: bounds.width + 2, height: bounds.height + 2 };
        return [{ entry, hull, image, markerButton: image.closest('button'), size: { width: entry.label.offsetWidth, height: entry.label.offsetHeight } }];
      });
      const occupied: LabelRect[] = measurements.map(item => item.hull);
      for (const { entry, hull, image, markerButton, size } of measurements) {
        const accessibleName = markerButton?.getAttribute('aria-label');
        if (accessibleName && entry.label.getAttribute('aria-label') !== accessibleName) {
          entry.label.setAttribute('aria-label', accessibleName);
        }
        const offscreen = hull.x >= viewport.width || hull.y >= viewport.height ||
          hull.x + hull.width <= 0 || hull.y + hull.height <= 0;
        const offscreenValue = String(offscreen);
        if (entry.label.dataset.offscreen !== offscreenValue) {
          entry.label.dataset.offscreen = offscreenValue;
        }
        const hovered = fineHover.matches && (entry.label.matches(':hover') || markerButton?.matches(':hover'));
        const engaged = !offscreen && !entry.label.disabled && Boolean(hovered || entry.label.matches(':focus-visible'));
        entry.label.toggleAttribute('data-marker-engaged', engaged);
        image.toggleAttribute('data-label-engaged', engaged);
        const placement = placeVesselLabel(hull, size, viewport, occupied, entry.side, offscreen ? 14 : 6);
        occupied.push(placement);
        entry.side = placement.side;
        entry.label.style.transform = `translate(${placement.x}px, ${placement.y}px)`;
      }
    };
    // Coalesce telemetry/resize notifications and read after marker DOM writes.
    let pendingFrame = 0;
    const scheduleUpdate = () => {
      if (pendingFrame) return;
      pendingFrame = requestAnimationFrame(() => { pendingFrame = 0; update(); });
    };
    const rendered = () => {
      cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      update();
    };
    const unsubscribe = vessels.map(vessel => vessel.simulation.subscribeFrames(scheduleUpdate));
    map.on('render', rendered);
    map.on('resize', scheduleUpdate);
    const container = map.getContainer();
    const engagementEvents = ['pointerover', 'pointerout', 'focusin', 'focusout'] as const;
    engagementEvents.forEach(event => container.addEventListener(event, scheduleUpdate));
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    entries.forEach(({ label }) => resizeObserver.observe(label));
    update();
    return () => {
      if (pendingOpen) map.off('moveend', pendingOpen);
      resizeObserver.disconnect();
      unsubscribe.forEach(cleanup => cleanup());
      cancelAnimationFrame(pendingFrame);
      map.off('render', rendered);
      map.off('resize', scheduleUpdate);
      engagementEvents.forEach(event => container.removeEventListener(event, scheduleUpdate));
      entries.forEach(({ label }) => label.remove());
    };
  }, [map, isLoaded, vessels, interactions, onFocusVessel]);
  useLayoutEffect(() => {
    if (!root.current) return;
    // Preserve the badge nodes; only their content and target dimensions change.
    const labels = [...root.current.querySelectorAll<HTMLButtonElement>('.vessel-identity')];
    const targets = labels.flatMap(label => {
      const vessel = vessels.find(vessel => vessel.id === label.dataset.vesselId);
      const content = label.querySelector<HTMLElement>('.vessel-identity-content');
      const series = label.querySelector<HTMLElement>('.vessel-identity-series');
      if (!vessel || !content || !series) return [];
      label.setAttribute('aria-expanded', String(popoverVesselId === vessel.id));
      label.disabled = planningVesselId !== null;
      if (label.disabled) label.setAttribute('aria-describedby', 'vessel-selection-status');
      else label.removeAttribute('aria-describedby');
      label.dataset.selected = String(selectedVesselId === vessel.id);
      label.dataset.unavailable = String(lockedVesselId !== null && lockedVesselId !== vessel.id);
      series.textContent = vessel.series.label;
      return [{ label, content }];
    });
    const sizes = targets.map(({ label, content }) => ({ label, width: content.offsetWidth + 18, height: content.offsetHeight + 12 }));
    sizes.forEach(({ label, width, height }) => {
      label.style.width = `${width}px`;
      label.style.height = `${height}px`;
    });
  }, [map, isLoaded, vessels, planningVesselId, lockedVesselId, selectedVesselId, popoverVesselId]);
  return <div ref={root} className='pointer-events-none absolute inset-0 z-5 overflow-hidden' />;
}
