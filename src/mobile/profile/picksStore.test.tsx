// @vitest-environment happy-dom
// SN-296: the phones' You header follows a badge order change made in any
// window. On `badge-order-changed` it takes the saved header (Rust re-ranks
// it on read, with no network); with none saved for the account it reads the
// header fresh. The listener goes away with the hook.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Handler = (event: { payload: unknown }) => void;
const bus = vi.hoisted(() => ({ handlers: new Map<string, Handler>(), unlistened: [] as string[] }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, handler: Handler) => {
    bus.handlers.set(name, handler);
    return () => {
      bus.unlistened.push(name);
    };
  }),
  emit: vi.fn(async () => {}),
}));
vi.mock('../../utils/platform', () => ({
  IS_MOBILE: true,
  IS_ANDROID: true,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));
vi.mock('../../services/identityService', () => ({ subscribeResolvedIdentity: () => () => {} }));
vi.mock('../cosmetics/sevenTvConnect', () => ({
  connectSevenTv: vi.fn(async () => false),
  getSevenTvStatus: vi.fn(async () => ({ is_authenticated: false, user_id: null })),
}));

import { invoke } from '@tauri-apps/api/core';
import { usePicksStore, useOwnPicks, type PicksUser } from './picksStore';
import type { OwnIdentityView } from '../../types/profileView';

const USER: PicksUser = { userId: '100', login: 'me', displayName: 'Me' };
const FRESH = { badges: [{ id: 'fresh' }] } as unknown as OwnIdentityView;
const RERANKED = { badges: [{ id: 'reranked' }] } as unknown as OwnIdentityView;

/** Answers per command; `cached` is what `own_identity_header_cached` answers. */
function answer(cached: OwnIdentityView | null) {
  vi.mocked(invoke).mockImplementation(async (cmd: string) => {
    if (cmd === 'own_identity_header_cached') return cached;
    if (cmd === 'own_identity_header') return FRESH;
    return null;
  });
}

const flush = () => act(async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
});

function Probe() {
  useOwnPicks(USER);
  return null;
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  bus.handlers.clear();
  bus.unlistened.length = 0;
  vi.mocked(invoke).mockReset();
  usePicksStore.setState({ userId: null, identity: null, identityFresh: false });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const calls = (cmd: string) => vi.mocked(invoke).mock.calls.filter(([name]) => name === cmd);

describe('useOwnPicks and the badge order', () => {
  // Fails without the change: useOwnPicks listens only for sn-registry-changed.
  it('takes the saved, re-ranked header on badge-order-changed, with no fresh read', async () => {
    answer(null);
    act(() => root.render(<Probe />));
    await flush();
    expect(usePicksStore.getState().identity).toBe(FRESH);
    answer(RERANKED);
    vi.mocked(invoke).mockClear();
    bus.handlers.get('badge-order-changed')?.({ payload: { order: [], rev: 1 } });
    await flush();
    expect(calls('own_identity_header_cached')).toEqual([['own_identity_header_cached', { userId: '100' }]]);
    expect(calls('own_identity_header')).toHaveLength(0);
    expect(usePicksStore.getState().identity).toBe(RERANKED);
    expect(usePicksStore.getState().identityFresh).toBe(true);
  });

  // Fails without the change: nothing reads the header on an order change.
  it('reads the header fresh when none is saved for the account', async () => {
    answer(null);
    act(() => root.render(<Probe />));
    await flush();
    vi.mocked(invoke).mockClear();
    bus.handlers.get('badge-order-changed')?.({ payload: { order: [], rev: 2 } });
    await flush();
    expect(calls('own_identity_header_cached').length).toBeGreaterThan(0);
    expect(calls('own_identity_header')).toHaveLength(1);
  });

  it('stops listening when the hook goes away', async () => {
    answer(null);
    act(() => root.render(<Probe />));
    await flush();
    act(() => root.unmount());
    await flush();
    expect(bus.unlistened).toContain('badge-order-changed');
    root = createRoot(host);
  });
});
