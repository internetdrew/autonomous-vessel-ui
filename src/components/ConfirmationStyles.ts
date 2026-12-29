/** Shared visual treatment for mission confirmation dialogs. */
export const CONFIRM_BACKDROP_CLASS =
  'mission-discard-backdrop fixed inset-0 z-80 bg-black/40';
export const CONFIRM_POPUP_CLASS =
  'mission-discard-dialog w-full max-w-md rounded-vessel-popover border border-neutral-800 bg-neutral-900 p-panel-content text-neutral-100 shadow-[0_12px_32px_rgba(0,0,0,0.3)] outline-none';
const confirmationButton = 'mission-cta panel-action-padding cursor-pointer rounded-md px-3 text-cta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white pointer-coarse:min-h-11';
export const CONFIRM_CANCEL_CLASS =
  `${confirmationButton} bg-neutral-800 font-medium text-neutral-200 hover:bg-secondary-button-hover`;
export const CONFIRM_DESTRUCTIVE_CLASS =
  `${confirmationButton} bg-[#a4443e] font-semibold text-[#fff1ec] hover:bg-[#b34a43]`;
