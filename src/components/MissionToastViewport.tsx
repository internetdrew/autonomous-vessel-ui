import { Toast } from '@base-ui/react/toast';
import { X } from 'lucide-react';
import { PANEL_ICON_BUTTON_CLASS } from './CloseButton';
import { useMap } from './ui/map';

export function MissionToastViewport() {
  const { map } = useMap();
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Portal container={map?.getContainer()}>
      <Toast.Viewport className='pointer-events-none fixed inset-x-4 bottom-[var(--drawer-safe-bottom-gap)] z-70 flex flex-col items-center sm:items-end'>
        {toasts.map(toast => (
          <Toast.Root
            key={toast.id}
            toast={toast}
            className='pointer-events-auto w-full max-w-80 rounded-vessel-popover border border-neutral-800 bg-neutral-900 p-panel-content text-neutral-100 shadow-[0_8px_24px_rgba(0,0,0,0.22)] transition-[translate,opacity] duration-150 ease-out data-starting-style:translate-y-1 data-starting-style:opacity-0 data-ending-style:translate-y-1 data-ending-style:opacity-0 motion-reduce:transition-none'
          >
            <Toast.Content className='flex items-center justify-between gap-3'>
              <Toast.Title className='min-w-0 text-sm font-normal' />
              <Toast.Close aria-label='Dismiss notification' className={PANEL_ICON_BUTTON_CLASS}>
                <X aria-hidden='true' className='size-4' />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
