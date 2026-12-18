// @vitest-environment happy-dom
// A Drops read Twitch only half answered is never kept, the open page reads
// again on its own (30 s, 60 s, 2 min, then every 5 min), says so in place,
// and stops when the page closes or the account changes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import type { DropsOverview, PartialCause } from '../../types';
import { partialNotice, retryDelaySeconds, usePartialRetry, type PartialRetry } from './partialRetry';
import { t } from '../../i18n';

const out: { r: PartialRetry | null } = { r: null };
const reload = vi.fn();

function Probe({ account }: { account: string | null }) {
  out.r = usePartialRetry(reload, account);
  return null;
}

const overview = (partial?: PartialCause) => ({ partial: partial ?? null }) as unknown as DropsOverview;
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  reload.mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  out.r = null;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const mount = (account: string | null = 'u1') => act(() => root.render(<Probe account={account} />));
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const accept = (o: DropsOverview) => {
  let kept = false;
  act(() => {
    kept = out.r!.accept(o);
  });
  return kept;
};

describe('partial reads', () => {
  it('is not kept, and a read is scheduled after 30 s', async () => {
    mount();
    expect(accept(overview('inventory'))).toBe(false);
    expect(out.r?.notice).toEqual({ cause: 'inventory', secondsLeft: 30 });
    await wait(29_000);
    expect(reload).not.toHaveBeenCalled();
    await wait(1_000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('backs off 30 s, 60 s, 2 min, then every 5 min', async () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelaySeconds)).toEqual([30, 60, 120, 300, 300, 300]);
    mount();
    const gaps: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const before = reload.mock.calls.length;
      accept(overview('campaigns'));
      const secs = out.r!.notice!.secondsLeft;
      gaps.push(secs);
      await wait(secs * 1000);
      expect(reload.mock.calls.length).toBe(before + 1);
    }
    expect(gaps).toEqual([30, 60, 120, 300, 300]);
  });

  it('counts the notice down each second', async () => {
    mount();
    accept(overview('inventory'));
    await wait(5_000);
    expect(out.r?.notice?.secondsLeft).toBe(25);
  });

  it('a whole overview is kept, clears the notice and cancels the retry', async () => {
    mount();
    accept(overview('inventory'));
    expect(accept(overview())).toBe(true);
    expect(out.r?.notice).toBeNull();
    await wait(600_000);
    expect(reload).not.toHaveBeenCalled();
  });

  it('a second partial answer while a read is waiting keeps the countdown', async () => {
    mount();
    accept(overview('inventory'));
    await wait(10_000);
    accept(overview('campaigns'));
    expect(out.r?.notice).toEqual({ cause: 'campaigns', secondsLeft: 20 });
  });

  it('Retry now reads at once and the next wait keeps backing off', async () => {
    mount();
    accept(overview('inventory'));
    act(() => out.r!.retryNow());
    expect(reload).toHaveBeenCalledTimes(1);
    await wait(60_000);
    expect(reload).toHaveBeenCalledTimes(1);
    accept(overview('inventory'));
    expect(out.r?.notice?.secondsLeft).toBe(60);
  });

  it('closing the page clears the timer', async () => {
    mount();
    accept(overview('inventory'));
    act(() => root.unmount());
    await wait(600_000);
    expect(reload).not.toHaveBeenCalled();
    root = createRoot(host);
  });

  it('an account switch clears the notice and the timer', async () => {
    mount('u1');
    accept(overview('inventory'));
    mount('u2');
    expect(out.r?.notice).toBeNull();
    await wait(600_000);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('the words', () => {
  it('name what Twitch did not send', () => {
    expect(partialNotice('inventory', 30, t)).toBe("Twitch didn't send your drop progress. Trying again in 30 s.");
    expect(partialNotice('campaigns', 45, t)).toBe("Twitch didn't send the drops list. Trying again in 45 s.");
    expect(partialNotice('campaigns', 0, t)).toBe("Twitch didn't send the drops list. Trying again now.");
  });
});

describe('every cache writer in the Drops page sits behind the guard', () => {
  const src = readFileSync(resolve(__dirname, '../DropsCenter.tsx'), 'utf8').replace(/\r\n/g, '\n');

  it('applyOverview keeps the model only when accepted', () => {
    const body = src.slice(src.indexOf('const applyOverview'), src.indexOf('// ---- Authentication Logic'));
    expect(body).toMatch(/if \(acceptOverview\(overview\)\) \{\s*dropsCenterCache\.userId/);
    expect(body.match(/dropsCenterCache\.overview = overview/g)).toHaveLength(1);
  });

  it('refreshConnectionStatus honors the guard before patching the kept model', () => {
    const body = src.slice(src.indexOf('const refreshConnectionStatus'), src.indexOf('connectWatchUntilRef.current = Date.now()'));
    const guard = body.indexOf('acceptOverview(overview)');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(body.indexOf('syncGameInventoryFromOverview'));
    expect(guard).toBeLessThan(body.lastIndexOf('dropsCenterCache.overview = {'));
  });

  it('is the only place the page assigns the kept model from a read', () => {
    const writes = src.match(/dropsCenterCache\.overview = /g) ?? [];
    expect(writes).toHaveLength(4);
  });
});
