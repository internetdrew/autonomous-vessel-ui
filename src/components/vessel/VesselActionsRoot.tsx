import type { ReactNode } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Popover } from '@base-ui/react/popover';

type Props = { mobile: boolean; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode };

export function VesselActionsRoot({ mobile, ...props }: Props) {
  return mobile
    ? <Drawer.Root {...props} modal={false} disablePointerDismissal swipeDirection='down' />
    : <Popover.Root {...props} />;
}
