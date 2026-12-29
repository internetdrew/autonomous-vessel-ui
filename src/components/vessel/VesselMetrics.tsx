import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function VesselMetrics({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className='mt-4'>
      <dl className='grid grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums'>
        {children}
      </dl>
    </section>
  );
}

export function VesselMetric({ label, children, className, title }: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <div className='min-w-0'>
      <dt className='text-neutral-400'>{label}</dt>
      <dd className={cn('mt-0.5 text-[13px] leading-tight font-medium tracking-tight text-neutral-100', className)} title={title}>
        {children}
      </dd>
    </div>
  );
}
