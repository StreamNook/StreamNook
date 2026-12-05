// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import publicFixture from './fixtures/public.json';
import ownerFixture from './fixtures/owner.json';
import noneFixture from './fixtures/none.json';
import { useWatchSection, type WatchSectionOptions } from './useWatchSection';
import type { WatchAnswer } from './watchStatsView';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function Host({ opts }: { opts: WatchSectionOptions }) {
  const { status, answer, heldHeight, boxRef, retry } = useWatchSection(opts);
  return (
    <div>
      <span data-testid="status">{status}</span>
      <button type="button" onClick={retry}>
        retry
      </button>
      {heldHeight !== null && <div data-testid="held" style={{ height: heldHeight }} />}
      {answer?.state === 'shown' && (
        <div ref={boxRef} data-testid="box">
          {Object.keys(answer.view).sort().join(',')}
        </div>
      )}
    </div>
  );
}

let container: HTMLDivElement;
let root: Root;
let roCallback: ResizeObserverCallback | null = null;

const byId = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

beforeEach(() => {
  invokeMock.mockReset();
  roCallback = null;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useWatchSection', () => {
  it('draws on shown, draws nothing on none/err, and fixes part keys per key (updates + removes, never inserts)', async () => {
    const first = deferred<WatchAnswer>();
    invokeMock.mockReturnValueOnce(first.promise);

    await act(async () => {
      root.render(<Host opts={{ mode: 'public', userId: '123' }} />);
    });
    expect(invokeMock).toHaveBeenCalledWith('watch_stats_public', { userId: '123' });
    expect(byId('box')).toBeNull();

    const partial = structuredClone(publicFixture) as WatchAnswer;
    if (partial.state !== 'shown') throw new Error('expected shown');
    delete (partial.view as unknown as Record<string, unknown>).week;

    await act(async () => {
      first.resolve(partial);
    });
    expect(byId('status')?.textContent).toBe('shown');
    expect(byId('box')?.textContent).not.toContain('week');

    const second = deferred<WatchAnswer>();
    invokeMock.mockReturnValueOnce(second.promise);
    await act(async () => {
      (container.querySelector('button') as HTMLButtonElement).click();
    });
    const nextAns = structuredClone(publicFixture) as WatchAnswer;
    if (nextAns.state !== 'shown') throw new Error('expected shown');
    delete (nextAns.view as unknown as Record<string, unknown>).longest;
    await act(async () => {
      second.resolve(nextAns);
    });
    const keys = byId('box')?.textContent ?? '';
    expect(keys).not.toContain('week');
    expect(keys).not.toContain('longest');
  });

  it('drops old answers on key change and returns nothing on none or error', async () => {
    invokeMock.mockResolvedValueOnce(publicFixture);
    await act(async () => {
      root.render(<Host opts={{ mode: 'public', userId: '1' }} />);
    });
    expect(byId('box')).toBeTruthy();

    const pending = deferred<WatchAnswer>();
    invokeMock.mockReturnValueOnce(pending.promise);
    await act(async () => {
      root.render(<Host opts={{ mode: 'public', userId: '2' }} />);
    });
    expect(byId('box')).toBeNull();

    await act(async () => {
      pending.resolve(noneFixture as WatchAnswer);
    });
    expect(byId('status')?.textContent).toBe('none');
    expect(byId('box')).toBeNull();

    invokeMock.mockRejectedValueOnce(new Error('502'));
    await act(async () => {
      root.render(<Host opts={{ mode: 'public', userId: '3' }} />);
    });
    expect(byId('status')?.textContent).toBe('error');
    expect(byId('box')).toBeNull();
  });

  it('holds the drawn box height across an in-place own-key switch until settled, then replaces or collapses', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      height: 312,
      width: 400,
      top: 0,
      left: 0,
      right: 400,
      bottom: 312,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    invokeMock.mockResolvedValueOnce(ownerFixture);
    await act(async () => {
      root.render(<Host opts={{ mode: 'owner', expectedId: '100' }} />);
    });
    expect(byId('box')).toBeTruthy();

    await act(async () => {
      roCallback?.([{ contentRect: { height: 340 } } as unknown as ResizeObserverEntry], {} as ResizeObserver);
    });

    const next = deferred<WatchAnswer>();
    invokeMock.mockReturnValueOnce(next.promise);
    await act(async () => {
      root.render(<Host opts={{ mode: 'owner', expectedId: '200' }} />);
    });
    expect(byId('box')).toBeNull();
    expect(byId('held')?.style.height).toBe('340px');

    await act(async () => {
      next.resolve(ownerFixture as WatchAnswer);
    });
    expect(byId('held')).toBeNull();
    expect(byId('box')).toBeTruthy();

    const empty = deferred<WatchAnswer>();
    invokeMock.mockReturnValueOnce(empty.promise);
    await act(async () => {
      root.render(<Host opts={{ mode: 'owner', expectedId: '300' }} />);
    });
    expect(byId('held')?.style.height).toBe('312px');

    await act(async () => {
      empty.resolve(noneFixture as WatchAnswer);
    });
    expect(byId('held')).toBeNull();
    expect(byId('box')).toBeNull();
  });
});
