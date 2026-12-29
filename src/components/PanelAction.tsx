import type { ComponentProps } from 'react';
import { Button } from '@base-ui/react/button';
import { cn } from '@/lib/utils';

export const PANEL_ACTION_BASE_CLASS = 'flex w-full cursor-pointer items-center justify-center rounded-md px-3 text-cta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
export const PANEL_ACTION_PRIMARY_CLASS = 'bg-neutral-100 text-neutral-950 hover:bg-white';
export const PANEL_ACTION_SECONDARY_CLASS = 'bg-neutral-800 text-neutral-200 hover:bg-secondary-button-hover';
export const PANEL_ACTION_INSET_CLASS = 'rounded-[calc(var(--radius-vessel-popover)-var(--spacing-panel-content))]';

export function PanelPrimaryAction({ className, ...props }: Omit<ComponentProps<typeof Button>, 'className'> & {
  className?: string;
}) {
  return (
    <Button
      type='button'
      {...props}
      className={cn(
        PANEL_ACTION_BASE_CLASS,
        PANEL_ACTION_PRIMARY_CLASS,
        'mission-cta font-semibold disabled:cursor-default disabled:opacity-40',
        className,
      )}
    />
  );
}
