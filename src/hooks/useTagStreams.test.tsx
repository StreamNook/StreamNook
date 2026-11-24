// @vitest-environment happy-dom
// SN-298: the Tag page list asks 30 rows for its tags, retries a failed first
// page once after 3 s, then draws the failure; "Try again" re-asks without an
// automatic retry; a failed later page keeps the rows.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));

import { invoke } from '@tauri-apps/api/core';
import type { TwitchStream } from '../types';
import { useTagStreams, type TagStreams } from './useTagStreams';

const out: { s: TagStreams | null } = { s: null };
function Probe({ tags }: { tags: string[] }) {
  out.s = useTagStreams(tags);
  return null;
}

const row = (id: string) => ({ id, user_id: id, tags: ['English'] }) as unknown as TwitchStream;
const asks = () => vi.mocked(invoke).mock.calls.filter((c) => c[0] === 'get_streams_by_tags');
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(invoke).mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  out.s = null;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const mount = (tags: string[]) => act(() => root.render(<Probe key={tags.join('|')} tags={tags} />));
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('useTagStreams', () => {
  it('asks the first page with 30 rows and no cursor', async () => {
    // Fails with a page size over 30: Twitch refuses the page.
    vi.mocked(invoke).mockResolvedValue([[row('a')], 'gql:c1']);
    mount(['English']);
    await wait(0);
    expect(asks()[0]).toEqual(['get_streams_by_tags', { tags: ['English'], cursor: null, limit: 30 }]);
    expect(out.s?.list.streams.map((s) => s.id)).toEqual(['a']);
    expect(out.s?.list.hasMore).toBe(true);
  });

  it('retries a failed first page once after 3 s, then shows the failure', async () => {
    // Fails without the retry step: one hiccup drew "Couldn't load these streams" at once.
    vi.mocked(invoke).mockRejectedValue(new Error('429'));
    mount(['English']);
    await wait(0);
    expect(asks()).toHaveLength(1);
    expect(out.s?.list).toMatchObject({ loading: true, failed: false });
    await wait(2999);
    expect(asks()).toHaveLength(1);
    await wait(1);
    await wait(0);
    expect(asks()).toHaveLength(2);
    expect(out.s?.list).toMatchObject({ loading: false, failed: true });
    await wait(10000);
    expect(asks()).toHaveLength(2);
  });

  it('"Try again" re-asks at once and does not arm another automatic retry', async () => {
    vi.mocked(invoke).mockRejectedValue(new Error('429'));
    mount(['English']);
    await wait(0);
    await wait(3000);
    await wait(0);
    expect(out.s?.list.failed).toBe(true);
    act(() => out.s?.retry());
    expect(out.s?.list).toMatchObject({ loading: true, failed: false });
    await wait(0);
    expect(asks()).toHaveLength(3);
    expect(out.s?.list.failed).toBe(true);
    await wait(10000);
    expect(asks()).toHaveLength(3);
  });

  it('keeps the rows when a later page fails, and "Try again" asks that page again', async () => {
    vi.mocked(invoke).mockResolvedValueOnce([[row('a')], 'gql:c1']).mockRejectedValueOnce(new Error('429'));
    mount(['English']);
    await wait(0);
    act(() => out.s?.loadMore());
    await wait(0);
    expect(out.s?.moreFailed).toBe(true);
    expect(out.s?.list.streams.map((s) => s.id)).toEqual(['a']);
    vi.mocked(invoke).mockResolvedValueOnce([[row('b')], null]);
    act(() => out.s?.retry());
    await wait(0);
    expect(asks()[2]).toEqual(['get_streams_by_tags', { tags: ['English'], cursor: 'gql:c1', limit: 30 }]);
    expect(out.s?.list.streams.map((s) => s.id)).toEqual(['a', 'b']);
    expect(out.s?.moreFailed).toBe(false);
  });

  it('an answer for the old tags never lands on the new list', async () => {
    // Fails without the keyed list: rows for "English" drew under "Speedrun".
    let answerOld!: (v: unknown) => void;
    vi.mocked(invoke)
      .mockImplementationOnce(() => new Promise((r) => (answerOld = r)))
      .mockResolvedValueOnce([[row('new')], null]);
    mount(['English']);
    await wait(0);
    mount(['Speedrun']);
    await wait(0);
    await act(async () => answerOld([[row('old')], null]));
    expect(out.s?.list.streams.map((s) => s.id)).toEqual(['new']);
  });
});
