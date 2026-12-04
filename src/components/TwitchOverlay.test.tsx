// @vitest-environment happy-dom
// A Donate or Subscribe press in a popout raises the main window, which Rust may
// have to build again: the open it emits can land before this window listens.
// Rust keeps it (`take_pending_overlay_open`) and the overlay takes it once its
// three listeners are attached, applying it only while nothing is open. React
// StrictMode runs the effect twice in dev: the take still lands, once.
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Req {
  label: string;
  url: string;
  mode: 'panel' | 'fullbody';
  profile: string | null;
}

const rust = vi.hoisted(() => ({
  handlers: new Map<string, (e: { payload: unknown }) => void>(),
  /** Listeners Rust has attached so far. */
  attached: 0,
  /** `attached` at each take. */
  takes: [] as number[],
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({
  // Attached a moment after the call, as Tauri's listen resolves once Rust has it.
  listen: vi.fn(
    (name: string, cb: (e: { payload: unknown }) => void) =>
      new Promise((resolve) =>
        setTimeout(() => {
          rust.handlers.set(name, cb);
          rust.attached += 1;
          resolve(() => {});
        }, 0),
      ),
  ),
}));
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    onMoved: async () => () => {},
    onResized: async () => () => {},
    scaleFactor: async () => 1,
    innerPosition: async () => ({ x: 0, y: 0 }),
  }),
}));
vi.mock('../stores/AppStore', () => ({
  useAppStore: Object.assign(
    (sel: (s: { switchTwitchLoginToAnotherDevice: () => void }) => unknown) =>
      sel({ switchTwitchLoginToAnotherDevice: () => {} }),
    { getState: () => ({ addToast: () => {} }) },
  ),
}));
vi.mock('../stores/followsStore', () => ({
  useFollowsStore: { getState: () => ({ syncYouTube: async () => ({ imported: 0 }) }) },
}));
vi.mock('../utils/ownSubWatch', () => ({ settleOwnSub: () => {}, subscribePanelLogin: () => null }));
vi.mock('../utils/platform', () => ({ IS_WEBKITGTK: false }));
vi.mock('../utils/logger', () => ({ Logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} } }));

import { invoke } from '@tauri-apps/api/core';
import TwitchOverlay from './TwitchOverlay';

const donate: Req = { label: 'charity-xqc', url: 'https://www.twitch.tv/xqc/charity', mode: 'panel', profile: null };
const live: Req = { label: 'subscribe-xqc', url: 'https://www.twitch.tv/subs/xqc', mode: 'panel', profile: null };
const stale: Req = { label: 'charity-forsen', url: 'https://www.twitch.tv/forsen/charity', mode: 'panel', profile: null };

// What Rust's slot answers, one per take; an empty queue is an empty slot (a
// take always empties it, so a second take finds nothing).
let slot: Array<() => Promise<Req | null>>;
let host: HTMLElement;
let root: Root;
beforeEach(() => {
  rust.handlers.clear();
  rust.attached = 0;
  rust.takes = [];
  slot = [];
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation((async (cmd: string) => {
    if (cmd === 'take_pending_overlay_open') {
      rust.takes.push(rust.attached);
      return (slot.shift() ?? (async () => null))();
    }
    return null;
  }) as typeof invoke);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const calls = (cmd: string) =>
  vi
    .mocked(invoke)
    .mock.calls.filter(([c]) => c === cmd)
    .map(([, a]) => a as Record<string, unknown>);
const flush = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
};
const mount = () =>
  act(() =>
    root.render(
      <StrictMode>
        <TwitchOverlay />
      </StrictMode>,
    ),
  );

describe('the overlay takes an open that landed before it listened', () => {
  it('applies it once, after its three listeners, through the double effect', async () => {
    slot.push(async () => donate);
    mount();
    await flush();
    expect(rust.takes.length).toBeGreaterThan(0);
    expect(rust.takes.every((n) => n >= 3)).toBe(true);
    expect(calls('mount_twitch_overlay').map((a) => a.label)).toEqual(['charity-xqc']);
    expect(host.textContent).toContain('www.twitch.tv');
    expect(host.textContent).toContain('/xqc/charity');
  });
  // Catches [X4-m7, V7-m4]: today nothing takes a lost open, so a Donate press while main was rebuilt shows nothing.

  it('never replaces an overlay the live event already opened', async () => {
    let answer: (r: Req) => void = () => {};
    slot.push(() => new Promise<Req>((r) => (answer = r)));
    mount();
    await flush();
    // The live event delivers a newer press first.
    act(() => rust.handlers.get('twitch-overlay-open')!({ payload: live }));
    await flush();
    await act(async () => answer(stale));
    await flush();
    expect(rust.takes.length).toBeGreaterThan(0);
    expect(calls('mount_twitch_overlay').map((a) => a.label)).toEqual(['subscribe-xqc']);
    expect(calls('close_login_overlay')).toEqual([]);
    expect(host.textContent).toContain('/subs/xqc');
    expect(host.textContent).not.toContain('/forsen/charity');
  });
  // Catches [V6-m2]: a take applied as `setOverlay(req)` would close the live panel and open the stale one; today no take runs at all.

  it('draws nothing when the slot is empty', async () => {
    mount();
    await flush();
    expect(rust.takes.length).toBeGreaterThan(0);
    expect(calls('mount_twitch_overlay')).toEqual([]);
    expect(host.textContent).toBe('');
  });
  // Catches: today no take runs (the length assertion fails).
});
