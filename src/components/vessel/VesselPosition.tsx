import type { VesselFrame } from '@/lib/vessel/simulation';
import { VesselMetric, VesselMetrics } from './VesselMetrics';

export function VesselPosition({ snapshot }: { snapshot: VesselFrame }) {
  const [longitude, latitude] = snapshot.position;

  return (
    <VesselMetrics label='Vessel position'>
      <VesselMetric label='Latitude' className='text-neutral-300'>
        {Math.abs(latitude).toFixed(4)}° {latitude >= 0 ? 'N' : 'S'}
      </VesselMetric>
      <VesselMetric label='Longitude' className='text-neutral-300'>
        {Math.abs(longitude).toFixed(4)}° {longitude >= 0 ? 'E' : 'W'}
      </VesselMetric>
    </VesselMetrics>
  );
}
