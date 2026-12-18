// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { handlers, opens } = vi.hoisted(() => ({
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
  opens: [] as Array<{ resolve: (value: unknown) => void; reject: (err: unknown) => void }>,
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn((cmd: string) =>
    cmd === 'open_legendary_chests'
      ? new Promise((resolve, reject) => opens.push({ resolve, reject }))
      : Promise.resolve(null),
  ),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: (event: { payload: unknown }) => void) => {
    handlers.set(name, cb);
    return () => {
      if (handlers.get(name) === cb) handlers.delete(name);
    };
  }),
}));

import { invoke } from '@tauri-apps/api/core';
import { OPEN_GIVE_UP_MS, OPEN_HARD_CEILING_MS, useChestOpenFlow } from './useChestOpenFlow';
import { __resetLegendaryStoreForTests, useLegendaryStore } from '../../stores/legendaryStore';

function Probe({ settleMs = 0 }: { settleMs?: number }) {
  const flow = useChestOpenFlow('42', settleMs);
  return (
    <div data-phase={flow.phase} data-error={flow.error ?? ''}>
      <button type="button" data-act="open" onClick={flow.open} />
      <button type="button" data-act="skip" onClick={flow.skip} />
      <button type="button" data-act="settle" onClick={flow.settle} />
    </div>
  );
}

describe('useChestOpenFlow', () => {
  let container: HTMLDivElement;
  let root: Root;

  const phase = () => container.querySelector('[data-phase]')!.getAttribute('data-phase');
  const error = () => container.querySelector('[data-phase]')!.getAttribute('data-error');
  const press = (what: string) =>
    act(() => {
      (container.querySelector(`[data-act="${what}"]`) as HTMLButtonElement).click();
    });
  const change = (payload: unknown) =>
    act(() => {
      handlers.get('legendary-open-changed')!({ payload });
    });
  const flush = (ms = 0) =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  const mount = async (settleMs?: number) => {
    await act(async () => {
      root.render(<Probe settleMs={settleMs} />);
    });
    await flush();
  };

  beforeEach(() => {
    handlers.clear();
    opens.length = 0;
    vi.mocked(invoke).mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('spins from the press, before Rust answers', async () => {
    await mount();
    press('open');
    expect(phase()).toBe('spinning');
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('open_legendary_chests', { channelId: '42' });
    expect(opens).toHaveLength(1);
  });

  it('settles on the results, then shows them', async () => {
    await mount();
    press('open');
    change({ opening: false, results_waiting: true, error: null });
    expect(phase()).toBe('settled');
    await flush();
    expect(phase()).toBe('results');
  });

  it('holds settled for a reel until it lands', async () => {
    await mount(5000);
    press('open');
    change({ opening: false, results_waiting: true, error: null });
    await flush();
    expect(phase()).toBe('settled');
    press('settle');
    expect(phase()).toBe('results');
  });

  it('skips straight to the results while it spins, and a later answer keeps them', async () => {
    await mount();
    press('open');
    press('skip');
    expect(phase()).toBe('results');
    change({ opening: false, results_waiting: true, error: null });
    await flush();
    expect(phase()).toBe('results');
  });

  it("stops calmly with Rust's words when the open is refused", async () => {
    await mount();
    press('open');
    await act(async () => {
      opens[0].reject('Twitch is busy. Try again in a moment.');
    });
    expect(phase()).toBe('idle');
    expect(error()).toBe('Twitch is busy. Try again in a moment.');
  });

  it("stops calmly with Rust's words from the event", async () => {
    await mount();
    press('open');
    change({ opening: false, results_waiting: false, error: 'Nothing was opened. Try again.' });
    expect(phase()).toBe('idle');
    expect(error()).toBe('Nothing was opened. Try again.');
  });

  it('follows only its own press', async () => {
    await mount();
    change({ opening: false, results_waiting: true, error: null });
    await flush();
    expect(phase()).toBe('idle');
  });

  it('gives up calmly when Rust never says', async () => {
    __resetLegendaryStoreForTests();
    await mount();
    vi.useFakeTimers();
    press('open');
    expect(phase()).toBe('spinning');
    act(() => {
      vi.advanceTimersByTime(OPEN_GIVE_UP_MS);
    });
    expect(phase()).toBe('idle');
    expect(error()).toBe('');
  });

  it('stays spinning past 35 s while Rust status says opening is true, up to the 60 s hard guard', async () => {
    __resetLegendaryStoreForTests();
    useLegendaryStore.setState({
      status: {
        eligible: true,
        owns: false,
        chests: { free: 0, paid: 1, ftue: 0 },
        unacked: false,
        results_waiting: false,
        opening: true,
        can_show_entry: true,
        entry_label: 'Emote Collection',
      },
    });
    await mount();
    vi.useFakeTimers();
    press('open');
    act(() => {
      vi.advanceTimersByTime(OPEN_GIVE_UP_MS + 2_000);
    });
    expect(phase()).toBe('spinning');
    act(() => {
      vi.advanceTimersByTime(OPEN_HARD_CEILING_MS - OPEN_GIVE_UP_MS - 2_000);
    });
    expect(phase()).toBe('idle');
    __resetLegendaryStoreForTests();
  });
});
