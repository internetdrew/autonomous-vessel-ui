import { useId, type CSSProperties } from 'react';
import { NumberPopIn } from '@/components/NumberPopIn';

export function MissionSpeedControl({ label, value, max, onValueChange, errorId, displayLabel }: {
  label: string;
  displayLabel: string;
  value: number | null;
  max: number;
  onValueChange: (value: number | null) => void;
  errorId?: string;
}) {
  const id = useId();
  const min = 1;
  const limit = Math.floor(max);
  const position = Math.max(min, Math.min(limit, Math.round(value ?? min)));
  const fill = limit > min ? (position - min) / (limit - min) * 100 : 0;

  return (
    <div className='mission-speed-row grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-2' data-base-ui-swipe-ignore>
      <label htmlFor={id} className='text-xs font-medium text-neutral-300'>{displayLabel}</label>
      <input
        id={id}
        type='range'
        min={min}
        max={limit}
        step={1}
        value={position}
        aria-valuetext={`${position} knots`}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        onChange={event => onValueChange(event.currentTarget.valueAsNumber)}
        style={{ '--speed-fill': `${fill}%` } as CSSProperties}
        className='mission-speed-range m-0 block h-11 w-full min-w-0 cursor-pointer touch-pan-y appearance-none rounded-md bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
      />
      <div className='flex items-baseline gap-1'>
        <div className='relative grid text-[22px] leading-tight font-medium text-neutral-100 tabular-nums'>
          <input
            type='number'
            inputMode='numeric'
            aria-label={`Exact ${label.toLowerCase()} in knots`}
            aria-invalid={errorId ? true : undefined}
            aria-describedby={errorId}
            min={min}
            max={limit}
            step={1}
            value={value ?? ''}
            onChange={event => {
              const next = event.currentTarget.valueAsNumber;
              onValueChange(Number.isFinite(next) ? Math.max(min, Math.min(limit, Math.round(next))) : null);
            }}
            className='mission-speed-value peer [appearance:textfield] min-h-9 w-[2.5ch] rounded-none border-b border-transparent bg-transparent px-0.5 text-right text-transparent [font:inherit] focus:text-neutral-100 focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11'
          />
          {value !== null && (
            <span aria-hidden='true' className='mission-speed-digits pointer-events-none absolute inset-0 grid items-center justify-items-end px-0.5 pb-px peer-focus:invisible'>
              <NumberPopIn value={String(value)} />
            </span>
          )}
        </div>
        <span aria-hidden='true' className='text-[10px] text-neutral-400'>kn</span>
      </div>
    </div>
  );
}
