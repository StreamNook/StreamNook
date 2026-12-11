// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendChatMessage } from '../services/twitchChat';
import { HELD_SLACK_PX, STILL_MS, heldRowMoved } from './chat/modPress';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const resolveMock = vi.fn(async (_id?: string, _allow?: boolean) => null);
vi.mock('../stores/automodStore', () => ({
  useAutomodStore: {
    getState: () => ({ resolve: (id: string, allow: boolean) => resolveMock(id, allow) }),
  },
}));

vi.mock('../stores/AppStore', () => ({
  useAppStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) =>
      selector({
        settings: { chat_design: {}, chat_input: {} },
        currentUser: null,
      }),
    {
      getState: () => ({ settings: { chat_design: {}, chat_input: {} }, currentUser: null }),
      subscribe: () => () => {},
    },
  ),
}));

vi.mock('../stores/chatUserStore', () => ({
  useChatUserStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) => selector({ users: new Map() }),
    { getState: () => ({ users: new Map() }) },
  ),
}));

vi.mock('../utils/streamerMode', () => ({ useStreamerMode: () => false }));
vi.mock('../hooks/useHoverPause', () => ({
  useHoverPauseConfig: () => ({ mode: 'off', delayMs: 0, edgePx: 0 }),
  useHoverPauseInput: () => {},
}));
vi.mock('../services/moderation', () => ({
  holdChatRow: vi.fn(),
  moderateWithToast: vi.fn(async () => {}),
  PICKER_EVENT: 'sn:picker',
  ROW_HOLD_EVENT: 'sn:row-hold',
  useLineConfig: () => ({ show: 'off', buttons: [] }),
  useModSliderSteps: () => [],
  useSliderConfig: () => ({ enabled: false }),
}));
vi.mock('./chat/lineArt', () => ({
  bindLineStrips: () => () => {},
  bindLineWheel: () => () => {},
  useLineArt: () => {},
  useLineButtons: () => ({ buttons: null, nudge: () => {}, reset: () => {}, around: null }),
}));
vi.mock('../utils/offscreenPause', () => ({ observeOffscreen: () => () => {} }));
vi.mock('../utils/releaseImages', () => ({ releaseRowImagesOnUnmount: () => () => {} }));

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof MockResizeObserver }).ResizeObserver = MockResizeObserver;

import ChatMessageList from './ChatMessageList';

function makeHeldMessage(id = 'held-1'): BackendChatMessage {
  return {
    id,
    username: 'chatter',
    display_name: 'Chatter',
    user_id: 'u-42',
    content: 'held text',
    color: '#ffffff',
    badges: [],
    tags: { id },
    timestamp: String(Date.now()),
    segments: [],
    automodHeld: {
      held: {
        message_id: id,
        user_id: 'u-42',
        user_login: 'chatter',
        user_name: 'Chatter',
        text: 'held text',
        label: 'Held by AutoMod',
        category: null,
        level: null,
        expires_at_ms: Date.now() + 60_000,
      },
      line: null,
      by: null,
    },
  } as unknown as BackendChatMessage;
}

function makePointerEvent(type: string, pointerType: string): Event {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'pointerType', { value: pointerType });
  Object.defineProperty(ev, 'button', { value: 0 });
  return ev;
}

describe('heldRowMoved helper', () => {
  it('allows slack up to 12px and flags larger shifts', () => {
    expect(HELD_SLACK_PX).toBe(12);
    expect(heldRowMoved(100, 112)).toBe(false);
    expect(heldRowMoved(100, 88)).toBe(false);
    expect(heldRowMoved(100, 112.1)).toBe(true);
    expect(heldRowMoved(100, 87.9)).toBe(true);
  });
});

