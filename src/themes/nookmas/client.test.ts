import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addScene,
  getNookChatStill,
  getNookStill,
  isNookFailed,
  reportNookFailure,
  requestStill,
  resetNookClientForTests,
  subscribeNookStill,
  type WorkerLike,
  type WorkerOut,
} from './client';

class FakeWorker implements WorkerLike {
  messages: unknown[] = [];
  terminated = false;
  onmessage: ((event: MessageEvent<WorkerOut>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  throwOnPost = false;

  postMessage(message: unknown): void {
    if (this.throwOnPost) throw new Error('transfer failed');
    this.messages.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  emit(data: WorkerOut): void {
    this.onmessage?.({ data } as MessageEvent<WorkerOut>);
  }
  fail(): void {
    this.onerror?.(new Error('worker crashed') as unknown as ErrorEvent);
  }
}

describe('nook client lifecycle', () => {
  const origOffscreen = globalThis.OffscreenCanvas;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  let workers: FakeWorker[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    workers = [];
    (globalThis as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas = class {};
    URL.createObjectURL = vi.fn(() => 'blob:nook-still');
    URL.revokeObjectURL = vi.fn();
    resetNookClientForTests(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    });
  });

  afterEach(() => {
    resetNookClientForTests();
    vi.useRealTimers();
    (globalThis as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas = origOffscreen;
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });

  it('reuses one worker on remove+add in one task and terminates after a macrotask on last remove', () => {
    const h1 = addScene({} as OffscreenCanvas, 'theme', { w: 100, h: 100, dpr: 1 });
    expect(workers).toHaveLength(1);
    h1.remove();
    const h2 = addScene({} as OffscreenCanvas, 'theme', { w: 100, h: 100, dpr: 1 });
    expect(workers).toHaveLength(1);
    vi.runAllTimers();
    expect(workers[0].terminated).toBe(false);

    h2.remove();
    h2.setLive(true); // inert after remove
    expect(workers[0].messages.filter((m) => (m as { type: string }).type === 'live')).toHaveLength(0);
    expect(workers[0].terminated).toBe(false);
    vi.runAllTimers();
    expect(workers[0].terminated).toBe(true);
  });

  it('keeps worker alive while still is pending and ends a still-only worker after still/stillFailed', () => {
    const h = addScene({} as OffscreenCanvas, 'theme', { w: 100, h: 100, dpr: 1 });
    requestStill();
    requestStill(); // deduped while pending
    expect(workers[0].messages.filter((m) => (m as { type: string }).type === 'still')).toHaveLength(1);

    h.remove();
    vi.runAllTimers();
    expect(workers[0].terminated).toBe(false);

    const sub = vi.fn();
    subscribeNookStill(sub);
    workers[0].emit({ type: 'still', blob: new Blob(['png']) });
    expect(getNookStill()).toBe('blob:nook-still');
    expect(getNookChatStill()).toBeNull();
    expect(sub).toHaveBeenCalledTimes(1);
    requestStill(); // deduped after success
    expect(workers[0].messages.filter((m) => (m as { type: string }).type === 'still')).toHaveLength(1);

    // Chat banner still caches independently from profile still.
    requestStill('chat');
    expect(workers[0].messages.filter((m) => (m as { type: string }).type === 'still')).toHaveLength(2);
    workers[0].emit({ type: 'still', kind: 'chat', blob: new Blob(['chat-png']) });
    expect(getNookChatStill()).toBe('blob:nook-still');
    vi.runAllTimers();
    expect(workers[0].terminated).toBe(true);

    // Still-only worker started with zero scenes ends after stillFailed.
    resetNookClientForTests(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    });
    requestStill();
    expect(workers).toHaveLength(2);
    workers[1].emit({ type: 'stillFailed' });
    requestStill(); // deduped after failure
    expect(workers[1].messages.filter((m) => (m as { type: string }).type === 'still')).toHaveLength(1);
    vi.runAllTimers();
    expect(workers[1].terminated).toBe(true);
  });

  it('marks sticky failure, notifies subscribers, builds no second worker, and ignores handles on error / failed transfer / missing OffscreenCanvas / reportNookFailure', () => {
    const sub = vi.fn();
    subscribeNookStill(sub);
    const h = addScene({} as OffscreenCanvas, 'theme', { w: 100, h: 100, dpr: 1 });
    workers[0].fail();
    expect(isNookFailed()).toBe(true);
    expect(sub).toHaveBeenCalledTimes(1);
    expect(workers[0].terminated).toBe(true);
    h.setLive(true);
    addScene({} as OffscreenCanvas, 'rail', { w: 56, h: 100, dpr: 1 });
    expect(workers).toHaveLength(1);

    // Throwing transfer
    resetNookClientForTests(() => {
      const w = new FakeWorker();
      w.throwOnPost = true;
      workers.push(w);
      return w;
    });
    const sub2 = vi.fn();
    subscribeNookStill(sub2);
    const h2 = addScene({} as OffscreenCanvas, 'theme', { w: 100, h: 100, dpr: 1 });
    expect(isNookFailed()).toBe(true);
    expect(sub2).toHaveBeenCalledTimes(1);
    h2.setSize({ w: 50, h: 50, dpr: 1 });

    // Missing OffscreenCanvas
    resetNookClientForTests(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    });
    const sub3 = vi.fn();
    subscribeNookStill(sub3);
    (globalThis as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas = undefined;
    addScene({} as OffscreenCanvas, 'theme', { w: 100, h: 100, dpr: 1 });
    expect(isNookFailed()).toBe(true);
    expect(sub3).toHaveBeenCalledTimes(1);

    // Direct reportNookFailure
    resetNookClientForTests(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    });
    const sub4 = vi.fn();
    subscribeNookStill(sub4);
    reportNookFailure('transfer failed');
    expect(isNookFailed()).toBe(true);
    expect(sub4).toHaveBeenCalledTimes(1);
  });
});
