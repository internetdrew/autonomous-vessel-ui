import { NavigationTooltip, NavigationTooltipProvider } from '@/components/NavigationTooltip';
import { WaypointCoordinateTooltip } from './WaypointCoordinateTooltip';
import {
  CONFIRM_BACKDROP_CLASS,
  CONFIRM_POPUP_CLASS,
  CONFIRM_CANCEL_CLASS,
  CONFIRM_DESTRUCTIVE_CLASS,
} from '@/components/ConfirmationStyles';
import { MissionSpeedSummary } from './MissionSpeedSummary';
import { MissionSpeedFields } from './MissionSpeedFields';
import { NumberPopIn } from '@/components/NumberPopIn';
import { MissionPanelHeader } from './MissionPanelHeader';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { PanelPrimaryAction } from '@/components/PanelAction';
import { Button } from '@base-ui/react/button';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import {
  ChevronRight,
  Grid2X2,
  Route,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { MapMouseEvent } from 'maplibre-gl';
import {
  MapGeoJSON,
  MapMarker,
  MarkerContent,
  useMap,
} from '@/components/ui/map';
import {
  addMissionWaypoint,
  buildGridPlan,
  canReviewMission,
  missionCoordinates,
  missionDistance,
  missionSpeedError,
} from '@/lib/vessel/mission';
import type { MissionDraft } from '@/lib/vessel/mission';
import type { Coordinate } from '@/lib/vessel/navigation';
import {
  fitMissionRoute,
  missionMapPadding,
  missionMapOffset,
} from '@/lib/mission-camera';
import type { Vessel } from '@/lib/vessel/vessel';
import { MissionNumberField } from './MissionNumberField';
import { GridMissionRoute } from './GridMissionRoute';
import { MissionPlacementCursor } from './MissionPlacementCursor';
import { WaypointMissionRoute } from './WaypointMissionRoute';

export type MissionPlanningStep = 'type' | 'route' | 'speeds';
const ROUTE_PLANNING_ZOOM = 11;

const secondaryButton =
  'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border py-3 px-3 text-cta hover:bg-list-row-hover focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40';
const missionTypes = [
  {
    value: 'waypoint',
    label: 'Waypoint route',
    Icon: Route,
  },
  {
    value: 'grid',
    label: 'Grid coverage',
    Icon: Grid2X2,
  },
] as const;

function coordinateText(point: Coordinate) {
  return `${Math.abs(point[1]).toFixed(4)}° ${point[1] >= 0 ? 'N' : 'S'}, ${Math.abs(point[0]).toFixed(4)}° ${point[0] >= 0 ? 'E' : 'W'}`;
}

export function MissionPlanner({
  vessel,
  draft,
  onDraftChange,
  isOpen,
  onDeploy,
  onCancel,
  step,
  onStepChange: setStep,
  registerCloseGuard,
  mobile = false,
}: {
  mobile?: boolean;
  vessel: Vessel;
  draft: MissionDraft;
  onDraftChange: (draft: MissionDraft) => void;
  isOpen: boolean;
  onDeploy: (draft: MissionDraft) => boolean;
  onCancel: () => void;
  step: MissionPlanningStep;
  onStepChange: (step: MissionPlanningStep) => void;
  registerCloseGuard: (guard: () => boolean) => () => void;
}) {
  const { map } = useMap();
  const reduceMotion = useReducedMotion();
  const [animateBackEntrance, setAnimateBackEntrance] = useState(false);
  const [newWaypoint, setNewWaypoint] = useState<Coordinate | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const lastWaypointRow = useRef<HTMLLIElement>(null);
  const revealAddedWaypoint = useRef(false);
  const attachScrollArea = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    scrollArea.current = element;
    const alignPadding = () => {
      const gutter = (element.offsetWidth - element.clientWidth) / 2;
      element.style.setProperty('--drawer-scrollbar-inset', `${gutter}px`);
    };
    alignPadding();
    const observer = new ResizeObserver(alignPadding);
    observer.observe(element);
    return () => {
      observer.disconnect();
      scrollArea.current = null;
    };
  }, []);
  const speedErrorId = useId();
  const [draggingWaypoint, setDraggingWaypoint] = useState<{ index: number; coordinate: Coordinate } | null>(null);
  const [editing, setEditing] = useState(
    step === 'route' && (draft.type === 'waypoint' || !draft.grid.center),
  );
  const [discardOpen, setDiscardOpen] = useState(false);
  const [clearedWaypoints, setClearedWaypoints] = useState<MissionDraft['waypoints'] | null>(null);
  const undoWaypoint = useRef<HTMLButtonElement>(null);
  const [waypointRevision, setWaypointRevision] = useState(0);
  const discardConfirmed = useRef(false);
  const closeButton = useRef<HTMLButtonElement | null>(null);
  const keepPlanningButton = useRef<HTMLButtonElement | null>(null);
  const [deploymentError, setDeploymentError] = useState<string | null>(null);
  const placingWaypoints = step === 'route' && draft.type === 'waypoint';
  const waypointCount = draft.waypoints.length;
  useEffect(() => {
    if (!placingWaypoints || !revealAddedWaypoint.current) return;
    // Let the drawer apply its measured height before checking the scroll area.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        revealAddedWaypoint.current = false;
        const area = scrollArea.current;
        const row = lastWaypointRow.current;
        if (!area?.clientHeight || !row) return;
        const bottom = row.offsetTop + row.offsetHeight;
        if (bottom > area.scrollTop + area.clientHeight) {
          area.scrollTo({ top: bottom - area.clientHeight, behavior: reduceMotion ? 'instant' : 'smooth' });
        }
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [placingWaypoints, reduceMotion, waypointRevision]);
  const undoLabel = clearedWaypoints ? 'Restore cleared route' : 'Undo last waypoint';
  const placingGrid = step === 'route' && draft.type === 'grid' && editing;
  const placingOnMap = placingWaypoints || placingGrid;
  const gridPlan = useMemo(() => buildGridPlan(draft.grid), [draft.grid]);
  const coordinates = useMemo(() => missionCoordinates(draft), [draft]);
  // The route previews the drag while the marker and saved draft keep their own positions.
  const previewCoordinates = useMemo(() => placingWaypoints && draggingWaypoint
    ? coordinates.map((point, index) => index === draggingWaypoint.index + 1 ? draggingWaypoint.coordinate : point)
    : coordinates, [coordinates, draggingWaypoint, placingWaypoints]);
  const distance = useMemo(() => missionDistance(draft), [draft]);
  const speedError = missionSpeedError(draft, vessel.simulation.maxSpeed);
  const hasRoute = coordinates.length > 1;
  const hasPlannedPoints =
    draft.waypoints.length > 0 || draft.grid.center !== null;
  const hasMissionDetails = step !== 'type' || hasPlannedPoints;
  useEffect(() => {
    if (!isOpen) return;
    return registerCloseGuard(() => {
      if (!hasMissionDetails) return true;
      setDiscardOpen(true);
      return false;
    });
  }, [isOpen, registerCloseGuard, hasMissionDetails]);
  const placementView = useRef<{
    center: Coordinate;
    zoom: number;
    bearing: number;
    pitch: number;
  } | null>(null);
  const minutes =
    draft.speed && draft.speed > 0
      ? Math.ceil((distance / draft.speed) * 60)
      : null;
  const duration =
    minutes === null
      ? '—'
      : minutes < 1
        ? '<1 min'
        : minutes < 60
          ? `${minutes} min`
          : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  const update = (changes: Partial<MissionDraft>) =>
    onDraftChange({ ...draft, ...changes, saved: false });
  const updateGrid = (changes: Partial<MissionDraft['grid']>) =>
    update({ grid: { ...draft.grid, ...changes } });

  const addPoint = useEffectEvent((event: MapMouseEvent) => {
    if (!(event.originalEvent.target instanceof HTMLCanvasElement)) return;
    const point: Coordinate = [event.lngLat.lng, event.lngLat.lat];
    const position = vessel.simulation.getFrame().position;
    if (draft.type === 'waypoint') {
      const next = addMissionWaypoint(draft, position, point);
      if (next !== draft) {
        revealAddedWaypoint.current = true;
        setClearedWaypoints(null);
        setNewWaypoint(reduceMotion ? null : next.waypoints[next.waypoints.length - 1]);
        setWaypointRevision(current => current + 1);
        onDraftChange(next);
      }
    } else {
      const grid = {
        ...draft.grid,
        center: [...point],
        origin: draft.grid.origin ?? [...position],
      } satisfies MissionDraft['grid'];
      updateGrid(grid);
      setEditing(false);
      const plan = buildGridPlan(grid);
      if (map && plan.boundary.length) {
        const framingPoints = [position, ...plan.boundary];
        const longitudes = framingPoints.map(
          ([longitude]) =>
            point[0] + ((longitude - point[0] + 540) % 360) - 180,
        );
        const latitudes = framingPoints.map(([, latitude]) => latitude);
        map.fitBounds(
          [
            [Math.min(...longitudes), Math.min(...latitudes)],
            [Math.max(...longitudes), Math.max(...latitudes)],
          ],
          {
            padding: missionMapPadding(map),
            maxZoom: 18,
            duration: 350,
            animate: !window.matchMedia('(prefers-reduced-motion: reduce)')
              .matches,
          },
        );
      }
    }
  });

  useEffect(() => {
    if (!map || !isOpen || !placingOnMap) return;
    const canvas = map.getCanvas();
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = 'crosshair';
    const listener = (event: MapMouseEvent) => addPoint(event);
    map.on('click', listener);
    return () => {
      map.off('click', listener);
      canvas.style.cursor = previousCursor;
    };
  }, [map, isOpen, placingOnMap]);

  const boundary = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'Polygon' as const, coordinates: [gridPlan.boundary] },
    }),
    [gridPlan.boundary],
  );
  const frameVessel = (zoom: number) => {
    if (!map) return;
    map.easeTo({
      center: vessel.simulation.getFrame().position,
      zoom,
      offset: missionMapOffset(map),
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 300,
    });
  };

  const frameRoute = () => {
    if (!map) return;
    const points = [vessel.simulation.getFrame().position, ...coordinates];
    if (draft.type === 'grid') points.push(...gridPlan.boundary);
    fitMissionRoute(map, points);
  };

  const editRoute = () => {
    setStep('route');
    setEditing(draft.type === 'waypoint' || !draft.grid.center);
    if (map && placementView.current) {
      map.easeTo({
        ...placementView.current,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 300,
      });
    } else if (map && hasRoute) {
      frameRoute();
    } else {
      frameVessel(
        Math.min(map?.getZoom() ?? ROUTE_PLANNING_ZOOM, ROUTE_PLANNING_ZOOM),
      );
    }
  };
  const discardDraft = () => {
    discardConfirmed.current = true;
    setDiscardOpen(false);
  };
  const routeReady =
    hasRoute && (draft.type !== 'grid' || (!gridPlan.error && !editing));
  const emptyWaypointList = placingWaypoints && waypointCount === 0;
  const estimateReveal = {
    initial: reduceMotion ? false as const : { opacity: 0, y: 3, filter: 'blur(2px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: reduceMotion ? 0 : 0.15, ease: 'easeOut' as const },
  };

  const waypointActionClass = 'grid size-panel-icon cursor-pointer place-items-center rounded-md text-neutral-400 hover:bg-list-row-hover hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-ring aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent';

  return (
    <>
      {isOpen &&
        placingGrid &&
        map &&
        createPortal(
          <div className='pointer-events-none absolute top-4 right-120 left-4 z-50 flex justify-center'>
            <div className='max-w-full rounded-xl border border-white/15 bg-neutral-900 p-panel-content text-neutral-100 shadow-md'>
              <p role='status' className='text-sm font-medium'>
                Click the map to place the center of your grid.
              </p>
            </div>
          </div>,
          map.getContainer(),
        )}
      {isOpen && placingOnMap && (
        <MissionPlacementCursor
          label={placingGrid ? 'Place grid center' : draggingWaypoint ? 'Move waypoint' : 'Place waypoint'}
          waypoint={placingWaypoints ? draggingWaypoint?.coordinate : undefined}
        />
      )}
      {isOpen && draft.type === 'grid' && gridPlan.boundary.length > 0 && (
        <MapGeoJSON
          id={`mission-area-${vessel.id}`}
          data={boundary}
          fillPaint={{ 'fill-color': '#14b8a6', 'fill-opacity': 0.04 }}
          linePaint={{
            'line-color': '#5ea8a3',
            'line-width': 1,
            'line-opacity': 0.5,
            'line-dasharray': [4, 4],
          }}
        />
      )}
      {isOpen && draft.type === 'grid' && hasRoute && (
        <GridMissionRoute
          id={`mission-grid-${vessel.id}`}
          origin={draft.grid.origin}
          route={gridPlan.route}
        />
      )}
      {draft.type === 'waypoint' && (
        <WaypointMissionRoute
          id={`mission-draft-${vessel.id}`}
          coordinates={previewCoordinates}
          revision={waypointRevision}
          visible={isOpen}
        />
      )}
      {isOpen &&
        draft.type === 'waypoint' &&
        draft.waypoints.map((point, index) => (
          <MapMarker
            key={`${index}-${point.join(',')}`}
            longitude={point[0]}
            latitude={point[1]}
            draggable={step === 'route'}
            onDragStart={({ lng, lat }) => setDraggingWaypoint({ index, coordinate: [lng, lat] })}
            onDrag={({ lng, lat }) => setDraggingWaypoint({ index, coordinate: [lng, lat] })}
            onDragEnd={({ lng, lat }) => {
              setDraggingWaypoint(null);
              update({
                waypoints: draft.waypoints.map((current, i) =>
                  i === index ? [lng, lat] : current,
                ),
              });
            }}
          >
            <MarkerContent>
              <WaypointCoordinateTooltip
                coordinate={point}
                disabled={draggingWaypoint !== null}
              >
                <motion.span
                  tabIndex={0}
                  aria-label={`Mission waypoint ${index + 1}`}
                  initial={
                    !reduceMotion && point === newWaypoint
                      ? { scale: 0.9 }
                      : false
                  }
                  animate={{ scale: 1 }}
                  transition={{
                    type: 'spring',
                    visualDuration: 0.2,
                    bounce: 0,
                  }}
                  className='flex size-6 items-center justify-center rounded-full border-2 border-white bg-teal-600 text-[10px] font-medium text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-100'
                >
                  {index + 1}
                </motion.span>
              </WaypointCoordinateTooltip>
            </MarkerContent>
          </MapMarker>
        ))}
      {isOpen &&
        step === 'route' &&
        editing &&
        draft.type === 'grid' &&
        draft.grid.center && (
          <MapMarker
            longitude={draft.grid.center[0]}
            latitude={draft.grid.center[1]}
          >
            <MarkerContent>
              <span
                aria-label='Grid center'
                className='block size-3 rounded-sm border-2 border-white bg-teal-600'
              />
            </MarkerContent>
          </MapMarker>
        )}

      <MissionPanelHeader
        vessel={vessel}
        title={step === 'speeds' ? 'Set mission speeds' : placingWaypoints ? 'Plan a waypoint route' : 'Plan a mission'}
        showMaxSpeed={step === 'speeds'}
        closeRef={closeButton}
        closeLabel='Close mission planner'
        back={step === 'type' ? undefined : {
          animateEntrance: animateBackEntrance,
          label: step === 'speeds' ? 'Back to route' : 'Back to mission type',
          onClick: () => {
            closeButton.current?.focus({ preventScroll: true });
            if (step === 'speeds') editRoute();
            else {
              setEditing(false);
              setStep('type');
            }
          },
        }}
      >
        {placingWaypoints && (
          <div className='mt-2 flex items-center justify-between gap-2'>
            <p role='status' className='text-xs leading-relaxed text-neutral-400 tabular-nums'>
              <NumberPopIn value={String(waypointCount)} /> {waypointCount === 1 ? 'waypoint' : 'waypoints'}
              {waypointCount === 0 && clearedWaypoints && <span className='sr-only'>. Route cleared. Undo to restore.</span>}
            </p>
            <NavigationTooltipProvider delay={350}>
              <div className='flex shrink-0 gap-1'>
                <NavigationTooltip label={undoLabel} side='bottom'>
                  <Button
                    ref={undoWaypoint}
                    data-base-ui-swipe-ignore
                    aria-label={undoLabel}
                    aria-disabled={!waypointCount && !clearedWaypoints}
                    className={waypointActionClass}
                    onClick={() => {
                      if (!waypointCount && !clearedWaypoints) return;
                      update({ waypoints: clearedWaypoints ?? draft.waypoints.slice(0, -1) });
                      setClearedWaypoints(null);
                    }}
                  >
                    <Undo2 aria-hidden='true' className='size-3.5' />
                  </Button>
                </NavigationTooltip>
                <NavigationTooltip label='Clear all waypoints' side='bottom'>
                  <Button
                    aria-label='Clear all waypoints'
                    data-base-ui-swipe-ignore
                    aria-disabled={!waypointCount}
                    className={waypointActionClass}
                    onClick={() => {
                      if (!waypointCount) return;
                      undoWaypoint.current?.focus({ preventScroll: true });
                      setClearedWaypoints(draft.waypoints);
                      update({ waypoints: [] });
                    }}
                  >
                    <Trash2 aria-hidden='true' className='size-3.5' />
                  </Button>
                </NavigationTooltip>
              </div>
            </NavigationTooltipProvider>
          </div>
        )}

      </MissionPanelHeader>

      <div
        ref={attachScrollArea}
        className='relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-[calc(var(--spacing-panel-content)-var(--drawer-scrollbar-inset,0px))] scrollbar-thin scrollbar-gutter-both'
      >
        <div
          key={step}
          data-planner-step={step}
          className={`mission-drawer-body flow-root ${placingWaypoints ? '' : step === 'type' || (mobile && step === 'speeds') ? 'pb-2' : 'pb-4.5'}`}
        >
          {!placingWaypoints && step !== 'speeds' && (
            <section
              className={
                step === 'type'
                  ? ''
                  : 'border-t pt-4'
              }
            >
              {step === 'type' ? (
                <div aria-label='Mission type' className='grid auto-rows-fr gap-1.5'>
                  {missionTypes.map(({ value, label, Icon }) => (
                    <Button
                      key={value}
                      onClick={event => {
                        // Keep focus in the persistent header before this button unmounts.
                        setAnimateBackEntrance(value === 'waypoint' && event.detail > 0);
                        closeButton.current?.focus({ preventScroll: true });
                        update({ type: value });
                        placementView.current = null;
                        setStep('route');
                        setEditing(value === 'waypoint' || !draft.grid.center);
                        requestAnimationFrame(() =>
                          frameVessel(
                            Math.min(
                              map?.getZoom() ?? ROUTE_PLANNING_ZOOM,
                              ROUTE_PLANNING_ZOOM,
                            ),
                          ),
                        );
                      }}
                      className='group/mission-type -mx-1 flex min-w-0 cursor-pointer items-center gap-3 rounded-[7px] py-2 pr-3 pl-1 text-left outline-none hover:bg-list-row-hover focus-visible:ring-2 focus-visible:ring-ring'
                    >
                      <span className='grid size-8 shrink-0 place-items-center rounded-lg border border-white/5 bg-white/5 text-neutral-200'>
                        <Icon className='size-4' />
                      </span>
                      <span className='text-cta font-medium'>{label}</span>
                      <ChevronRight
                        aria-hidden='true'
                        className='ml-auto size-4 shrink-0 text-neutral-500 group-hover/mission-type:text-neutral-200'
                      />
                    </Button>
                  ))}
                </div>
              ) : (
                <div className='flex items-start justify-between gap-3'>
                  <div className='flex w-full items-center justify-between gap-3'>
                    <h3 className='text-sm font-medium'>
                      {draft.type === 'grid'
                        ? 'Grid mission'
                        : 'Waypoint mission'}
                    </h3>
                    {(draft.type === 'waypoint'
                      ? draft.waypoints.length > 0
                      : gridPlan.passCount > 0) && (
                      <span
                        className='text-xs text-muted-foreground'
                      >
                        {draft.type === 'grid'
                          ? `${gridPlan.passCount} passes`
                          : `${draft.waypoints.length} waypoint${draft.waypoints.length === 1 ? '' : 's'}`}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {step === 'route' && (
            <section
              className={placingWaypoints ? '' : 'mt-5'}
              aria-label='Build mission route'
            >
              {!placingWaypoints && (
                <p className='mb-3 text-xs leading-relaxed text-muted-foreground'>
                  Place the grid on the map, then adjust its dimensions and
                  spacing.
                </p>
              )}
              {draft.type === 'waypoint' ? (
                <>
                  {draft.waypoints.length > 0 && (
                    <ol className='space-y-0.5'>
                      {draft.waypoints.map((point, index) => (
                        <li
                          key={`${index}-${point.join(',')}`}
                          ref={index === waypointCount - 1 ? lastWaypointRow : undefined}
                          data-waypoint-entering={point === newWaypoint ? '' : undefined}
                          onAnimationEnd={event => {
                            if (event.target === event.currentTarget && event.animationName === 'waypoint-row-enter') {
                              setNewWaypoint(current => current === point ? null : current);
                            }
                          }}
                          className='-mx-1 flex min-h-9 select-none items-center gap-2 rounded-[7px] px-1 py-1 text-[11px] tabular-nums hover:bg-list-row-hover focus-within:bg-white/5'
                        >
                          <span className='w-7 shrink-0 text-left text-neutral-400'>
                            {index + 1}
                          </span>
                          <span
                            className='min-w-0 flex-1 truncate'
                            title={coordinateText(point)}
                          >
                            {coordinateText(point)}
                          </span>
                          <button
                            type='button'
                            aria-label={`Remove waypoint ${index + 1}`}
                            className='size-panel-icon flex shrink-0 cursor-pointer items-center justify-center rounded-md text-neutral-400 hover:text-neutral-100 focus-visible:text-neutral-100 focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-[color] motion-safe:duration-[120ms] motion-safe:ease-[ease]'
                            onClick={() =>
                              update({
                                waypoints: draft.waypoints.filter(
                                  (_, i) => i !== index,
                                ),
                              })
                            }
                          >
                            <X className='size-3.5' />
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              ) : (
                <>
                  {draft.grid.center && !editing && (
                    <div className='rounded-xl bg-muted p-4'>
                      <h3 className='text-base font-medium'>
                        Define grid area
                      </h3>
                      <p className='mt-1 mb-4 text-xs leading-relaxed text-muted-foreground'>
                        Adjust the dimensions and passes using the map preview.
                      </p>
                      <div className='grid grid-cols-2 gap-3'>
                        <MissionNumberField
                          label='Width'
                          unit='m'
                          value={draft.grid.width}
                          min={10}
                          max={20000}
                          step={10}
                          onValueChange={width => updateGrid({ width })}
                        />
                        <MissionNumberField
                          label='Height'
                          unit='m'
                          value={draft.grid.height}
                          min={10}
                          max={20000}
                          step={10}
                          onValueChange={height => updateGrid({ height })}
                        />
                        <MissionNumberField
                          label='Grid rotation'
                          unit='°'
                          value={draft.grid.heading}
                          min={0}
                          max={359}
                          step={5}
                          onValueChange={heading => updateGrid({ heading })}
                        />
                        <MissionNumberField
                          label='Pass spacing'
                          unit='m'
                          value={draft.grid.spacing}
                          min={1}
                          step={1}
                          onValueChange={spacing => updateGrid({ spacing })}
                        />
                      </div>
                      <p className='mt-3 text-[10px] leading-relaxed text-muted-foreground'>
                        0° runs passes north–south. Rotation turns the whole
                        grid clockwise.
                      </p>
                      <Button
                        className={`${secondaryButton} mt-3 bg-background`}
                        onClick={() => setEditing(true)}
                      >
                        Reposition grid
                      </Button>
                      {gridPlan.error && (
                        <p role='alert' className='mt-2 text-xs text-red-300'>
                          {gridPlan.error}
                        </p>
                      )}
                    </div>
                  )}
                  {draft.grid.center && editing && (
                    <Button
                      className={secondaryButton}
                      onClick={() => setEditing(false)}
                    >
                      Keep current position
                    </Button>
                  )}
                </>
              )}
            </section>
          )}

          {step !== 'type' && hasRoute && (
            <>
              {draft.type === 'grid' && step === 'speeds' && (
                <dl
                  aria-label='Grid configuration'
                  className='mt-4 hidden grid-cols-2 gap-3 border-t pt-4 text-xs tabular-nums sm:grid'
                >
                  <div>
                    <dt className='text-muted-foreground'>Width</dt>
                    <dd className='mt-1'>
                      {draft.grid.width?.toLocaleString('en-US') ?? '—'} m
                    </dd>
                  </div>
                  <div>
                    <dt className='text-muted-foreground'>Height</dt>
                    <dd className='mt-1'>
                      {draft.grid.height?.toLocaleString('en-US') ?? '—'} m
                    </dd>
                  </div>
                  <div>
                    <dt className='text-muted-foreground'>Rotation</dt>
                    <dd className='mt-1'>{draft.grid.heading ?? '—'}°</dd>
                  </div>
                  <div>
                    <dt className='text-muted-foreground'>Pass spacing</dt>
                    <dd className='mt-1'>
                      {draft.grid.spacing?.toLocaleString('en-US') ?? '—'} m
                    </dd>
                  </div>
                </dl>
              )}
              {step === 'speeds' && (
                <section className='mt-1' aria-label='Mission speeds'>
                  <MissionSpeedFields
                    straight={draft.speed}
                    turn={draft.turnSpeed}
                    max={vessel.simulation.maxSpeed}
                    onStraightChange={speed => update({ speed })}
                    onTurnChange={turnSpeed => update({ turnSpeed })}
                    errorId={speedError ? speedErrorId : undefined}
                  />
                  {speedError && (
                    <p
                      id={speedErrorId} data-speed-warning
                      role='alert'
                      className='mt-2 text-xs text-red-300'
                    >
                      {speedError}
                    </p>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {step !== 'type' && (
        <footer data-mission-planner-footer className={`shrink-0 px-panel-content pb-panel-content ${emptyWaypointList ? 'pt-2' : placingWaypoints ? 'pt-panel-action-gap' : 'pt-panel-content'}`}>
          {step === 'speeds' ? (
            <MissionSpeedSummary
              distance={hasRoute ? <><NumberPopIn value={distance.toFixed(2)} /> nm</> : '—'}
              estimate={<motion.span className='inline-block' aria-live='polite' aria-atomic='true' {...estimateReveal}>{hasRoute ? duration : '—'}</motion.span>}
            />
          ) : !placingWaypoints && (
            <dl aria-label='Route summary' className='mb-panel-action-gap text-xs tabular-nums'>
              <div>
                <dt className='text-muted-foreground'>Distance</dt>
                <dd className='mt-1 text-sm font-medium'>
                  {hasRoute ? <><NumberPopIn value={distance.toFixed(2)} /> nm</> : '—'}
                </dd>
              </div>
            </dl>
          )}
          {deploymentError && (
            <p role='alert' className='mb-2 text-xs text-destructive'>
              {deploymentError}
            </p>
          )}
          <PanelPrimaryAction
            type='button'
            disabled={
              step === 'route'
                ? !routeReady
                : !canReviewMission(draft, vessel.simulation.maxSpeed)
            }
            className='panel-action-padding'
            onClick={() => {
              setEditing(false);
              if (step === 'route') {
                setStep('speeds');
                if (map) {
                  const center = map.getCenter();
                  placementView.current = {
                    center: [center.lng, center.lat],
                    zoom: map.getZoom(),
                    bearing: map.getBearing(),
                    pitch: map.getPitch(),
                  };
                  requestAnimationFrame(frameRoute);
                }
              } else {
                if (!onDeploy(draft))
                  setDeploymentError(
                    'Unable to deploy. Check the route and speeds, and make sure this vessel has no mission in progress.',
                  );
              }
            }}
          >
            {step === 'route' ? 'Set mission speeds' : 'Deploy'}
          </PanelPrimaryAction>
        </footer>
      )}
      <AlertDialog.Root
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        onOpenChangeComplete={open => {
          if (!open && discardConfirmed.current) {
            discardConfirmed.current = false;
            setEditing(false);
            onCancel();
          }
        }}
      >
        <AlertDialog.Portal container={map?.getContainer()}>
          <AlertDialog.Backdrop className={CONFIRM_BACKDROP_CLASS} />
          <AlertDialog.Viewport className='fixed inset-0 z-90 flex items-center justify-center p-4'>
            <AlertDialog.Popup
              initialFocus={keepPlanningButton}
              finalFocus={() =>
                discardConfirmed.current
                  ? false
                  : (closeButton.current ?? false)
              }
              className={CONFIRM_POPUP_CLASS}
            >
              <AlertDialog.Title className='text-base font-medium'>
                Discard mission plan?
              </AlertDialog.Title>
              <AlertDialog.Description className='mt-2 text-sm leading-relaxed text-neutral-400'>
                The mission type, route, and speed settings for{' '}
                <span className='whitespace-nowrap font-medium text-neutral-100'>
                  {vessel.id}
                </span>{' '}
                will be removed.
              </AlertDialog.Description>
              <div className='mt-panel-action-gap flex justify-end gap-2'>
                <AlertDialog.Close
                  ref={keepPlanningButton}
                  render={<Button />}
                  className={CONFIRM_CANCEL_CLASS}
                >
                  Keep planning
                </AlertDialog.Close>
                <Button
                  onClick={discardDraft}
                  className={CONFIRM_DESTRUCTIVE_CLASS}
                >
                  Discard plan
                </Button>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Viewport>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}
