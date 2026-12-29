import { useCallback, useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { observeMissionDrawerSections, revealMeasuredSpeedWarning } from '@/lib/mission-drawer-size';

/** Mobile presentation only; mission state and planner content live in MissionDrawer. */
export function MissionMobileDrawer({ children, compact, expandedOnly, onToggle, finalFocus, compactHeight, expandedHeight, choosingType, onCompactHeightChange, onExpandedHeightChange }: {
  children: ReactNode;
  compactHeight: number;
  expandedHeight: number;
  onExpandedHeightChange: (height: number) => void;
  choosingType: boolean;
  onCompactHeightChange: (height: number) => void;
  compact: boolean;
  expandedOnly: boolean;
  onToggle: () => void;
  finalFocus: () => HTMLElement | false;
}) {
  const [measuredWarning, setMeasuredWarning] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (measuredWarning?.isConnected) {
      revealMeasuredSpeedWarning(measuredWarning);
      setMeasuredWarning(null);
    }
  }, [measuredWarning, expandedHeight, compactHeight]);
  const measureContent = useCallback((popup: HTMLDivElement | null) => {
    const viewport = popup?.parentElement;
    if (!popup || !viewport) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const content = popup.querySelector('.mission-drawer-content');
      const header = content?.querySelector(':scope > header');
      const body = content?.querySelector('.mission-drawer-body');
      const footer = content?.querySelector(':scope > footer');
      const handle = popup.querySelector('[data-mission-handle]');
      if (!header || !handle) return;
      const height = (element: Element | null | undefined) => element?.getBoundingClientRect().height ?? 0;
      const handleSpace = height(handle) + 2;
      const chrome = handleSpace + height(header);
      const footerHeight = height(footer);
      const handleSpaceValue = `${handleSpace}px`;
      if (popup.style.getPropertyValue('--mission-handle-space') !== handleSpaceValue) {
        popup.style.setProperty('--mission-handle-space', handleSpaceValue);
      }
      const style = getComputedStyle(viewport);
      const available = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const full = Math.min(Math.ceil(chrome + height(body) + footerHeight), available);
      onExpandedHeightChange(full);
      const compactBody = choosingType ? height(body) : 0;
      const compactFooter = footer?.hasAttribute('data-mission-planner-footer') ? footerHeight : 0;
      onCompactHeightChange(Math.min(Math.ceil(chrome + compactBody + compactFooter), full));
      if (popup.querySelector('[data-speed-warning]:not([data-speed-warning-ready])')) {
        setMeasuredWarning(popup);
      } else {
        setMeasuredWarning(null);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const stopObserving = observeMissionDrawerSections(popup, viewport, schedule);
    return () => {
      cancelAnimationFrame(frame);
      stopObserving();
    };
  }, [choosingType, onCompactHeightChange, onExpandedHeightChange]);
  return (
    <Drawer.Viewport className='mission-mobile-viewport pointer-events-none fixed inset-0 z-60 flex items-end'>
      <Drawer.Popup
        ref={measureContent}
        style={{ '--mission-frame-height': `${expandedHeight}px`, '--mission-compact-height': `${compactHeight}px` } as CSSProperties}
        data-expanded-height={expandedHeight}
        data-compact-height={compactHeight}
        data-choosing-type={choosingType || undefined}
        finalFocus={finalFocus}
        data-compact={compact || undefined}
        data-expanded-only={expandedOnly || undefined}
        className='dark mission-drawer-popup mission-mobile-popup pointer-events-auto relative flex w-full flex-col overflow-hidden rounded-vessel-popover border border-neutral-800 bg-neutral-900 text-foreground shadow-[0_-8px_32px_rgba(0,0,0,0.24)] outline-none'
      >
        {expandedOnly ? (
          <div data-mission-handle aria-hidden='true' className='flex shrink-0 justify-center py-3'>
            <span className='h-1 w-10 rounded-full bg-neutral-600' />
          </div>
        ) : <button
          data-mission-handle
          type='button'
          aria-label={compact ? 'Expand mission details' : 'Collapse mission details'}
          aria-expanded={!compact}
          onClick={onToggle}
          className='flex py-3 w-full shrink-0 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white'
        >
          <span aria-hidden='true' className='h-1 w-10 rounded-full bg-neutral-600' />
        </button>}
        <Drawer.Content className='mission-drawer-content relative flex min-h-0 flex-1 flex-col overflow-hidden'>
          {children}
        </Drawer.Content>
      </Drawer.Popup>
    </Drawer.Viewport>
  );
}
