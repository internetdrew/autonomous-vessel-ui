import type { ReactNode, Ref } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Popover } from '@base-ui/react/popover';
import { X } from 'lucide-react';
import { PANEL_ICON_BUTTON_CLASS } from '@/components/CloseButton';
import { cn } from '@/lib/utils';

export const VESSEL_CALLSIGN_CLASS = 'font-geist-mono text-[13px] font-semibold text-neutral-100';

export function VesselPanelHeader({ identity, leading, trailing, children, className }: {
  identity: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('grid shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] items-center gap-x-2 gap-y-3', className)}>
      {leading && <div className='col-start-1 row-start-1 min-w-0 text-xs'>{leading}</div>}
      <div className='col-start-2 row-start-1 min-w-0 text-center'>{identity}</div>
      {children}
      {trailing && <div className='col-start-3 row-start-1 flex justify-self-end'>{trailing}</div>}
    </header>
  );
}

export function VesselDrawerHeader({ identity, leading, title, titleRef, hideTitle, titleAccessory, close, children, className }: {
  identity: ReactNode;
  leading?: ReactNode;
  title: string;
  titleRef?: Ref<HTMLHeadingElement>;
  hideTitle?: boolean;
  titleAccessory?: ReactNode;
  close: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <VesselPanelHeader
      identity={<Drawer.Description className='text-xs'>{identity}</Drawer.Description>}
      leading={leading}
      trailing={close}
      className={cn('px-panel-content pt-panel-content pb-3', className)}
    >
      <div className={hideTitle ? 'sr-only' : 'col-span-full row-start-2 flex items-center justify-between gap-3'}>
        <Drawer.Title ref={titleRef} tabIndex={titleRef ? -1 : undefined} className='text-left text-lg font-medium outline-none'>
          {title}
        </Drawer.Title>
        {titleAccessory}
      </div>
      {children && <div className='col-span-full'>{children}</div>}
    </VesselPanelHeader>
  );
}

export function VesselPanelClose({ as: Close, label, ref, className }: {
  as: typeof Drawer.Close | typeof Popover.Close;
  label: string;
  ref?: Ref<HTMLButtonElement>;
  className?: string;
}) {
  return (
    <Close ref={ref} aria-label={label} className={cn(PANEL_ICON_BUTTON_CLASS, className)}>
      <X aria-hidden='true' className='size-4' />
    </Close>
  );
}
