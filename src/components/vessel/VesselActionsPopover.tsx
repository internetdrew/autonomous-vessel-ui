import { PANEL_ACTION_BASE_CLASS, PANEL_ACTION_PRIMARY_CLASS, PANEL_ACTION_SECONDARY_CLASS } from '@/components/PanelAction';
import { useSyncExternalStore } from 'react';
import type { RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Drawer } from '@base-ui/react/drawer';
import { VesselPanelClose } from './VesselPanelHeader';
import { VesselActionsDrawer } from './VesselActionsDrawer';
import { VesselCardHeader, VesselHoverCard } from './VesselHoverCard';
import { useFleetInteraction } from '@/lib/vessel/use-interactions';
import { selectPlanningVesselId } from '@/lib/vessel/interactions';
import { getVesselIdentity, isMissionInProgress } from '@/lib/vessel/vessel';
import type { Vessel } from '@/lib/vessel/vessel';
import type { MissionDrawerPayload } from './MissionDrawer';
import type { ActivityPayload } from './ActivityDrawer';

export type VesselActionsProps = {
  vessel: Vessel;
  missionDrawer: Drawer.Handle<MissionDrawerPayload>;
  activityDrawer: Drawer.Handle<ActivityPayload>;
  markerButton: RefObject<HTMLButtonElement | null>;
  onOpenDrawer: () => void;
  resolveFinalFocus: () => HTMLButtonElement | false;
};

export function VesselActionsPopover(props: VesselActionsProps & { mobile: boolean; }) {
  return props.mobile
    ? <Drawer.Portal><VesselActionsContent {...props} /></Drawer.Portal>
    : <Popover.Portal><VesselActionsContent {...props} /></Popover.Portal>;
}

function VesselActionsContent({ mobile, vessel, missionDrawer, activityDrawer, markerButton, onOpenDrawer, resolveFinalFocus }: VesselActionsProps & { mobile: boolean; }) {
  const { simulation } = vessel;
  const snapshot = useSyncExternalStore(
    simulation.subscribe,
    simulation.getSnapshot,
  );
  const planning = useFleetInteraction(
    state => selectPlanningVesselId(state) !== null,
  );
  const missionDrawerOpen = useFleetInteraction(
    state => state.missionPanel?.vesselId === vessel.id,
  );
  const header = (
    <VesselCardHeader
      vessel={vessel}
      snapshot={snapshot}
      headerAction={<VesselPanelClose as={mobile ? Drawer.Close : Popover.Close} label='Close vessel actions' />}
    />
  );
  const card = <VesselHoverCard vessel={vessel} snapshot={snapshot} />;
  const actions = (
    <footer className='mt-5 flex flex-col gap-2.5'>
      {/* Keep the trigger registered while Base UI captures its payload. */}
      <Drawer.Trigger
        hidden={missionDrawerOpen}
        data-vessel-id={vessel.id}
        handle={missionDrawer}
        payload={{
          vesselId: vessel.id,
          returnFocus: markerButton,
        }}
        onClick={() => {
          if (snapshot.phase === 'complete' || snapshot.phase === 'aborted')
            simulation.clearFinishedMission();
          onOpenDrawer();
        }}
        className={`${PANEL_ACTION_BASE_CLASS} panel-action-padding font-semibold ${planning ? PANEL_ACTION_SECONDARY_CLASS : PANEL_ACTION_PRIMARY_CLASS}`}
      >
        {isMissionInProgress(snapshot) ? 'View mission' : 'Plan a mission'}
      </Drawer.Trigger>
      <Drawer.Trigger
        data-vessel-id={vessel.id}
        handle={activityDrawer}
        payload={{ vesselId: vessel.id, returnFocus: markerButton }}
        onClick={onOpenDrawer}
        className={`${PANEL_ACTION_BASE_CLASS} ${PANEL_ACTION_SECONDARY_CLASS} mission-cta panel-action-padding font-medium`}
      >
        View activity
      </Drawer.Trigger>
    </footer>
  );
  if (mobile) return <VesselActionsDrawer {...{ vessel, header, card, actions, resolveFinalFocus }} />;
  return (
    <Popover.Positioner
      side='right'
      sideOffset={20}
      collisionPadding={12}
      collisionAvoidance={{
        side: 'flip',
        align: 'shift',
        fallbackAxisSide: 'end',
      }}
      className='z-50 data-anchor-hidden:invisible'
    >
      <Popover.Popup
        finalFocus={resolveFinalFocus}
        className='relative w-72 max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto origin-(--transform-origin) rounded-vessel-popover border border-neutral-800 bg-neutral-900 p-panel-content text-sm text-neutral-100 shadow-[0_8px_24px_rgba(0,0,0,0.22)] outline-none transition-[scale,opacity] duration-100 ease-out data-starting-style:scale-[0.98] data-starting-style:opacity-0 data-ending-style:scale-[0.98] data-ending-style:opacity-0 motion-reduce:transition-none'
      >
        <Popover.Title className='sr-only'>
          {getVesselIdentity(vessel)}
        </Popover.Title>
        <Popover.Description className='sr-only'>
          Vessel awareness and actions
        </Popover.Description>
        {header}
        {card}
        {actions}
      </Popover.Popup>
    </Popover.Positioner>
  );
}
