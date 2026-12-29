import {
  CONFIRM_BACKDROP_CLASS,
  CONFIRM_POPUP_CLASS,
  CONFIRM_CANCEL_CLASS,
  CONFIRM_DESTRUCTIVE_CLASS,
} from '@/components/ConfirmationStyles';
import { TextSwap } from '@/components/TextSwap';
import { useRef, type ReactNode } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { PANEL_ACTION_INSET_CLASS, PanelPrimaryAction } from '@/components/PanelAction';
import { Button } from '@base-ui/react/button';
import { Toast } from '@base-ui/react/toast';
import { useMap } from '@/components/ui/map';
import { useFleetInteractions } from '@/lib/vessel/use-interactions';
import type { VesselFrame } from '@/lib/vessel/simulation';
import type { Vessel } from '@/lib/vessel/vessel';
import { isMissionInProgress } from '@/lib/vessel/vessel';

export const MISSION_SECONDARY_ACTION_CLASS = `flex min-h-8 cursor-pointer items-center ${PANEL_ACTION_INSET_CLASS} px-2 text-cta font-medium hover:bg-list-row-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white pointer-coarse:min-h-11`;

export function MissionOperations({
  vessel,
  snapshot,
  speedAction,
}: {
  vessel: Vessel;
  snapshot: VesselFrame;
  speedAction: ReactNode;
}) {
  const { map } = useMap();
  const interactions = useFleetInteractions();
  const { add } = Toast.useToastManager();
  const keepMissionButton = useRef<HTMLButtonElement | null>(null);
  const abortButton = useRef<HTMLButtonElement | null>(null);
  return (
    <AlertDialog.Root>
      <div className='flex flex-col gap-2'>
        <PanelPrimaryAction
          aria-label={snapshot.playing ? 'Pause mission' : 'Resume mission'}
          onClick={() =>
            vessel.simulation.setPlaying(!vessel.simulation.getFrame().playing)
          }
          className={`py-3 gap-2 ${PANEL_ACTION_INSET_CLASS}`}
        >
          <TextSwap text={snapshot.playing ? 'Pause mission' : 'Resume mission'} />
        </PanelPrimaryAction>
        <div className='flex flex-wrap items-center justify-between gap-x-3'>
          {speedAction}
          <AlertDialog.Trigger
            ref={abortButton}
            render={<Button />}
            className={`${MISSION_SECONDARY_ACTION_CLASS} text-destructive`}
          >
            Abort mission
          </AlertDialog.Trigger>
        </div>
      </div>
      <AlertDialog.Portal container={map?.getContainer()}>
        <AlertDialog.Backdrop className={CONFIRM_BACKDROP_CLASS} />
        <AlertDialog.Viewport className='fixed inset-0 z-90 flex items-center justify-center p-4'>
          <AlertDialog.Popup
            initialFocus={keepMissionButton}
            finalFocus={() =>
              isMissionInProgress(vessel.simulation.getFrame())
                ? abortButton.current
                : false
            }
            className={CONFIRM_POPUP_CLASS}
          >
            <AlertDialog.Title className='text-base font-medium'>
              Abort {vessel.id}’s mission?
            </AlertDialog.Title>
            <AlertDialog.Description className='mt-2 text-sm leading-relaxed text-neutral-400'>
              The vessel will stop at its current position and the remaining
              route will be discarded.
            </AlertDialog.Description>
            <div className='mt-panel-action-gap flex justify-end gap-2'>
              <AlertDialog.Close
                ref={keepMissionButton}
                render={<Button />}
                className={CONFIRM_CANCEL_CLASS}
              >
                Stay on mission
              </AlertDialog.Close>
              <AlertDialog.Close
                render={<Button />}
                onClick={() => {
                  if (!vessel.simulation.abort()) return;
                  interactions.dispatch({ type: 'close-mission' });
                  add({
                    title: <><span className='font-geist-mono'>{vessel.id}</span> mission aborted</>,
                  });
                }}
                className={CONFIRM_DESTRUCTIVE_CLASS}
              >
                Yes, abort
              </AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
