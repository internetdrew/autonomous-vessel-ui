import type { ReactNode, Ref } from 'react';
import { Button } from '@base-ui/react/button';
import { Drawer } from '@base-ui/react/drawer';
import { ChevronLeft } from 'lucide-react';
import { PANEL_ICON_BUTTON_CLASS } from '@/components/CloseButton';
import type { Vessel } from '@/lib/vessel/vessel';
import { VESSEL_CALLSIGN_CLASS, VesselDrawerHeader, VesselPanelClose } from './VesselPanelHeader';

export function MissionPanelHeader({ vessel, title, hideTitle, showMaxSpeed, titleRef, closeLabel, closeRef, back, status, children }: {
  vessel: Vessel;
  title: string;
  hideTitle?: boolean;
  showMaxSpeed?: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  closeLabel: string;
  closeRef?: Ref<HTMLButtonElement>;
  back?: { label: string; onClick: () => void; animateEntrance?: boolean };
  status?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <VesselDrawerHeader
      identity={<span className={`block tracking-wide ${VESSEL_CALLSIGN_CLASS}`}>{vessel.id}</span>}
      leading={back ? (
        <Button type='button' aria-label={back.label} className={PANEL_ICON_BUTTON_CLASS} onClick={back.onClick}>
          <ChevronLeft aria-hidden='true' className={`size-4 ${back.animateEntrance ? 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-1 motion-safe:duration-150 motion-safe:ease-out' : ''}`} />
        </Button>
      ) : status}
      title={title}
      titleRef={titleRef}
      hideTitle={hideTitle}
      titleAccessory={showMaxSpeed && (
        <span className='shrink-0 whitespace-nowrap text-xs font-medium text-neutral-100 tabular-nums'>
          {Math.floor(vessel.simulation.maxSpeed)} kn <span className='font-normal text-neutral-400'>max</span>
        </span>
      )}
      close={<VesselPanelClose as={Drawer.Close} ref={closeRef} label={closeLabel} />}
    >
      {children}
    </VesselDrawerHeader>
  );
}
