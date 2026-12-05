import { useEffect, useRef, useSyncExternalStore } from 'react';

export type NookPeekMode = 'off' | 'idle' | 'manual';

export const IDLE_PEEK_MS = 25_000;
export const IDLE_WAKE_MOVE_PX = 10;

let peekMode: NookPeekMode = 'off';
let pendingWelcome = false;
const listeners = new Set<() => void>();

function setPeekMode(next: NookPeekMode): void {
  if (peekMode === next) return;
  peekMode = next;
  for (const listener of [...listeners]) listener();
}

export function getNookPeekMode(): NookPeekMode {
  return peekMode;
}

export function subscribeNookPeek(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNookPeekMode(): NookPeekMode {
  return useSyncExternalStore(subscribeNookPeek, getNookPeekMode, getNookPeekMode);
}

export function toggleNookPeek(): void {
  setPeekMode(peekMode === 'manual' ? 'off' : 'manual');
}

export function exitNookPeek(): void {
  setPeekMode('off');
}

export function resetNookPeekForTests(): void {
  pendingWelcome = false;
  setPeekMode('off');
}

export function isEditableActiveElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return (el as HTMLElement).isContentEditable === true;
}

export interface NookPeekControllerInputs {
  stageShown: boolean;
  covered: boolean;
  hidden: boolean;
  away: boolean;
  lowPower: boolean;
}

export function useNookPeekController({
  stageShown,
  covered,
  hidden,
  away,
  lowPower,
}: NookPeekControllerInputs): NookPeekMode {
  const mode = useNookPeekMode();
  const canPeek = stageShown && !covered && !hidden && !away;
  const canAutoIdle = canPeek && !lowPower;
  const prevStageShownRef = useRef(false);

  // Entering the NookMas Home stage (boot, theme switch, or returning from a
  // stream) arms "Enjoy the scene" by default. Closing a modal while already
  // browsing Home leaves the grid alone.
  useEffect(() => {
    const enteredStage = stageShown && !prevStageShownRef.current;
    prevStageShownRef.current = stageShown;
    if (enteredStage) pendingWelcome = true;
    if (!stageShown) pendingWelcome = false;
    if (canPeek && pendingWelcome) {
      pendingWelcome = false;
      setPeekMode('manual');
    }
  }, [stageShown, canPeek]);

  useEffect(() => {
    if (!canPeek) {
      setPeekMode('off');
      return;
    }

    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let lastPointer: { x: number; y: number } | null = null;
    let idleAnchor: { x: number; y: number } | null = null;

    const clearTimer = () => {
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const armTimer = () => {
      clearTimer();
      if (!canAutoIdle || peekMode !== 'off') return;
      idleTimer = setTimeout(() => {
        idleTimer = null;
        if (peekMode !== 'off') return;
        if (typeof document !== 'undefined' && isEditableActiveElement(document.activeElement)) {
          armTimer();
          return;
        }
        idleAnchor = lastPointer;
        setPeekMode('idle');
      }, IDLE_PEEK_MS);
    };

    const onPointerMove = (e: PointerEvent) => {
      lastPointer = { x: e.clientX, y: e.clientY };
      if (peekMode === 'idle') {
        if (
          !idleAnchor ||
          Math.hypot(e.clientX - idleAnchor.x, e.clientY - idleAnchor.y) >= IDLE_WAKE_MOVE_PX
        ) {
          setPeekMode('off');
        }
        return;
      }
      if (peekMode === 'off') armTimer();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (peekMode === 'idle') {
        setPeekMode('off');
        return;
      }
      if (peekMode === 'manual') {
        const target = e.target instanceof Element ? e.target : null;
        if (target?.closest('[data-nav-strip]') && !target.closest('[data-nook-peek-toggle]')) {
          setPeekMode('off');
        }
        return;
      }
      armTimer();
    };

    const onWheel = () => {
      if (peekMode !== 'off') {
        setPeekMode('off');
        return;
      }
      armTimer();
    };

    const onScroll = () => {
      if (peekMode === 'idle') {
        setPeekMode('off');
        return;
      }
      if (peekMode === 'off') armTimer();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (peekMode === 'idle') {
        setPeekMode('off');
        return;
      }
      if (peekMode === 'manual') {
        if (e.key === 'Escape') setPeekMode('off');
        return;
      }
      armTimer();
    };

    const unsubMode = subscribeNookPeek(() => {
      if (peekMode === 'off') {
        idleAnchor = null;
        armTimer();
      } else {
        clearTimer();
      }
    });

    armTimer();

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointermove', onPointerMove, opts);
    window.addEventListener('pointerdown', onPointerDown, opts);
    window.addEventListener('wheel', onWheel, opts);
    window.addEventListener('scroll', onScroll, opts);
    window.addEventListener('keydown', onKeyDown, opts);

    return () => {
      clearTimer();
      unsubMode();
      window.removeEventListener('pointermove', onPointerMove, opts);
      window.removeEventListener('pointerdown', onPointerDown, opts);
      window.removeEventListener('wheel', onWheel, opts);
      window.removeEventListener('scroll', onScroll, opts);
      window.removeEventListener('keydown', onKeyDown, opts);
    };
  }, [canPeek, canAutoIdle]);

  return canPeek ? mode : 'off';
}
