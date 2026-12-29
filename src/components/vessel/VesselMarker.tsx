import { useRef, useState, useSyncExternalStore } from 'react';
import type { Ref } from 'react';
import type { Marker } from 'maplibre-gl';
import { getFuelAppearance } from '@/lib/vessel/fuel';
import { Drawer } from '@base-ui/react/drawer';
import { Popover } from '@base-ui/react/popover';
import { MapMarker, MarkerContent } from '@/components/ui/map';
import { useFleetInteraction, useFleetInteractions } from '@/lib/vessel/use-interactions';
import { selectActiveVesselId, selectPlanningVesselId } from '@/lib/vessel/interactions';
import { getVesselIdentity, isMissionInProgress } from '@/lib/vessel/vessel';
import { VesselActionsRoot } from './VesselActionsRoot';
import { vesselHullMarkup } from './vesselHull';
import { VesselActionsPopover } from './VesselActionsPopover';
import type { VesselActionsProps } from './VesselActionsPopover';

type Props = Omit<VesselActionsProps, 'markerButton' | 'onOpenDrawer' | 'resolveFinalFocus'> & {
  marker: Ref<Marker>;
  missionMarker: Ref<Marker>;
};

const mobileQuery = '(max-width: 639px)';
const subscribeMobile = (notify: () => void) => {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const getMobile = () => window.matchMedia(mobileQuery).matches;


export function VesselMarker({ vessel, missionDrawer, activityDrawer, marker, missionMarker }: Props) {
  const mobile = useSyncExternalStore(subscribeMobile, getMobile, () => false);
  const Trigger = mobile ? Drawer.Trigger : Popover.Trigger;
  const { simulation } = vessel;
  const [initialFrame] = useState(() => simulation.getFrame());
  const interactions = useFleetInteractions();
  const popoverOpen = useFleetInteraction(state => state.popoverVesselId === vessel.id);
  const selected = useFleetInteraction(state => selectActiveVesselId(state) === vessel.id);
  const selectionDisabled = useFleetInteraction(state => selectPlanningVesselId(state) !== null);
  const missionActive = useSyncExternalStore(simulation.subscribe, () => isMissionInProgress(simulation.getSnapshot()));
  const fuelWarnings = vessel.fuelTanks.flatMap(tank => {
    if (tank.capacityLiters <= 0) return [];
    const percent = tank.remainingLiters / tank.capacityLiters * 100;
    const { label } = getFuelAppearance(percent);
    return label === 'Normal' ? [] : [{ name: tank.name, label, percent }];
  });
  const criticalFuel = fuelWarnings.some(tank => tank.label === 'Critical');
  const fuelDescription = fuelWarnings.map(tank =>
    `${tank.name} fuel ${tank.label.toLowerCase()}, ${Math.round(tank.percent)} percent`,
  ).join('. ');
  const [markerHovered, setMarkerHovered] = useState(false);
  const [markerFocused, setMarkerFocused] = useState(false);
  const openingDrawer = useRef(false);
  const markerButton = useRef<HTMLButtonElement | null>(null);
  const vesselReturnFocus = useRef<HTMLButtonElement | null>(null);
  const focusTarget = () => markerButton.current?.closest('.maplibregl-map')
    ?.querySelector<HTMLButtonElement>(`.vessel-identity[data-vessel-id="${CSS.escape(vessel.id)}"]`)
    ?? markerButton.current;
  return (
    <VesselActionsRoot mobile={mobile}
      open={popoverOpen && !selectionDisabled}
      onOpenChange={open => {
        if (open && selectionDisabled) return;
        if (open) {
          openingDrawer.current = false;
          vesselReturnFocus.current = focusTarget();
        }
        interactions.dispatch(open
          ? { type: 'open-actions', vesselId: vessel.id, replaceSheets: mobile }
          : { type: 'close-actions', vesselId: vessel.id });
      }}
    >
      <MapMarker
        ref={missionMarker}
        longitude={initialFrame.position[0]}
        latitude={initialFrame.position[1]}
        rotationAlignment='viewport'
        pitchAlignment='viewport'
        subpixelPositioning
      >
        <MarkerContent className='pointer-events-none relative'>
          <svg
            aria-hidden='true'
            width='108'
            height='108'
            viewBox='0 0 144 144'
            fill='none'
            className='vessel-mission-brackets'
            data-active={missionActive}
            data-engaged={(markerHovered && !selectionDisabled) || markerFocused || (missionActive && selected)}
          >
            <path
              d='M24 2H2V24M120 2H142V24M2 120V142H24M120 142H142V120'
              stroke='currentColor'
              strokeWidth='3'
            />
          </svg>
          {fuelWarnings.length > 0 && (
            <svg
              aria-hidden='true'
              viewBox='0 0 24 24'
              className={`vessel-fuel-icon pointer-events-none absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 ${criticalFuel ? 'text-red-400' : 'text-[#d49a4e]'}`}
            >
              <path fill='currentColor' fillRule='evenodd' d='M5 2h8a2 2 0 0 1 2 2v16h2v2H1v-2h2V4a2 2 0 0 1 2-2Zm0 3v6h8V5Z' />
              <path d='M15 13h2v4a2 2 0 0 0 4 0v-7l-3-4' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
            </svg>
          )}
        </MarkerContent>
      </MapMarker>
      <MapMarker
        ref={marker}
        longitude={initialFrame.position[0]}
        latitude={initialFrame.position[1]}
        rotation={initialFrame.heading}
        rotationAlignment='map'
        pitchAlignment='map'
        subpixelPositioning
      >
        <MarkerContent>
          <Trigger
            ref={markerButton}
            tabIndex={-1}
            disabled={selectionDisabled}
            aria-describedby={selectionDisabled ? 'vessel-selection-status' : undefined}
            aria-label={`Show ${getVesselIdentity(vessel)} actions${fuelDescription ? `. ${fuelDescription}` : ''}`}
            onPointerEnter={event => {
              if (event.pointerType === 'mouse' || event.pointerType === 'pen')
                setMarkerHovered(true);
            }}
            onPointerLeave={() => setMarkerHovered(false)}
            onPointerCancel={() => setMarkerHovered(false)}
            onFocus={event => {
              const focused = event.currentTarget.matches(':focus-visible');
              setMarkerFocused(focused);
            }}
            onBlur={() => setMarkerFocused(false)}
            className='relative block cursor-pointer disabled:cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring'
          >
            <svg
              data-vessel-hull={vessel.id}
              data-selected={selected}
              data-hovered={markerHovered && !selectionDisabled}
              data-unavailable={selectionDisabled && !selected}
              viewBox='0 0 100 220'
              aria-hidden='true'
              dangerouslySetInnerHTML={{
                __html: vesselHullMarkup(vessel.series.silhouette),
              }}
              className='h-24 w-auto vessel-hull-art drop-shadow-lg data-[unavailable=true]:opacity-[0.38] data-[unavailable=false]:data-[selected=false]:hover:[&>path]:stroke-neutral-100/80 data-[selected=true]:[&>path]:stroke-(--vessel-highlight)'
            />
            <svg viewBox='0 0 36 46' fill='none' aria-hidden='true' className='vessel-wake'>
              <path d='M15 1C14 17 11 32 1 45M21 1C22 17 25 32 35 45' stroke='currentColor' />
            </svg>
          </Trigger>
        </MarkerContent>
        <VesselActionsPopover mobile={mobile} vessel={vessel} missionDrawer={missionDrawer} activityDrawer={activityDrawer} markerButton={vesselReturnFocus} onOpenDrawer={() => { openingDrawer.current = true; }} resolveFinalFocus={() => openingDrawer.current || (interactions.getSnapshot().popoverVesselId !== null && interactions.getSnapshot().popoverVesselId !== vessel.id) ? false : focusTarget() ?? false} />
      </MapMarker>
    </VesselActionsRoot>
  );
}
