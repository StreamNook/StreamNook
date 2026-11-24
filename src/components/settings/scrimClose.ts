import { useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * A modal backdrop that closes only when the press began on it and the click
 * lands on it (the LiveAlertChannelsModal rule). A drag that starts inside the
 * panel and ends over the backdrop (a badge row dropped outside Settings, a
 * text selection run past the edge) never closes it. `onPointerDown`, so
 * touch and pen count too. Spread the result onto the backdrop element.
 */
export function useScrimClose(onClose: () => void): {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onClick: (e: MouseEvent<HTMLElement>) => void;
} {
  const downOnScrim = useRef(false);
  return {
    onPointerDown: (e) => {
      downOnScrim.current = e.target === e.currentTarget;
    },
    onClick: (e) => {
      const began = downOnScrim.current;
      downOnScrim.current = false;
      if (began && e.target === e.currentTarget) onClose();
    },
  };
}