describe('ChatMessageList touch held-row guard', () => {
  let host: HTMLDivElement;
  let root: Root;
  let nowMs: number;
  let perfSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    nowMs = 1000;
    perfSpy = vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    resolveMock.mockClear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    perfSpy.mockRestore();
  });

  function renderList(props: {
    messages: BackendChatMessage[];
    isPaused: boolean;
    isModerator?: boolean;
    onPauseIntent?: (opts?: { deliberate?: boolean; unseen?: number }) => void;
    onHeldRowMoved?: () => void;
    renderToken?: number;
  }) {
    act(() => {
      root.render(
        <ChatMessageList
          messages={props.messages}
          renderToken={props.renderToken ?? 1}
          isPaused={props.isPaused}
          isModerator={props.isModerator}
          onScroll={() => {}}
          onPauseIntent={props.onPauseIntent}
          onHeldRowMoved={props.onHeldRowMoved}
          onUsernameClick={() => {}}
          onReplyClick={() => {}}
          onEmoteRightClick={() => {}}
          onUsernameRightClick={() => {}}
          onBadgeClick={() => {}}
          highlightedMessageId={null}
          deletedMessageIds={new Set()}
          clearedUserContexts={new Map()}
          emotes={null}
          getMessageId={(m) => (typeof m === 'string' ? null : m.id)}
        />,
      );
    });
  }

  function mockBoxTop(top: number) {
    const box = host.querySelector('[data-mod-act]') as HTMLElement;
    expect(box).toBeTruthy();
    box.getBoundingClientRect = () =>
      ({ top, bottom: top + 34, left: 0, right: 300, width: 300, height: 34, x: 0, y: top, toJSON: () => {} }) as DOMRect;
    return box;
  }

  it('pauses deliberately and blocks synthesized click even when isPaused flips true mid-tap, then allows Tap 2', () => {
    const msg = makeHeldMessage('held-move');
    const onPauseIntent = vi.fn();
    const onHeldRowMoved = vi.fn();

    renderList({ messages: [msg], isPaused: false, onPauseIntent, onHeldRowMoved, renderToken: 1 });
    mockBoxTop(200);

    nowMs = 1500;
    mockBoxTop(230);

    const allowBtn = Array.from(host.querySelectorAll('[data-mod-act] button')).find((b) => b.textContent === 'Allow') as HTMLButtonElement;
    expect(allowBtn).toBeTruthy();

    act(() => {
      allowBtn.dispatchEvent(makePointerEvent('pointerdown', 'touch'));
    });
    expect(onPauseIntent).toHaveBeenCalledWith({ deliberate: true });
    expect(onHeldRowMoved).toHaveBeenCalledTimes(1);

    renderList({ messages: [msg], isPaused: true, onPauseIntent, onHeldRowMoved, renderToken: 2 });

    act(() => {
      allowBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(resolveMock).not.toHaveBeenCalled();

    nowMs = 1550;
    act(() => {
      allowBtn.dispatchEvent(makePointerEvent('pointerdown', 'touch'));
      allowBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(resolveMock).toHaveBeenCalledTimes(1);
    expect(resolveMock).toHaveBeenCalledWith('held-move', true);
  });

  it('clears blockedControl on pointercancel and lets an unpaused-idle row settle after STILL_MS', () => {
    const msg = makeHeldMessage('held-settle');
    const onPauseIntent = vi.fn();
    const onHeldRowMoved = vi.fn();

    renderList({ messages: [msg], isPaused: false, onPauseIntent, onHeldRowMoved });
    mockBoxTop(160);

    const denyBtn = Array.from(host.querySelectorAll('[data-mod-act] button')).find((b) => b.textContent === 'Deny') as HTMLButtonElement;

    nowMs = 1100;
    act(() => {
      denyBtn.dispatchEvent(makePointerEvent('pointerdown', 'touch'));
    });
    expect(onHeldRowMoved).toHaveBeenCalledTimes(1);

    act(() => {
      denyBtn.dispatchEvent(makePointerEvent('pointercancel', 'touch'));
    });

    nowMs = 1100 + STILL_MS + 10;
    act(() => {
      denyBtn.dispatchEvent(makePointerEvent('pointerdown', 'touch'));
      denyBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(resolveMock).toHaveBeenCalledTimes(1);
    expect(resolveMock).toHaveBeenCalledWith('held-settle', false);
  });

  it('allows Tap 1 on an unpaused row once it has sat still for STILL_MS', () => {
    const msg = makeHeldMessage('held-idle');
    const onHeldRowMoved = vi.fn();

    renderList({ messages: [msg], isPaused: false, onHeldRowMoved });
    mockBoxTop(220);
    const scroller = host.querySelector('[data-mod-act]')!.closest('[tabindex]') as HTMLElement;
    expect(scroller).toBeTruthy();
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });

    nowMs = 1000 + STILL_MS + 5;
    const allowBtn = Array.from(host.querySelectorAll('[data-mod-act] button')).find((b) => b.textContent === 'Allow') as HTMLButtonElement;
    act(() => {
      allowBtn.dispatchEvent(makePointerEvent('pointerdown', 'touch'));
      allowBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(onHeldRowMoved).not.toHaveBeenCalled();
    expect(resolveMock).toHaveBeenCalledWith('held-idle', true);
  });

  it('does not activate touch held-row guard when isModerator is true', () => {
    const msg = makeHeldMessage('held-desktop');
    const onHeldRowMoved = vi.fn();

    renderList({ messages: [msg], isPaused: false, isModerator: true, onHeldRowMoved });
    mockBoxTop(100);
    nowMs = 1050;
    mockBoxTop(150);

    const allowBtn = Array.from(host.querySelectorAll('[data-mod-act] button')).find((b) => b.textContent === 'Allow') as HTMLButtonElement;
    act(() => {
      allowBtn.dispatchEvent(makePointerEvent('pointerdown', 'touch'));
    });
    expect(onHeldRowMoved).not.toHaveBeenCalled();
  });
});
