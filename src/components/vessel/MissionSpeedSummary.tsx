import type { ReactNode } from 'react';

export function MissionSpeedSummary({
  distance,
  estimate,
  nextWaypoint = false,
}: {
  distance: ReactNode;
  estimate: ReactNode;
  nextWaypoint?: boolean;
}) {
  return (
    <dl
      aria-label='Route summary'
      className='mb-panel-action-gap flex items-center justify-between gap-2 text-xs tabular-nums select-none'
    >
      <div className='text-center'>
        <dt className='text-muted-foreground'>
          Distance
          {nextWaypoint && <span className='sr-only'> to waypoint</span>}
        </dt>
        <dd className='mt-1 text-sm font-semibold'>{distance}</dd>
      </div>
      <div className='text-center'>
        <dt className='text-muted-foreground'>
          Est. time
          {nextWaypoint && <span className='sr-only'> to waypoint</span>}
        </dt>
        <dd className='mt-1 text-sm font-semibold'>{estimate}</dd>
      </div>
    </dl>
  );
}
