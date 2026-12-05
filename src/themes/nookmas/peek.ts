import { useEffect, useSyncExternalStore } from 'react';

export type NookPeekMode = 'off' | 'manual';

let peekMode: NookPeekMode = 'off';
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
  setPeekMode('off');
}

export interface NookPeekControllerInputs {
  stageShown: boolean;
  covered: boolean;
  hidden: boolean;
  away: boolean;
  lowPower: boolean;
}

// Manual-only scene peek (SN-789): streams never vanish on an idle timer or on
// stage entry. Viewers toggle "Enjoy the scene" via the snowflake button and
// return via click, wheel, Escape, or nav tab.
export function useNookPeekController({
  stageShown,
  covered,
  hidden,
  away,
}: NookPeekControllerInputs): NookPeekMode {
  const mode = useNookPeekMode();
  const canPeek = stageShown && !covered && !hidden && !away;

  useEffect(() => {
    if (!canPeek) {
      setPeekMode('off');
      return;
    }

    const onPointerDown = (e: PointerEvent) => {
      if (peekMode !== 'manual') return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('[data-nav-strip]') && !target.closest('[data-nook-peek-toggle]')) {
        setPeekMode('off');
      }
    };

    const onWheel = () => {
      if (peekMode !== 'off') setPeekMode('off');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (peekMode === 'manual' && e.key === 'Escape') {
        setPeekMode('off');
      }
    };

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointerdown', onPointerDown, opts);
    window.addEventListener('wheel', onWheel, opts);
    window.addEventListener('keydown', onKeyDown, opts);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, opts);
      window.removeEventListener('wheel', onWheel, opts);
      window.removeEventListener('keydown', onKeyDown, opts);
    };
  }, [canPeek]);

  return canPeek ? mode : 'off';
}
