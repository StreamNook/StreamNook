// @vitest-environment happy-dom
// Tests for timestamp search, mixed-provider timestamp parsing, split scroll-sync
// coordination, ref-map lifecycle safety, and ChatMessageList history-mode guard.

import { act, createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSplitScrollSyncCoordinator,
  findNearestTimestampIndex,
  pruneScrollSyncHandles,
  registerScrollSyncHandle,
  type ChatScrollSyncHandle,
} from './splitSyncScroll';
import { tsOf } from '../../hooks/useBlendedChatSource';
import ChatMessageList, { type ChatListScrollSyncApi } from '../ChatMessageList';
import type { BackendChatMessage } from '../../services/twitchChat';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../ChatMessage', () => ({
  default: ({ message }: { message: string | BackendChatMessage }) =>
    createElement('span', null, typeof message === 'string' ? message : message.content),
}));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  Channel: class {},
  convertFileSrc: (s: string) => s,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(),
}));

describe('findNearestTimestampIndex', () => {
  it('handles empty, single, boundaries, exact, middle, out-of-order, and NaN safely', () => {
    expect(findNearestTimestampIndex([], 1000)).toBe(-1);
    expect(findNearestTimestampIndex([1000, 2000], Number.NaN)).toBe(-1);
    expect(findNearestTimestampIndex([5000], 1000)).toBe(0);
    expect(findNearestTimestampIndex([1000, 2000, 3000], 500)).toBe(0);
    expect(findNearestTimestampIndex([1000, 2000, 3000], 9000)).toBe(2);
    expect(findNearestTimestampIndex([1000, 2000, 3000], 2000)).toBe(1);
    expect(findNearestTimestampIndex([1000, 2000, 3000], 1400)).toBe(0);
    expect(findNearestTimestampIndex([1000, 2000, 3000], 1600)).toBe(1);

    const jittered = [1000, 2000, 1950, 3000, 2900, 4000];
    expect(findNearestTimestampIndex(jittered, 1950)).toBe(2);
    expect(findNearestTimestampIndex(jittered, 2900)).toBe(4);
  });
});

describe('tsOf mixed timestamp parsing', () => {
  it('parses Twitch epoch-ms strings, ISO-8601 UTC strings, raw IRC tmi-sent-ts, and skips empty timestamps', () => {
    const twitchMsg = { id: 'tw-1', timestamp: '1700000000123' } as BackendChatMessage;
    expect(tsOf(twitchMsg)).toBe(1700000000123);

    const iso = '2026-12-11T12:34:56.000Z';
    const kickMsg = { id: 'k-1', timestamp: iso } as BackendChatMessage;
    expect(tsOf(kickMsg)).toBe(Date.parse(iso));

    const rawIrc = '@id=irc-1;tmi-sent-ts=1700000005000 :user!user@user.tmi.twitch.tv PRIVMSG #chan :hi';
    expect(tsOf(rawIrc)).toBe(1700000005000);

    const kickSystemRow = { id: 'k-sys', timestamp: '' } as BackendChatMessage;
    expect(tsOf(kickSystemRow)).toBe(0);

    const badTs = { id: 'bad', timestamp: 'not-a-timestamp' } as BackendChatMessage;
    expect(tsOf(badTs)).toBe(0);
  });
});

describe('createSplitScrollSyncCoordinator & handle map lifecycle', () => {
  it('propagates downward and upward history scrolls, blocks re-entrant echo loops, and fans out resume-live', () => {
    let enabled = true;
    const handles = new Map<string, ChatScrollSyncHandle>();
    const frames: Array<() => void> = [];
    const coordinator = createSplitScrollSyncCoordinator({
      isEnabled: () => enabled,
      getHandles: () => handles,
      scheduleFrame: (cb) => {
        frames.push(cb);
        return frames.length;
      },
      cancelFrame: () => {},
    });

    const callsA: Array<string | number> = [];
    const callsB: Array<string | number> = [];

    const handleA: ChatScrollSyncHandle = {
      scrollToTimestamp: (ts) => callsA.push(ts),
      scrollToLiveBottom: () => callsA.push('bottom'),
      getAnchorTimestamp: () => 2000,
      isAtBottom: () => false,
    };
    const handleB: ChatScrollSyncHandle = {
      scrollToTimestamp: (ts) => {
        callsB.push(ts);
        coordinator.onPaneScrollTimestamp('pane-b', ts, false);
      },
      scrollToLiveBottom: () => {
        callsB.push('bottom');
        coordinator.onPaneScrollTimestamp('pane-b', null, true);
      },
      getAnchorTimestamp: () => 2000,
      isAtBottom: () => false,
    };

    registerScrollSyncHandle(handles, 'pane-a', handleA);
    registerScrollSyncHandle(handles, 'pane-b', handleB);

    coordinator.onPaneScrollTimestamp('pane-a', 1500, false);
    coordinator.onPaneScrollTimestamp('pane-a', 1800, false);
    expect(frames).toHaveLength(1);
    frames.shift()!();

    expect(callsB).toEqual([1800]);
    expect(callsA).toEqual([]);

    coordinator.onPaneScrollTimestamp('pane-a', 2200, false);
    frames.shift()!();
    expect(callsB).toEqual([1800, 2200]);

    coordinator.onPaneResumeLive('pane-a');
    expect(callsB).toEqual([1800, 2200, 'bottom']);
    expect(callsA).toEqual([]);

    enabled = false;
    coordinator.onPaneScrollTimestamp('pane-a', 2500, false);
    expect(frames).toHaveLength(0);
    coordinator.dispose();
  });

  it('guards paneKey map cleanup by handle identity during pane swap and prunes removed panes', () => {
    const map = new Map<string, ChatScrollSyncHandle>();
    const oldHandle: ChatScrollSyncHandle = {
      scrollToTimestamp: vi.fn(),
      scrollToLiveBottom: vi.fn(),
      getAnchorTimestamp: () => null,
      isAtBottom: () => true,
    };
    const newHandle: ChatScrollSyncHandle = {
      scrollToTimestamp: vi.fn(),
      scrollToLiveBottom: vi.fn(),
      getAnchorTimestamp: () => null,
      isAtBottom: () => true,
    };

    registerScrollSyncHandle(map, 'leaf-1', oldHandle);
    registerScrollSyncHandle(map, 'leaf-1', newHandle);
    registerScrollSyncHandle(map, 'leaf-1', null, oldHandle);
    expect(map.get('leaf-1')).toBe(newHandle);

    registerScrollSyncHandle(map, 'leaf-2', oldHandle);
    pruneScrollSyncHandles(map, new Set(['leaf-1']));
    expect(map.has('leaf-1')).toBe(true);
    expect(map.has('leaf-2')).toBe(false);

    registerScrollSyncHandle(map, 'leaf-1', null, newHandle);
    expect(map.size).toBe(0);
  });
});

