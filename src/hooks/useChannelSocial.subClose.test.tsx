// @vitest-environment happy-dom
// Run with: npm test
//
// The subscribe page closes itself when your sub shows up in chat. Rust hands
// the page every Twitch USERNOTICE already parsed, and the chat store announces
// a sub as `provider-activity-detected`; the hook listened only for the raw-line
// event, which fires just when a notice fails to parse, so the page stayed open.

import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(() => Promise.resolve(() => {})) }));

const app = vi.hoisted(() => ({ currentUser: { login: 'Viewer' }, currentStream: null, addToast: vi.fn() }));
vi.mock('../stores/AppStore', () => ({
  useAppStore: Object.assign((select: (s: typeof app) => unknown) => select(app), {
    getState: () => app,
  }),
}));
vi.mock('../stores/chatConnectionStore', () => ({
  useChatConnectionStore: Object.assign((select: (s: { revision: number }) => unknown) => select({ revision: 0 }), {
    getState: () => ({ channels: new Map() }),
  }),
}));
vi.mock('../stores/channelStateStore', async (importOriginal) => {
  const real = await importOriginal<typeof import('../stores/channelStateStore')>();
  return { ...real, useChannelState: () => null };
});

import { invoke } from '@tauri-apps/api/core';
import { stopOwnSubWatch } from '../utils/ownSubWatch';
import { useChannelSocial } from './useChannelSocial';

const invokeMock = vi.mocked(invoke);
let subscribe: (() => Promise<void>) | null = null;

function Probe() {
  const s = useChannelSocial({ provider: 'twitch', userId: '71092938', userLogin: 'xqc', userName: 'xQc' });
  useEffect(() => {
    subscribe = s.handleSubscribeClick;
  });
  return null;
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  invokeMock.mockReset();
  invokeMock.mockImplementation(async (cmd: string) => (cmd === 'open_subscribe_window' ? 'subscribe-xqc-1' : null));
  app.addToast.mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Probe />));
});

afterEach(() => {
  stopOwnSubWatch('xqc');
  act(() => root.unmount());
  host.remove();
});

const announce = (detail: Record<string, string>) =>
  act(async () => {
    window.dispatchEvent(new CustomEvent('provider-activity-detected', { detail }));
    await Promise.resolve();
  });

const closedWith = () => invokeMock.mock.calls.filter(([cmd]) => cmd === 'close_login_overlay').map(([, args]) => args);

describe('the subscribe page closes on your own sub', () => {
  it('your sub notice in this chat thanks you and puts the page away', async () => {
    await act(async () => {
      await subscribe?.();
    });
    await announce({ provider: 'twitch', channelKey: 'twitch:xqc', msgId: 'sub', username: 'viewer' });
    expect(closedWith()).toEqual([{ label: 'subscribe-xqc-1' }]);
    expect(app.addToast).toHaveBeenCalledTimes(1);
  });

  it("someone else's sub, or a sub in another chat, leaves it open", async () => {
    await act(async () => {
      await subscribe?.();
    });
    await announce({ provider: 'twitch', channelKey: 'twitch:xqc', msgId: 'sub', username: 'someone' });
    await announce({ provider: 'twitch', channelKey: 'twitch:other', msgId: 'sub', username: 'viewer' });
    await announce({ provider: 'twitch', channelKey: 'twitch:xqc', msgId: 'raid', username: 'viewer' });
    expect(closedWith()).toEqual([]);
  });

  it('with no subscribe page open, a sub notice closes nothing', async () => {
    await announce({ provider: 'twitch', channelKey: 'twitch:xqc', msgId: 'resub', username: 'viewer' });
    expect(closedWith()).toEqual([]);
  });
});
