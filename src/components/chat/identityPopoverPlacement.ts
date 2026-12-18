// Where the chat identity popover opens: under its button, kept inside the chat column when it fits.

export const POPOVER_WIDTH = 336;

export interface PopoverCoords {
  top: number;
  left: number;
}

export function computeCoords(el: HTMLElement | null): PopoverCoords {
  if (!el) return { top: 48, left: 8 };
  const r = el.getBoundingClientRect();
  const width = Math.min(POPOVER_WIDTH, Math.max(240, window.innerWidth - 24));
  const column = el.closest('[data-chat-surface]')?.getBoundingClientRect();
  const fitsColumn = column && column.width >= width + 16;
  const preferred = fitsColumn ? Math.max(column.left + 8, Math.min(r.right - width, column.right - width - 8)) : r.right - width;
  const left = Math.max(12, Math.min(preferred, window.innerWidth - width - 12));
  const top = Math.min(Math.round(r.bottom + 6), Math.max(12, window.innerHeight - 420));
  return { top, left: Math.round(left) };
}
