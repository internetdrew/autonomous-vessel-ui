import { TextSwap } from '@/components/TextSwap';
import { useFleetInteraction, useFleetInteractions } from '@/lib/vessel/use-interactions';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Select } from '@base-ui/react/select';
import { Collapsible } from '@base-ui/react/collapsible';
import { Check, ChevronDown } from 'lucide-react';
import { useMap } from '@/components/ui/map';
import { VESSEL_CALLSIGN_CLASS, VesselDrawerHeader, VesselPanelClose } from './VesselPanelHeader';
import { getMissionMobile, subscribeMissionMobile } from '@/lib/mission-mobile-drawer';
import { DEFAULT_MAP_ZOOM } from '@/lib/vessel/navigation';
import { getVesselActivity } from '@/lib/vessel/vessel';
import type { Vessel } from '@/lib/vessel/vessel';
import type { VesselActivity } from '@/lib/vessel/activity';

export type ActivityPayload = { vesselId: string; returnFocus: RefObject<HTMLElement | null> };
type Entry = VesselActivity & { vesselId: string };
const activityIconSlot = 'flex w-panel-icon shrink-0 items-center justify-center';

function Filter({ value, onChange, label, items }: { value: string; onChange: (value: string, pointer: boolean) => void; label: string; items: { value: string; label: string }[] }) {
  const { map } = useMap();
  return <Select.Root value={value} onValueChange={(next, { event }) => { if (next && next !== value) onChange(next, event instanceof MouseEvent && event.detail > 0); }} items={items}>
    <Select.Trigger aria-label={label} className='flex min-w-0 items-center justify-between gap-2 rounded-md border border-white/10 bg-neutral-800 py-2.5 pl-3 text-xs text-neutral-200 pointer-coarse:min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'>
      <Select.Value /><Select.Icon className={`${activityIconSlot} -mr-px`}><ChevronDown className='size-3.5 shrink-0' /></Select.Icon>
    </Select.Trigger>
    <Select.Portal container={map?.getContainer()}><Select.Positioner sideOffset={6} className='z-70'><Select.Popup className='min-w-(--anchor-width) overflow-hidden rounded-md border border-white/10 bg-neutral-800 p-1 text-xs text-neutral-100 shadow-lg'>
      <Select.List>{items.map(item => <Select.Item key={item.value} value={item.value} className='relative flex min-h-9 cursor-default items-center rounded pl-2 pr-8 outline-none data-highlighted:bg-list-row-hover'><Select.ItemText>{item.label}</Select.ItemText><Select.ItemIndicator className='absolute right-2'><Check className='size-3.5' /></Select.ItemIndicator></Select.Item>)}</Select.List>
    </Select.Popup></Select.Positioner></Select.Portal>
  </Select.Root>;
}

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const eventDateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23' });
function ActivityEntry({ event, showVessel }: { event: Entry; showVessel: boolean }) {
  const tone = event.title === 'Mission aborted' ? 'text-[#eab3af]' : 'text-neutral-100';
  const [open, setOpen] = useState(false);
  const disclosureColor = open ? 'text-neutral-100' : 'text-neutral-400';
  const lat = event.position[1], lon = event.position[0];
  return <Collapsible.Root open={open} onOpenChange={setOpen} className={`activity-event overflow-hidden rounded-[7px] ${open ? 'bg-white/5' : ''}`}>
    <Collapsible.Trigger className='flex w-full cursor-pointer items-center gap-2 px-1 py-3 text-left hover:bg-list-row-hover aria-expanded:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring' title={`${event.vesselId} · ${event.title}`}>
      {showVessel && <span className='shrink-0 rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-neutral-300'>{event.vesselId}</span>}
      <span className={`min-w-0 flex-1 truncate text-xs font-medium ${tone}`}>{event.title}</span>
      <time dateTime={new Date(event.timestamp).toISOString()} className={`activity-event-time shrink-0 font-mono text-[10px] ${disclosureColor}`}>{time.format(event.timestamp)}</time>
      <span className={activityIconSlot}>
        <ChevronDown aria-hidden='true' className={`activity-event-chevron size-3.5 ${disclosureColor} ${open ? 'rotate-180' : ''}`} />
      </span>
    </Collapsible.Trigger>
    <Collapsible.Panel className='activity-event-panel'>
      <div className='px-1 pt-1 pb-4 text-xs text-neutral-200'>
        {event.speeds ? (
          <table className='mb-5 w-full max-w-64 tabular-nums'>
            <thead className='text-[11px] text-neutral-400'>
              <tr>
                <th scope='col' className='pb-2 text-left font-normal'>Setting</th>
                <th scope='col' className='pb-2 pl-4 text-right font-normal'>Previous</th>
                <th scope='col' className='pb-2 pl-4 text-right font-normal'>Applied</th>
              </tr>
            </thead>
            <tbody>
              {(['Straight-line speed', 'Turn speed'] as const).map((label, index) => (
                <tr key={label}>
                  <th scope='row' className='py-1 text-left font-normal'>{label}</th>
                  <td className='py-1 pl-4 text-right whitespace-nowrap text-neutral-400'>{event.speeds?.before[index]} kn</td>
                  <td className='py-1 pl-4 text-right font-semibold whitespace-nowrap'>{event.speeds?.after[index]} kn</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : event.detail && <p className='mb-3 leading-relaxed'>{event.detail}</p>}
        <dl className='grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-4 gap-y-1.5 leading-normal [&>dt]:text-neutral-400 [&>dd]:wrap-anywhere'>
          {showVessel && <><dt>Vessel</dt><dd>{event.vesselId}</dd></>}
          <dt>Position</dt><dd className='tabular-nums'>{Math.abs(lat).toFixed(4)}° {lat >= 0 ? 'N' : 'S'}, {Math.abs(lon).toFixed(4)}° {lon >= 0 ? 'E' : 'W'}</dd>
          <dt>Mission</dt><dd>Mission {event.missionId}</dd>
          <dt>Source</dt><dd>{event.kind === 'command' ? 'Operator action' : 'Simulation'}</dd>
          <dt className='mt-2'>Logged at</dt>
          <dd className='mt-2 tabular-nums'><time dateTime={new Date(event.timestamp).toISOString()}>{eventDateTime.format(event.timestamp)}</time></dd>
          <dt>Event ID</dt><dd className='tabular-nums'>{event.id}</dd>
        </dl>
      </div>
    </Collapsible.Panel>
  </Collapsible.Root>;
}

function ActivityVesselStatus({ vessel }: { vessel: Vessel }) {
  const { simulation } = vessel;
  const status = useSyncExternalStore(
    simulation.subscribe,
    () => getVesselActivity(simulation.getSnapshot()).label,
  );
  return (
    <p role='status' className={status === 'Active' ? 'text-[#a8d1c7]' : 'text-neutral-400'}>
      <TextSwap text={status} />
    </p>
  );
}

function ActivityBody({ vessels, initialVesselId, open, popup }: { vessels: readonly Vessel[]; initialVesselId: string; open: boolean; popup: RefObject<HTMLDivElement | null> }) {
  const interactions = useFleetInteractions();
  const { map } = useMap();
  const filter = useFleetInteraction(state => state.activityPanel?.filter ?? initialVesselId);
  const [kind, setKind] = useState('all');
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scrollArea = list.current;
    const drawer = scrollArea?.closest<HTMLElement>('.activity-drawer-popup');
    if (!scrollArea || !drawer) return;
    const alignIcons = () => drawer.style.setProperty('--activity-scrollbar-width', `${scrollArea.offsetWidth - scrollArea.clientWidth}px`);
    alignIcons();
    const observer = new ResizeObserver(alignIcons);
    observer.observe(scrollArea);
    return () => {
      observer.disconnect();
      drawer.style.removeProperty('--activity-scrollbar-width');
    };
  }, []);
  const previousHeight = useRef<number | null>(null);
  const resizeAnimation = useRef<Animation | null>(null);
  function captureHeight(pointer: boolean) {
    const drawer = popup.current;
    previousHeight.current = pointer && drawer && !getMissionMobile()
      && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? drawer.getBoundingClientRect().height
      : null;
  }
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0;
    resizeAnimation.current?.cancel();
    resizeAnimation.current = null;
    const from = previousHeight.current;
    previousHeight.current = null;
    const drawer = popup.current;
    if (!drawer || from === null) return;
    const to = drawer.getBoundingClientRect().height;
    if (from !== to) {
      resizeAnimation.current = drawer.animate(
        { height: [`${from}px`, `${to}px`] },
        { duration: 150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  }, [filter, kind, popup]);
  useEffect(() => () => resizeAnimation.current?.cancel(), []);
  const subscribe = useCallback((listener: () => void) => {
    const cleanups = vessels.map(v => v.simulation.activity.subscribe(listener));
    return () => cleanups.forEach(cleanup => cleanup());
  }, [vessels]);
  // Stable string snapshot changes only when the event stores append.
  const revision = useCallback(() => vessels.map(v => v.simulation.activity.getSnapshot()[0]?.id ?? 0).join(','), [vessels]);
  useSyncExternalStore(subscribe, revision);
  const live = vessels.flatMap(v => v.simulation.activity.getSnapshot().map(event => ({ ...event, vesselId: v.id }))).sort((a,b) => b.timestamp - a.timestamp || b.id - a.id);
  useEffect(() => {
    if (!open || !map) return;
    const vessel = vessels.find(v => v.id === filter);
    if (!vessel) return;
    const frame = requestAnimationFrame(() => {
      const container = map.getContainer();
      const left = container.querySelector('.activity-drawer-popup')?.getBoundingClientRect().width ?? 384;
      const right = container.querySelector('.mission-drawer-popup')?.getBoundingClientRect().width ?? 0;
      const offset = container.clientWidth < 640 ? 0 : (left - right) / 2;
      map.easeTo({ center: vessel.simulation.getFrame().position, zoom: Math.max(map.getZoom(), DEFAULT_MAP_ZOOM), offset: [offset,0], duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300 });
    });
    return () => cancelAnimationFrame(frame);
  }, [filter, map, open, vessels]);
  const visible = live.filter(e => (filter === 'all' || e.vesselId === filter) && (kind === 'all' || e.kind === kind));
  const showVessel = new Set(visible.map(event => event.vesselId)).size > 1;
  const filteredVessel = vessels.find(vessel => vessel.id === filter);
  return <>
    <VesselDrawerHeader
      identity={<TextSwap text={filteredVessel?.id ?? 'All vessels'} className={filteredVessel ? VESSEL_CALLSIGN_CLASS : 'font-medium text-muted-foreground'} />}
      leading={filteredVessel && <ActivityVesselStatus vessel={filteredVessel} />}
      title='Activity log'
      close={<VesselPanelClose as={Drawer.Close} label='Close activity log' className='mr-(--activity-scrollbar-width)' />}
      className='pb-4'
    />
    <div className='grid shrink-0 grid-cols-2 gap-2 pr-[calc(var(--spacing-panel-content)+var(--activity-scrollbar-width,0px))] pb-3 pl-panel-content'>
      <Filter value={filter} onChange={(value, pointer) => {
        captureHeight(pointer);
        interactions.dispatch({ type: 'filter-activity', filter: value });
      }} label='Filter activity by vessel' items={[{ value:'all', label:'All vessels' }, ...vessels.map(v => ({ value:v.id, label:v.id }))]} />
      <Filter value={kind} onChange={(value, pointer) => {
        captureHeight(pointer);
        setKind(value);
      }} label='Filter event type' items={[{ value:'all',label:'All events' },{ value:'command',label:'Commands' },{ value:'milestone',label:'Milestones' }]} />
    </div>
    <p className='shrink-0 px-panel-content pb-3 text-[10px] text-neutral-400'>Newest first (local time)</p>
    <div ref={list} className='mx-1 mb-2 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-1'>
      {visible.length ? visible.map(event => <ActivityEntry key={`${event.vesselId}:${event.id}`} event={event} showVessel={showVessel} />) : <p className='px-1 py-8 text-xs leading-relaxed text-muted-foreground'>No activity {filter === 'all' ? 'yet' : `for ${filter} yet`}. Deployed missions and accepted changes will appear here.</p>}
    </div>
  </>;
}

export function ActivityDrawer({ handle, vessels, onOpen }: { handle: Drawer.Handle<ActivityPayload>; vessels: readonly Vessel[]; onOpen: () => void }) {
  const interactions = useFleetInteractions();
  const { map } = useMap();
  const open = useFleetInteraction(state => state.activityPanel !== null);
  const popup = useRef<HTMLDivElement>(null);
  const mobile = useSyncExternalStore(subscribeMissionMobile, getMissionMobile, () => false);
  const [session, setSession] = useState(0);
  const resolveFinalFocus = (returnFocus: ActivityPayload['returnFocus'] | undefined) => {
    const state = interactions.getSnapshot();
    return state.missionPanel?.planning || (mobile && state.popoverVesselId)
      ? false
      : returnFocus?.current ?? false;
  };
  return <Drawer.Root handle={handle} open={open} onOpenChange={(next, details) => { if (next) { const vesselId = details.trigger?.getAttribute('data-vessel-id'); if (!vesselId) { details.cancel(); return; } if (!interactions.dispatch({ type: 'open-activity', vesselId })) { details.cancel(); return; } setSession(n=>n+1); onOpen(); } else interactions.dispatch({ type: 'close-activity' }); }} swipeDirection={mobile ? 'down' : 'left'} modal={false} disablePointerDismissal>
    {({ payload }) => <Drawer.Portal container={map?.getContainer()}><Drawer.Viewport className='activity-drawer-viewport pointer-events-none fixed inset-0 z-60 flex items-start p-4 max-sm:items-end max-sm:justify-center'>
      <Drawer.Popup ref={popup} data-mobile={mobile || undefined} finalFocus={() => resolveFinalFocus(payload?.returnFocus)} className='activity-drawer-popup dark pointer-events-auto relative flex max-h-full w-96 max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-vessel-popover border border-neutral-800 bg-neutral-900 text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.22)] outline-none max-sm:h-[min(70dvh,30rem)] max-sm:w-full max-sm:max-w-lg'>
        {mobile && <div aria-hidden='true' className='mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-neutral-600' />}
        <Drawer.Content className='flex min-h-0 flex-1 flex-col'>
          {payload && <ActivityBody key={`${session}:${payload.vesselId}`} vessels={vessels} initialVesselId={payload.vesselId} open={open} popup={popup} />}
        </Drawer.Content>
      </Drawer.Popup>
    </Drawer.Viewport></Drawer.Portal>}
  </Drawer.Root>;
}