describe('ChatMessageList sync-scroll DOM contract', () => {
  let host: HTMLDivElement;
  let root: Root;
  let resizeCallbacks: Array<() => void> = [];
  const origResizeObserver = globalThis.ResizeObserver;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    resizeCallbacks = [];
    globalThis.ResizeObserver = class {
      private cb: () => void;
      constructor(cb: ResizeObserverCallback) {
        this.cb = () => cb([], this as unknown as ResizeObserver);
      }
      observe() {
        resizeCallbacks.push(this.cb);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    globalThis.ResizeObserver = origResizeObserver;
  });

  it('stamps data-msg-ts only on rendered timestamped rows, keeps history scroll off bottom on ResizeObserver, and emits bidirectional scroll updates', () => {
    const scrollSyncRef = createRef<ChatListScrollSyncApi | null>();
    const onUserScrollTimestamp = vi.fn();
    const messages: BackendChatMessage[] = [
      { id: 'm1', username: 'a', content: 'one', timestamp: '1000', user_id: '1' } as BackendChatMessage,
      { id: 'm-hidden', username: 'b', content: 'hidden', timestamp: '1500', user_id: '2' } as BackendChatMessage,
      { id: 'm-empty', username: 'c', content: 'sys', timestamp: '', user_id: '3' } as BackendChatMessage,
      { id: 'm2', username: 'd', content: 'two', timestamp: '2000', user_id: '4' } as BackendChatMessage,
      { id: 'm3', username: 'e', content: 'three', timestamp: '3000', user_id: '5' } as BackendChatMessage,
    ];

    act(() => {
      root.render(
        createElement(ChatMessageList, {
          messages,
          renderToken: 1,
          isPaused: false,
          onScroll: vi.fn(),
          onUsernameClick: vi.fn(),
          onReplyClick: vi.fn(),
          onEmoteRightClick: vi.fn(),
          onUsernameRightClick: vi.fn(),
          onBadgeClick: vi.fn(),
          highlightedMessageId: null,
          hiddenMessageIds: new Set<string>(['m-hidden']),
          deletedMessageIds: new Set<string>(),
          clearedUserContexts: new Map(),
          emotes: null,
          getMessageId: (m: string | BackendChatMessage) => (typeof m === 'string' ? null : m.id),
          scrollSyncRef,
          onUserScrollTimestamp,
        }),
      );
    });

    const rows = Array.from(host.querySelectorAll<HTMLElement>('.chat-message-row'));
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.getAttribute('data-msg-ts'))).toEqual(['1000', null, '2000', '3000']);

    const scroller = host.querySelector<HTMLDivElement>('.overflow-y-auto')!;
    Object.defineProperty(scroller, 'clientHeight', { value: 200, configurable: true });
    Object.defineProperty(scroller, 'scrollHeight', { value: 1200, configurable: true });
    rows.forEach((row, idx) => {
      Object.defineProperty(row, 'offsetTop', { value: idx * 250, configurable: true });
      Object.defineProperty(row, 'offsetHeight', { value: 40, configurable: true });
    });

    act(() => {
      scrollSyncRef.current?.scrollToTimestamp(2000);
    });
    const historyTop = scroller.scrollTop;
    expect(historyTop).toBeGreaterThan(0);
    expect(historyTop).toBeLessThan(1000);

    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(onUserScrollTimestamp).not.toHaveBeenCalled();

    act(() => {
      scroller.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
    });
    act(() => {
      for (const cb of resizeCallbacks) cb();
    });
    expect(scroller.scrollTop).toBe(historyTop);

    scroller.scrollTop = 650;
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(onUserScrollTimestamp).toHaveBeenCalledWith(3000, false);

    onUserScrollTimestamp.mockClear();
    scroller.scrollTop = 990;
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(onUserScrollTimestamp).toHaveBeenCalledWith(null, true);
  });
});
