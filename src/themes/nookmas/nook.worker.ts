/// <reference lib="webworker" />

import { createScene, type NookMode } from './engine';
import { createNookHost } from './host';

type StillKind = 'atmosphere' | 'chat';

type WorkerIn =
  | { type: 'add'; id: number; canvas: OffscreenCanvas; mode: NookMode; w: number; h: number; dpr: number }
  | { type: 'size'; id: number; w: number; h: number; dpr: number }
  | { type: 'live'; id: number; live: boolean }
  | { type: 'remove'; id: number }
  | { type: 'still'; w: number; h: number; kind?: StillKind };

const host = createNookHost({
  createScene: (ctx, mode) => createScene(ctx, mode),
  timers: {
    setTimeout: (fn, ms) => self.setTimeout(fn, ms),
    clearTimeout: (id) => self.clearTimeout(id as ReturnType<typeof setTimeout>),
    now: () => performance.now(),
  },
  onDropped: (id) => {
    self.postMessage({ type: 'dropped', id });
  },
});

async function renderStill(w: number, h: number, kind: StillKind = 'atmosphere'): Promise<void> {
  try {
    const offscreen = new OffscreenCanvas(w, h);
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      self.postMessage({ type: 'stillFailed', kind });
      return;
    }
    const scene = createScene(ctx, kind === 'chat' ? 'chat' : 'atmosphere');
    scene.resize(w, h, 1);
    scene.draw(0);
    const blob = await offscreen.convertToBlob({ type: 'image/png' });
    self.postMessage({ type: 'still', kind, blob });
  } catch {
    self.postMessage({ type: 'stillFailed', kind });
  }
}

self.onmessage = (event: MessageEvent<WorkerIn>) => {
  const msg = event.data;
  if (!msg) return;
  switch (msg.type) {
    case 'add':
      msg.canvas.addEventListener('contextrestored', () => host.redraw({ id: msg.id }));
      host.add(msg);
      break;
    case 'size':
      host.size(msg);
      break;
    case 'live':
      host.live(msg);
      break;
    case 'remove':
      host.remove(msg);
      break;
    case 'still':
      void renderStill(msg.w, msg.h, msg.kind ?? 'atmosphere');
      break;
  }
};
