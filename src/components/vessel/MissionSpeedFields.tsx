import { MissionSpeedControl } from './MissionSpeedControl';

export function MissionSpeedFields({ straight, turn, max, onStraightChange, onTurnChange, errorId }: {
  straight: number | null;
  turn: number | null;
  max: number;
  onStraightChange: (value: number | null) => void;
  onTurnChange: (value: number | null) => void;
  errorId?: string;
}) {
  return (
    <div className='grid gap-1'>
      <MissionSpeedControl label='Straight-line speed' displayLabel='Cruise' value={straight} max={max} onValueChange={onStraightChange} errorId={errorId} />
      <MissionSpeedControl label='Turn speed' displayLabel='Turn' value={turn} max={max} onValueChange={onTurnChange} errorId={errorId} />
    </div>
  );
}
