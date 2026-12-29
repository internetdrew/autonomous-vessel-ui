import type { ReactNode } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { getVesselIdentity, type Vessel } from '@/lib/vessel/vessel';

type Props = {
  vessel: Vessel;
  header: ReactNode;
  card: ReactNode;
  actions: ReactNode;
  resolveFinalFocus: () => HTMLButtonElement | false;
};

export function VesselActionsDrawer({ vessel, header, card, actions, resolveFinalFocus }: Props) {
  return (
    <Drawer.Viewport className='vessel-details-viewport pointer-events-none fixed inset-0 z-50 flex items-end justify-center'>
      <Drawer.Popup
        finalFocus={resolveFinalFocus}
        className='vessel-details-sheet pointer-events-auto relative flex w-full flex-col rounded-vessel-popover border border-neutral-800 bg-neutral-900 text-sm text-neutral-100 shadow-[0_-8px_32px_rgba(0,0,0,0.24)] outline-none'
      >
        <div className='shrink-0 px-panel-content pt-1'>
          <div aria-hidden='true' className='flex touch-none justify-center py-2.5'>
            <span className='h-1 w-10 rounded-full bg-neutral-600' />
          </div>
          <div className='pt-2'>{header}</div>
          <Drawer.Title className='sr-only'>{getVesselIdentity(vessel)}</Drawer.Title>
          <Drawer.Description className='sr-only'>Vessel status, position, fuel, and actions.</Drawer.Description>
        </div>
        <Drawer.Content className='min-h-0 overflow-y-auto overscroll-contain px-panel-content pb-panel-content'>
          {card}
          {actions}
        </Drawer.Content>
      </Drawer.Popup>
    </Drawer.Viewport>
  );
}
