import { useEffect, useEffectEvent } from 'react';

interface EscapeLayer {
  depth: number;
  keepsTyping: boolean;
  close: () => void;
}

interface EscapeOptions {
  /** A panel drawn inside another one sits a depth above it, so it closes first. */
  depth?: number;
  /** A field with text in it gives up focus first; the next press closes. */
  keepsTyping?: boolean;
}

const layers: EscapeLayer[] = [];

const topLayer = () =>
  layers.reduce<EscapeLayer | null>((top, layer) => (!top || layer.depth >= top.depth ? layer : top), null);

const typedField = (target: EventTarget | null): HTMLElement | null => {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return target.value ? target : null;
  return target instanceof HTMLElement && target.isContentEditable && target.textContent ? target : null;
};

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
  const top = topLayer();
  if (!top) return;
  e.preventDefault();
  const field = top.keepsTyping ? typedField(e.target) : null;
  if (field) field.blur();
  else top.close();
}

/** Closes a surface on Escape. With several open, one press closes the top one only. */
export function useEscapeToClose(active: boolean, onClose: () => void, options: EscapeOptions = {}): void {
  const { depth = 0, keepsTyping = false } = options;
  const close = useEffectEvent(() => onClose());

  useEffect(() => {
    if (!active) return;
    const layer: EscapeLayer = { depth, keepsTyping, close: () => close() };
    if (layers.length === 0) document.addEventListener('keydown', onKeyDown);
    layers.push(layer);
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length === 0) document.removeEventListener('keydown', onKeyDown);
    };
  }, [active, depth, keepsTyping]);
}
