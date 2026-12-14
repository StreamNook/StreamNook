// One small panel that opens under a button in the chat header: where it goes, and how it
// closes (a press outside, Escape).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTooltipStore } from '../stores/TooltipStore';
import { useOutsidePress } from './useOutsidePress';

export function useHeaderPanel(width: number) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 48, left: 8, maxHeight: 400 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const move = useCallback(() => {
    const at = triggerRef.current?.getBoundingClientRect();
    if (!at) return;
    const left = Math.max(8, Math.min(at.right - width, window.innerWidth - width - 8));
    const top = Math.round(at.bottom + 6);
    const maxHeight = Math.max(120, window.innerHeight - top - 8);
    setPlace({ top, left: Math.round(left), maxHeight });
  }, [width]);
  useLayoutEffect(() => {
    if (open) move();
  }, [open, move]);

  const close = useCallback(() => setOpen(false), []);
  const markInside = useOutsidePress(open, [triggerRef, panelRef], close);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      queueMicrotask(() => triggerRef.current?.focus());
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', move);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', move);
    };
  }, [open, move]);

  const toggle = useCallback(() => {
    useTooltipStore.getState().hideTooltip();
    setOpen((was) => !was);
  }, []);

  const style: CSSProperties = {
    position: 'fixed',
    ...place,
    width,
    zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
  };
  return { open, close, toggle, triggerRef, panelRef, markInside, style };
}
