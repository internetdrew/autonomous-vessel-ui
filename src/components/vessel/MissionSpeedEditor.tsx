import { useId, useCallback } from 'react';
import { MissionSpeedFields } from './MissionSpeedFields';
import type { Vessel } from '@/lib/vessel/vessel';

export function MissionSpeedEditor({ vessel, straight, turn, setStraight, setTurn, error, onCancel }: {
  vessel: Vessel;
  straight: number | null;
  turn: number | null;
  setStraight: (value: number | null) => void;
  setTurn: (value: number | null) => void;
  error: string;
  onCancel: () => void;
}) {
  const errorId = useId();
  const focusFirst = useCallback((element: HTMLDivElement | null) => {
    element?.querySelector<HTMLInputElement>('input[type=range]')?.focus({ preventScroll: true });
  }, []);
  return <div id='mission-speed-editor' onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); } }}>
    <div ref={focusFirst}>
      <MissionSpeedFields straight={straight} turn={turn} max={vessel.simulation.maxSpeed} onStraightChange={setStraight} onTurnChange={setTurn} errorId={error ? errorId : undefined} />
    </div>
    {error && <p id={errorId} data-speed-warning role='alert' className='mt-2 text-[10px] text-amber-400'>{error}</p>}

  </div>;
}
