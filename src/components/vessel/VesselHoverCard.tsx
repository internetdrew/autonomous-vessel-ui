import { formatRemainingDistanceNm } from '@/lib/vessel/mission';
import type { ReactNode } from 'react';
import { VESSEL_CALLSIGN_CLASS, VesselPanelHeader } from './VesselPanelHeader';
import { VesselMetric, VesselMetrics } from './VesselMetrics';
import { VesselPosition } from './VesselPosition';
import { estimateDemoRangeNm, getFuelAppearance } from '@/lib/vessel/fuel';
import type { VesselFrame } from '@/lib/vessel/simulation';
import { isMissionInProgress, type Vessel } from '@/lib/vessel/vessel';

type Props = {
  vessel: Vessel;
  snapshot: VesselFrame;
};

export function VesselCardHeader({ vessel, snapshot, headerAction }: Props & { headerAction: ReactNode }) {
  const active = isMissionInProgress(snapshot);
  return (
    <VesselPanelHeader
      identity={<p className={`leading-5 ${VESSEL_CALLSIGN_CLASS}`}>{vessel.id}</p>}
      trailing={headerAction}
      leading={(
        <p role='status' className={`leading-4 font-medium ${active ? (snapshot.playing ? 'text-teal-300' : 'text-amber-400') : 'text-neutral-400'}`}>
          {active
            ? snapshot.playing
              ? snapshot.phase === 'transit' ? 'In transit' : 'Mission active'
              : 'Mission paused'
            : 'Idle'}
        </p>
      )}
    />
  );
}

export function VesselHoverCard({ vessel, snapshot }: Props) {
  const active = isMissionInProgress(snapshot);
  const minutes =
    snapshot.playing && snapshot.speed > 0 && snapshot.nextWaypoint
      ? Math.max(1, Math.ceil((snapshot.remaining / snapshot.speed) * 60))
      : null;
  const tanks = vessel.fuelTanks.map(tank => {
    if (tank.capacityLiters <= 0)
      return {
        name: tank.name,
        percent: null,
        color: 'text-neutral-400',
        warning: false,
        condition: null,
        capacityLiters: 0,
        remainingLiters: 0,
      };
    const remainingLiters = Math.max(0, Math.min(tank.capacityLiters, tank.remainingLiters));
    const percent = (remainingLiters / tank.capacityLiters) * 100;
    const appearance = getFuelAppearance(percent);
    return {
      name: tank.name,
      percent: Math.round(percent),
      color: appearance.text,
      warning: appearance.label !== 'Normal',
      condition: appearance.label,
      capacityLiters: tank.capacityLiters,
      remainingLiters,
    };
  });

  const capacity = tanks.reduce((sum, tank) => sum + tank.capacityLiters, 0);
  const remaining = tanks.reduce((sum, tank) => sum + tank.remainingLiters, 0);
  const fuelFraction = capacity > 0 ? remaining / capacity : null;
  const estimatedRange = fuelFraction === null
    ? null
    : estimateDemoRangeNm(vessel.series.publishedRange.nauticalMiles, fuelFraction);

  return (
    <>
      <VesselMetrics label='Vessel overview'>
        <VesselMetric
          label={<>Est. range<span className='sr-only'>, demo estimate</span></>}
          className='tracking-normal'
          title='Demo estimate based on published range and remaining fuel. No reserve included.'
        >
          {estimatedRange === null ? '— nm' : `≈ ${Math.round(estimatedRange)} nm`}
        </VesselMetric>
        {active && (
          <VesselMetric label='Next waypoint' className='flex flex-wrap items-baseline gap-x-3 gap-y-1 font-normal tracking-normal'>
            {snapshot.nextWaypoint ? (
              <>
                {minutes !== null && <span className='whitespace-nowrap font-medium'>~{minutes} min</span>}
                <span className='whitespace-nowrap text-neutral-400'>{formatRemainingDistanceNm(snapshot.remaining)}</span>
              </>
            ) : '—'}
          </VesselMetric>
        )}
      </VesselMetrics>
      <VesselMetrics label='Motion'>
        <VesselMetric label='Speed'>{snapshot.speed.toFixed(1)} kn</VesselMetric>
        <VesselMetric label='Heading'>{String(Math.round(snapshot.heading) % 360).padStart(3, '0')}°</VesselMetric>
      </VesselMetrics>
      <VesselMetrics label='Fuel'>
        {tanks.map(tank => (
          <VesselMetric
            key={tank.name}
            label={`${tank.name} tank`}
            className={`flex flex-wrap items-baseline gap-x-2 ${tank.warning ? tank.color : ''}`}
          >
            {tank.warning && <span className={tank.condition === 'Low' ? 'sr-only' : 'text-xs font-normal'}>{tank.condition}</span>}{' '}
            <span>{tank.percent === null ? '—' : `${tank.percent}%`}</span>
          </VesselMetric>
        ))}
      </VesselMetrics>
      <VesselPosition snapshot={snapshot} />
    </>
  );
}
