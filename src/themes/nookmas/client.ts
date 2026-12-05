// Page-side client for the per-window NookMas Worker.

import { Logger } from '../../utils/logger';
import type { NookMode } from './engine';

export interface NookSize {
  w: number;
  h: number;
  dpr: number;
}

export interface NookSceneHandle {
  setSize(size: NookSize): void;
  setLive(live: boolean): void;
  remove(): void;
}

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<WorkerOut>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

export type NookStillKind = 'atmosphere' | 'chat';

export type WorkerOut =
  | { type: 'still'; kind?: NookStillKind; blob: Blob }
  | { type: 'stillFailed'; kind?: NookStillKind }
  | { type: 'dropped'; id: number };

const defaultCreateWorker = (): WorkerLike =>
  new Worker(new URL('./nook.worker.ts', import.meta.url), { type: 'module' });

const INERT_HANDLE: NookSceneHandle = {
  setSize() {},
  setLive() {},
  remove() {},
};

const STILL_SIZES: Record<NookStillKind, readonly [number, number]> = {
  atmosphere: [960, 540],
  chat: [640, 220],
};

interface StillSlot {
  pending: boolean;
  settled: boolean;
  url: string | null;
}

const makeStillSlots = (): Record<NookStillKind, StillSlot> => ({
  atmosphere: { pending: false, settled: false, url: null },
  chat: { pending: false, settled: false, url: null },
});

let createWorkerImpl: () => WorkerLike = defaultCreateWorker;
let worker: WorkerLike | null = null;
const scenes = new Set<number>();
let nextId = 1;
let stillSlots: Record<NookStillKind, StillSlot> = makeStillSlots();
let failed = false;
let endTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function anyStillPending(): boolean {
  return stillSlots.atmosphere.pending || stillSlots.chat.pending;
}

function notify(): void {
  for (const cb of listeners) cb();
}

function clearEndTimer(): void {
  if (endTimer !== null) {
    clearTimeout(endTimer);
    endTimer = null;
  }
}

function scheduleWorkerEnd(): void {
  clearEndTimer();
  if (scenes.size > 0 || anyStillPending() || !worker) return;
  endTimer = setTimeout(() => {
    endTimer = null;
    if (scenes.size === 0 && !anyStillPending() && worker) {
      worker.terminate();
      worker = null;
      Logger.debug('[NookMas] worker ended');
    }
  }, 0);
}

function failNook(reason: string): void {
  if (failed) return;
  failed = true;
  Logger.debug(`[NookMas] failed: ${reason}`);
  clearEndTimer();
  for (const kind of ['atmosphere', 'chat'] as const) {
    if (stillSlots[kind].pending) {
      stillSlots[kind].pending = false;
      stillSlots[kind].settled = true;
    }
  }
  scenes.clear();
  if (worker) {
    worker.terminate();
    worker = null;
  }
  notify();
}

function ensureWorker(): WorkerLike | null {
  if (failed) return null;
  if (worker) return worker;
  try {
    const w = createWorkerImpl();
    w.onmessage = (event) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === 'still') {
        const kind: NookStillKind = msg.kind ?? 'atmosphere';
        const slot = stillSlots[kind];
        if (slot.url) URL.revokeObjectURL(slot.url);
        slot.url = URL.createObjectURL(msg.blob);
        slot.pending = false;
        slot.settled = true;
        notify();
        scheduleWorkerEnd();
      } else if (msg.type === 'stillFailed') {
        const kind: NookStillKind = msg.kind ?? 'atmosphere';
        const slot = stillSlots[kind];
        Logger.debug(`[NookMas] still render failed (${kind})`);
        slot.pending = false;
        slot.settled = true;
        notify();
        scheduleWorkerEnd();
      } else if (msg.type === 'dropped') {
        Logger.debug(`[NookMas] scene ${msg.id} dropped`);
        scenes.delete(msg.id);
        scheduleWorkerEnd();
      }
    };
    w.onerror = () => {
      failNook('worker error');
    };
    worker = w;
    Logger.debug('[NookMas] worker started');
    return w;
  } catch {
    failNook('worker creation failed');
    return null;
  }
}

export function addScene(offscreen: OffscreenCanvas, mode: NookMode, size: NookSize): NookSceneHandle {
  if (failed || typeof OffscreenCanvas === 'undefined') {
    failNook('OffscreenCanvas unavailable');
    return INERT_HANDLE;
  }
  const w = ensureWorker();
  if (!w) return INERT_HANDLE;
  clearEndTimer();
  const id = nextId++;
  scenes.add(id);
  try {
    w.postMessage({ type: 'add', id, canvas: offscreen, mode, w: size.w, h: size.h, dpr: size.dpr }, [offscreen]);
  } catch {
    scenes.delete(id);
    failNook('canvas transfer failed');
    return INERT_HANDLE;
  }
  let removed = false;
  return {
    setSize(next: NookSize) {
      if (removed || failed || !scenes.has(id) || !worker) return;
      worker.postMessage({ type: 'size', id, w: next.w, h: next.h, dpr: next.dpr });
    },
    setLive(live: boolean) {
      if (removed || failed || !scenes.has(id) || !worker) return;
      worker.postMessage({ type: 'live', id, live });
    },
    remove() {
      if (removed) return;
      removed = true;
      scenes.delete(id);
      if (!failed && worker) {
        worker.postMessage({ type: 'remove', id });
      }
      scheduleWorkerEnd();
    },
  };
}

export function reportNookFailure(reason = 'transferControlToOffscreen failed'): void {
  failNook(reason);
}

export function requestStill(kind: NookStillKind = 'atmosphere'): void {
  const slot = stillSlots[kind];
  if (failed || slot.pending || slot.settled) return;
  if (typeof OffscreenCanvas === 'undefined') {
    failNook('OffscreenCanvas unavailable');
    return;
  }
  const w = ensureWorker();
  if (!w) return;
  clearEndTimer();
  slot.pending = true;
  const [sw, sh] = STILL_SIZES[kind];
  w.postMessage({ type: 'still', kind, w: sw, h: sh });
}

export function subscribeNookStill(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getNookStill(kind: NookStillKind = 'atmosphere'): string | null {
  return stillSlots[kind].url;
}

export function getNookChatStill(): string | null {
  return stillSlots.chat.url;
}

export function isNookFailed(): boolean {
  return failed;
}

export function resetNookClientForTests(createWorker?: () => WorkerLike): void {
  clearEndTimer();
  if (worker) {
    worker.terminate();
    worker = null;
  }
  for (const kind of ['atmosphere', 'chat'] as const) {
    if (stillSlots[kind].url) {
      URL.revokeObjectURL(stillSlots[kind].url!);
    }
  }
  stillSlots = makeStillSlots();
  scenes.clear();
  nextId = 1;
  failed = false;
  listeners.clear();
  createWorkerImpl = createWorker ?? defaultCreateWorker;
}
