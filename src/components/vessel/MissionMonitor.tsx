import { useFleetInteractions } from '@/lib/vessel/use-interactions';
import { TextSwap } from '@/components/TextSwap';
import { NumberPopIn } from '@/components/NumberPopIn';
import { MissionSpeedSummary } from './MissionSpeedSummary';
import { MissionSpeedEditor } from './MissionSpeedEditor';
import { MissionPanelHeader } from './MissionPanelHeader';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { PANEL_ACTION_INSET_CLASS, PanelPrimaryAction } from '@/components/PanelAction';
import { Button } from '@base-ui/react/button';
import { Progress } from '@base-ui/react/progress';
import { motion, useReducedMotion } from 'motion/react';
import { distanceNm, formatRemainingDistanceNm, missionProgressPercent } from '@/lib/vessel/mission';
import {
  getMissionPhaseLabel,
  getVesselActivity,
  isMissionInProgress,
} from '@/lib/vessel/vessel';
import type { Vessel } from '@/lib/vessel/vessel';
import { MISSION_SECONDARY_ACTION_CLASS, MissionOperations } from './MissionOperations';

export function MissionMonitor({ vessel }: { vessel: Vessel }) {
  const interactions = useFleetInteractions();
  const reducedMotion = useReducedMotion();
  const snapshot = useSyncExternalStore(
    vessel.simulation.subscribe,
    vessel.simulation.getSnapshot,
  );
  const [pendingStraight, setPendingStraight] = useState<number | null>(null);
  const [pendingTurn, setPendingTurn] = useState<number | null>(null);
  const [speedFailure, setSpeedFailure] = useState('');
  const [editingSpeeds, setEditingSpeeds] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const editButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!confirmation) return;
    const timer = window.setTimeout(() => setConfirmation(''), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmation]);
  const title = useRef<HTMLHeadingElement | null>(null);
  const attachScrollArea = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const align = () =>
      element.style.setProperty(
        '--drawer-scrollbar-inset',
        `${(element.offsetWidth - element.clientWidth) / 2}px`,
      );
    align();
    const observer = new ResizeObserver(align);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const mission = snapshot.mission;
  const total = useMemo(
    () =>
      mission?.coordinates.reduce(
        (sum, point, index, coordinates) =>
          sum + (index ? distanceNm(coordinates[index - 1], point) : 0),
        0,
      ) ?? 0,
    [mission],
  );
  const status = getVesselActivity(snapshot);
  if (!mission || snapshot.phase === 'aborted') return null;
  const active = isMissionInProgress(snapshot);
  const showSpeedEditor = editingSpeeds && active;
  const validSpeed = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 1 && value <= vessel.simulation.maxSpeed;
  const speedError = !validSpeed(pendingStraight) || !validSpeed(pendingTurn)
    ? `Enter whole-knot speeds between 1 and ${Math.floor(vessel.simulation.maxSpeed)} kn.`
    : pendingTurn !== null && pendingTurn > pendingStraight! ? 'Turn speed can’t be higher than Cruise.' : '';
  const unchanged = pendingStraight === mission.speed && pendingTurn === mission.turnSpeed;
  const closeSpeedEditor = (applied: boolean) => {
    setEditingSpeeds(false);
    if (applied) setConfirmation('Mission speeds updated.');
    requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));
  };
  const percent = missionProgressPercent(snapshot.distance, total, snapshot.arrived);
  return (
    <>
      {showSpeedEditor ? (
        <MissionPanelHeader
          vessel={vessel}
          title='Edit mission speeds'
          showMaxSpeed
          titleRef={title}
          closeLabel='Close mission control'
          back={{ label: 'Back to mission control', onClick: () => closeSpeedEditor(false) }}
        />
      ) : (
        <MissionPanelHeader
          vessel={vessel}
          title='Mission control'
          hideTitle={active}
          titleRef={title}
          closeLabel='Close mission control'
          status={(
            <div className='flex flex-col items-start gap-0.5' role='status'>
              <span className={snapshot.playing ? 'text-[#a8d1c7]' : 'text-neutral-300'}>
                <TextSwap text={status.label} />
              </span>
              {snapshot.playing && getMissionPhaseLabel(snapshot) && (
                <span className='text-muted-foreground'>{getMissionPhaseLabel(snapshot)}</span>
              )}
            </div>
          )}
        />
      )}
      <div
        ref={attachScrollArea}
        style={{ scrollbarGutter: 'stable both-edges' }}
        className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-[calc(var(--spacing-panel-content)-var(--drawer-scrollbar-inset,0px))] scrollbar-thin scrollbar-gutter-both'
      >
        <div className='mission-drawer-body flow-root'>
          {showSpeedEditor ? (
            <MissionSpeedEditor
              vessel={vessel}
              straight={pendingStraight}
              turn={pendingTurn}
              setStraight={setPendingStraight}
              setTurn={setPendingTurn}
              error={speedError || speedFailure}
              onCancel={() => closeSpeedEditor(false)}
            />
          ) : (
            <>
              {active && snapshot.nextWaypoint ? (
                <section aria-label='Next destination' className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 tabular-nums'>
                  <h3 className='text-[15px] font-medium text-neutral-200'>Next: {mission.type === 'waypoint'
                    ? `Waypoint ${snapshot.targetIndex + 1}`
                    : snapshot.phase === 'transit' ? 'Grid start' : `Pass ${Math.floor(snapshot.targetIndex / 2) + 1}`}</h3>
                  <dl className='ml-auto flex flex-wrap items-baseline justify-end gap-x-3 gap-y-1 whitespace-nowrap text-xs'>
                    {snapshot.playing && (
                      <div>
                        <dt className='sr-only'>Estimated time</dt>
                        <dd className='font-medium text-neutral-100'>
                          {snapshot.speed > 0
                            ? `~${Math.max(1, Math.ceil(snapshot.remaining / snapshot.speed * 60))} min`
                            : 'Calculating…'}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className='sr-only'>Distance remaining</dt>
                      <dd className='text-muted-foreground'>
                        {formatRemainingDistanceNm(snapshot.remaining)}
                      </dd>
                    </div>
                  </dl>
                </section>
              ) : (
              <section aria-label='Mission progress' className='text-xs tabular-nums'>
                <Progress.Root value={percent}>
                  <div className='mb-3 flex items-baseline justify-between gap-3'>
                    <Progress.Label className='font-medium text-neutral-200'>
                      Route progress
                    </Progress.Label>
                    <Progress.Value className='text-[21px] font-medium'>{() => <NumberPopIn value={`${Math.round(percent)}%`} />}</Progress.Value>
                  </div>
                  <Progress.Track className='h-1 overflow-hidden rounded-full bg-neutral-800'>
                    <Progress.Indicator style={{ width: '100%' }} className='h-full origin-left rounded-full bg-[#8eafa9]' render={
                      <motion.div initial={false} animate={{ transform: `scaleX(${percent / 100})` }} transition={{ duration: reducedMotion ? 0 : 0.25, ease: 'linear' }} />
                    } />
                  </Progress.Track>
                </Progress.Root>
                <p className='mt-2 text-[11px] text-muted-foreground'>{snapshot.distance.toFixed(2)} of {total.toFixed(2)} nm travelled</p>
              </section>
              )}
              {!active && (
                <section aria-label='Mission speeds' className='mt-panel-action-gap text-xs tabular-nums'>
                  <h3 className='text-xs font-medium text-neutral-200'>Mission speeds</h3>
                  <dl className='mt-2 grid grid-cols-2 gap-3'>
                    <div><dt className='text-[11px] text-neutral-400'>Straight-line</dt><dd className='mt-1 text-lg leading-tight font-medium'>{mission.speed}<span className='ml-1 text-[11px] font-normal text-neutral-400'>kn</span></dd></div>
                    <div><dt className='text-[11px] text-neutral-400'>Turns</dt><dd className='mt-1 text-lg leading-tight font-medium'>{mission.turnSpeed}<span className='ml-1 text-[11px] font-normal text-neutral-400'>kn</span></dd></div>
                  </dl>
                </section>
              )}
              <p role='status' className='sr-only'>{confirmation}</p>
            </>
          )}
        </div>
      </div>
      <footer className='shrink-0 px-panel-content pt-panel-action-gap pb-panel-content'>
        {showSpeedEditor ? (
          <>
            <MissionSpeedSummary
              nextWaypoint
              distance={snapshot.nextWaypoint ? `${snapshot.remaining.toFixed(2)} nm` : '—'}
              estimate={!snapshot.nextWaypoint ? '—' : snapshot.playing && snapshot.speed > 0
                ? `~${Math.max(1, Math.ceil(snapshot.remaining / snapshot.speed * 60))} min`
                : snapshot.playing ? 'Calculating…' : 'Paused'}
            />
            <PanelPrimaryAction type='button' disabled={!!speedError || unchanged} className={`panel-action-padding ${PANEL_ACTION_INSET_CLASS}`} onClick={() => {
              if (speedError || unchanged) return;
              if (validSpeed(pendingStraight) && validSpeed(pendingTurn) && vessel.simulation.setMissionSpeeds(pendingStraight, pendingTurn)) closeSpeedEditor(true);
              else setSpeedFailure('Unable to update speeds. The mission may have ended.');
            }}>Update speeds</PanelPrimaryAction>
          </>
        ) : active ? (
          <MissionOperations
            vessel={vessel}
            snapshot={snapshot}
            speedAction={
              <Button
                ref={editButton}
                className={`${MISSION_SECONDARY_ACTION_CLASS} text-neutral-300 hover:text-neutral-100`}
                onClick={() => {
                  setConfirmation('');
                  setSpeedFailure('');
                  setPendingStraight(mission.speed);
                  setPendingTurn(mission.turnSpeed);
                  setEditingSpeeds(true);
                }}
              >
                Edit speeds
              </Button>
            }
          />
        ) : (
          <PanelPrimaryAction
            onClick={() => { if (vessel.simulation.clearFinishedMission()) interactions.dispatch({ type: 'plan-new-mission', vesselId: vessel.id }); }}
            className={`py-3 ${PANEL_ACTION_INSET_CLASS}`}
          >
            Plan a new mission
          </PanelPrimaryAction>
        )}
      </footer>
    </>
  );
}
