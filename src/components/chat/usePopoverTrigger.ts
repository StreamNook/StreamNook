// A chat popover's open state: its own button's, or held by another button it hangs from.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface PopoverControl {
  open: boolean;
  anchor: RefObject<HTMLButtonElement | null>;
  onOpenChange: (open: boolean) => void;
}

export function usePopoverTrigger(control: PopoverControl | undefined, place: (from: HTMLButtonElement | null) => void) {
  const [ownOpen, setOwnOpen] = useState(false);
  const ownRef = useRef<HTMLButtonElement>(null);
  const open = control ? control.open : ownOpen;
  const setOpen = (next: boolean | ((was: boolean) => boolean)) => {
    if (!control) setOwnOpen(next);
    else control.onOpenChange(typeof next === 'function' ? next(control.open) : next);
  };
  const held = Boolean(control);
  useLayoutEffect(() => {
    if (held && open) place(control?.anchor.current ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, open]);
  return { open, setOpen, triggerRef: control?.anchor ?? ownRef };
}
