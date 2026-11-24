// @vitest-environment happy-dom
// SN-298: the tag search hook asks once after the quiet time, never draws an
// older text's answer as current, retries a failed read once per text, and
// draws a rejected ask as failed.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));

import { invoke } from '@tauri-apps/api/core';
import type { TagView } from '../utils/tagFilter';
import { useStreamTagSearch } from './useStreamTagSearch';

const out: { view: TagView | null } = { view: null };
function Probe({ query, enabled = true }: { query: string; enabled?: boolean }) {
  out.view = useStreamTagSearch({ query, limit: 8, enabled, debounceMs: 250 });
  return null;
}

let host: HTMLElement;
let root: Root;
const ok = (labels: string[], offer: string | null = null) => ({ labels, offer_typed: offer, retry_after_ms: null });
const failedRead = (offer: string | null = null) => ({ labels: [], offer_typed: offer, retry_after_ms: 1500 });
const calls = () => vi.mocked(invoke).mock.calls.filter((c) => c[0] === 'search_stream_tags');

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(invoke).mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  out.view = null;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const render = (query: string, enabled = true) => act(() => root.render(<Probe query={query} enabled={enabled} />));
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('useStreamTagSearch', () => {
  it('asks once after 250 ms of quiet', async () => {
    // Fails without the debounce: every keystroke reaches Twitch.
    vi.mocked(invoke).mockResolvedValue(ok(['Speedrun']));
    render('s');
    await wait(100);
    render('sp');
    await wait(100);
    render('spe');
    await wait(249);
    expect(calls()).toHaveLength(0);
    await wait(1);
    expect(calls()).toEqual([['search_stream_tags', { query: 'spe', limit: 8 }]]);
    expect(out.view).toEqual({ labels: ['Speedrun'], typed: null, current: true, failed: false });
  });

  it('asks nothing for a blank box or while off', async () => {
    vi.mocked(invoke).mockResolvedValue(ok([]));
    render('   ');
    await wait(1000);
    render('spe', false);
    await wait(1000);
    expect(calls()).toHaveLength(0);
    expect(out.view).toBeNull();
  });

  it('never draws a late answer for older text as current', async () => {
    // Fails without the generation guard: Enter could pick from the answer for "sp".
    let answerOld!: (v: unknown) => void;
    vi.mocked(invoke)
      .mockImplementationOnce(() => new Promise((r) => (answerOld = r)))
      .mockResolvedValueOnce(ok(['Speedrunner'], 'spee'));
    render('sp');
    await wait(250);
    render('spee');
    await wait(250);
    await act(async () => answerOld(ok(['Sports'])));
    expect(out.view).toEqual({ labels: ['Speedrunner'], typed: 'spee', current: true, failed: false });
  });

  it('keeps the last answer drawn while newer text is asked', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(ok(['Speedrun'])).mockImplementationOnce(() => new Promise(() => {}));
    render('spe');
    await wait(250);
    render('spee');
    expect(out.view).toEqual({ labels: ['Speedrun'], typed: 'spee', current: false, failed: false });
  });

  it('retries a failed read once for the same text, never twice', async () => {
    // Fails without the retry step: a failed read showed nothing, or polled.
    vi.mocked(invoke).mockResolvedValue(failedRead('spee'));
    render('spee');
    await wait(250);
    expect(calls()).toHaveLength(1);
    expect(out.view?.current).toBe(false);
    await wait(1500);
    await wait(0);
    expect(calls()).toHaveLength(2);
    expect(out.view).toEqual({ labels: [], typed: 'spee', current: true, failed: true });
    await wait(10000);
    expect(calls()).toHaveLength(2);
  });

  it('draws a rejected ask as failed, with no labels and no offer', async () => {
    // Fails without the catch branch: a broken IPC left the box waiting forever.
    vi.mocked(invoke).mockRejectedValue(new Error('ipc'));
    render('spee');
    await wait(250);
    expect(out.view).toEqual({ labels: [], typed: null, current: true, failed: true });
  });
});
