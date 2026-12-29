/** Measure intrinsic sections, so the panel can grow while only its body scrolls. */
export function syncMissionDrawerSize(popup: HTMLElement) {
  const viewport = popup.parentElement;
  if (!viewport) return () => {};
  let frame = 0;
  const resize = () => {
    frame = 0;
    const content = popup.querySelector<HTMLElement>('.mission-drawer-content');
    const body = content?.querySelector<HTMLElement>('.mission-drawer-body');
    if (!content || !body) return;
    const header = content.querySelector<HTMLElement>(':scope > header');
    const footer = content.querySelector<HTMLElement>(':scope > footer');
    const height = Math.ceil((header?.getBoundingClientRect().height ?? 0) + body.getBoundingClientRect().height + (footer?.getBoundingClientRect().height ?? 0) + 2);
    const nextHeight = `${Math.min(height, viewport.clientHeight)}px`;
    if (popup.style.getPropertyValue('--mission-drawer-height') !== nextHeight) {
      popup.style.setProperty('--mission-drawer-height', nextHeight);
    }
    revealMeasuredSpeedWarning(popup);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(resize);
  };
  const stopObserving = observeMissionDrawerSections(popup, viewport, schedule);
  return () => {
    cancelAnimationFrame(frame);
    stopObserving();
  };
}
/** Rebind only when a measured section is mounted, removed, or replaced. */
export function observeMissionDrawerSections(popup: HTMLElement, viewport: HTMLElement, schedule: () => void) {
  const observer = new ResizeObserver(schedule);
  observer.observe(viewport);
  let observed = new Set<Element>();
  const syncSections = () => {
    const next = new Set(popup.querySelectorAll(
      '.mission-drawer-body, .mission-drawer-content > header, .mission-drawer-content > footer, [data-mission-handle], [data-speed-warning]',
    ));
    let changed = next.size !== observed.size;
    for (const section of observed) {
      if (!next.has(section)) observer.unobserve(section);
    }
    for (const section of next) {
      if (!observed.has(section)) {
        observer.observe(section);
        changed = true;
      }
    }
    if (changed) schedule();
    observed = next;
  };
  const mutations = new MutationObserver(syncSections);
  mutations.observe(popup, { childList: true, subtree: true });
  syncSections();
  return () => {
    observer.disconnect();
    mutations.disconnect();
  };
}

export function revealMeasuredSpeedWarning(popup: HTMLElement) {
  popup.querySelector('[data-speed-warning]:not([data-speed-warning-ready])')
    ?.setAttribute('data-speed-warning-ready', '');
}
