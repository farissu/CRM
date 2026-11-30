// Shared class strings for settings and auth forms, so every field and button reads the same.

export const CARD = 'bg-white rounded-xl border border-line p-6';
export const CARD_TITLE = 'text-base font-medium text-ink';
export const CARD_DESCRIPTION = 'text-sm text-ink-3 mt-1';

export const SECTION_TITLE = 'text-xl font-medium text-ink';
export const SECTION_DESCRIPTION = 'text-sm text-ink-3 mt-1';

export const LABEL = 'block text-sm font-medium text-ink-2 mb-1.5';
export const INPUT =
  'w-full h-9 px-3 rounded-lg border border-line bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors duration-150 ease-out disabled:bg-surface-raised disabled:text-ink-3';
export const INPUT_ERROR =
  'w-full h-9 px-3 rounded-lg border border-red-400 bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 transition-colors duration-150 ease-out';
export const TEXTAREA =
  'w-full px-3 py-2 rounded-lg border border-line bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors duration-150 ease-out resize-none';
export const SELECT = INPUT;

export const BUTTON_PRIMARY =
  'inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-accent-strong bg-grad-button text-white text-sm font-medium hover:bg-[#3a5773] transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed';
export const BUTTON_SECONDARY =
  'inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-white border border-line text-ink text-sm font-medium hover:bg-surface-raised transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed';
export const BUTTON_DANGER =
  'inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-white border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50 transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed';
export const BUTTON_DANGER_SOLID =
  'inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed';
export const ICON_BUTTON =
  'w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-3 hover:bg-surface-raised hover:text-ink transition-colors duration-150 ease-out';
export const ICON_BUTTON_DANGER =
  'w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-3 hover:bg-red-50 hover:text-red-600 transition-colors duration-150 ease-out';

export const NOTICE_SUCCESS = 'flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700';
export const NOTICE_ERROR = 'flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700';

export const ICON = 'w-4 h-4';
export const ICON_STROKE = 1.5;

export const MODAL_BACKDROP = 'fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4';
export const MODAL_PANEL = 'bg-white rounded-2xl border border-line shadow-float w-full';
