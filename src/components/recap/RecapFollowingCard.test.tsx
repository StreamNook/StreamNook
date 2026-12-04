// @vitest-environment happy-dom
// The Recap card on Following (X4-m10, V5-M2, V6-m5): it shows only signed
// in, opens the story, its X saves the close at once and leaves "Recap hidden."
// with Undo while the push clears the card, Undo restores it, a failed close
// puts the card back with Rust's sentence, and the row goes with an account
// change or an unmount.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Ask = { cmd: string; args: Record<string, unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void };
const h = vi.hoisted(() => ({ asks: [] as Ask[] }));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  invoke: vi.fn((cmd: string, args?: Record<string, unknown>) =>
    cmd === 'set_recap_home_card_dismissed'
      ? new Promise((resolve, reject) => h.asks.push({ cmd, args: args ?? {}, resolve, reject }))
      : Promise.resolve(undefined),
  ),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import { useAppStore } from '../../stores/AppStore';
import type { HomeSnapshotUpdate, TwitchUser } from '../../types';
import RecapFollowingCard from './RecapFollowingCard';

const user = (id: string): TwitchUser => ({ access_token: 't', username: id, user_id: id });
const theCard = { year: 2026, hours_text: '1,234 hours watched' };

let root: Root;
let host: HTMLElement;

const text = () => host.textContent ?? '';
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;
const push = (rev: number, card: typeof theCard | null) =>
  act(() => useAppStore.getState().applyHomeUpdate({ section: 'recap', rev, card } as HomeSnapshotUpdate));

beforeEach(() => {
  h.asks = [];
  document.body.innerHTML = '<div id="app"></div>';
  host = document.getElementById('app')!;
  root = createRoot(host);
  useAppStore.setState({
    isAuthenticated: true,
    currentUser: user('u1'),
    recapHomeCard: theCard,
    recapRev: 1,
    recapStory: null,
    isTheaterMode: false,
  });
  act(() => root.render(<RecapFollowingCard />));
});

afterEach(() => {
  act(() => root.unmount());
});

describe('RecapFollowingCard', () => {
  it('shows nothing signed out', () => {
    act(() => useAppStore.setState({ isAuthenticated: false, currentUser: null }));
    expect(text()).toBe('');
  });

  it("shows the year and Rust's hours, and opens the story", () => {
    expect(text()).toContain('Your 2026 Recap is here');
    expect(text()).toContain('1,234 hours watched');
    act(() => button('Open Recap').click());
    expect(useAppStore.getState().recapStory).toEqual({ year: 2026 });
  });

  it('X saves the close at once and shows "Recap hidden. Undo" while the push clears the card; Undo restores', async () => {
    act(() => button('Hide Recap').click());
    expect(h.asks.map((a) => a.args)).toEqual([{ year: 2026, dismissed: true }]);
    expect(text()).toContain('Recap hidden.');
    await act(async () => h.asks[0].resolve(undefined));
    push(2, null);
    expect(text()).toContain('Recap hidden.');
    act(() => button('Undo').click());
    expect(h.asks[1].args).toEqual({ year: 2026, dismissed: false });
    await act(async () => h.asks[1].resolve(undefined));
    expect(text()).not.toContain('Recap hidden.');
    push(3, theCard);
    expect(text()).toContain('Your 2026 Recap is here');
  });

  it("a failed close puts the card back with Rust's sentence", async () => {
    act(() => button('Hide Recap').click());
    await act(async () => h.asks[0].reject('Sign in to Twitch first.'));
    expect(text()).toContain('Your 2026 Recap is here');
    expect(text()).toContain('Sign in to Twitch first.');
    expect(text()).not.toContain('Recap hidden.');
  });

  it('an account change clears the row (V6-m5)', async () => {
    act(() => button('Hide Recap').click());
    await act(async () => h.asks[0].resolve(undefined));
    push(2, null);
    act(() => useAppStore.setState({ currentUser: user('u2') }));
    expect(text()).not.toContain('Recap hidden.');
  });

  it('leaving Following clears the row', async () => {
    act(() => button('Hide Recap').click());
    await act(async () => h.asks[0].resolve(undefined));
    push(2, null);
    act(() => root.render(<></>));
    act(() => root.render(<RecapFollowingCard />));
    expect(text()).toBe('');
  });
});
