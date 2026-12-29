import stormrunner from '@/assets/boat.svg?raw';
import selkie from '@/assets/patrol-boat.svg?raw';
import type { VesselSeries } from '@/lib/vessel/vessel';

export function vesselHullMarkup(silhouette: VesselSeries['silhouette']) {
  return (silhouette === 'selkie' ? selkie : stormrunner)
    .replace(/<svg[^>]*>|<\/svg>|<title>[\s\S]*?<\/title>/g, '');
}
