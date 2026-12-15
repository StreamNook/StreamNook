// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === 'match_emote_tokens') return { rows: [], counts: {} };
    if (cmd === 'get_home_snapshot') {
      return {
        followed_live_at: null,
        offline_at: null,
        recommended_at: null,
        hype_at: null,
        streaks_at: null,
        drops_at: null,
        continue_watching_at: null,
        unified_discover_at: null,
      };
    }
    return null;
  }),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: true,
  IS_ANDROID: true,
}));
vi.mock('../services/moderation', () => ({ holdChatRow: vi.fn(), moderateWithToast: vi.fn(async () => {}) }));
vi.mock('../utils/logger', () => ({ Logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('./ui/haptics', () => ({
  hapticCommit: vi.fn(),
  hapticDestructive: vi.fn(),
  hapticStep: vi.fn(),
  hapticTick: vi.fn(),
}));
vi.mock('./nativeInsets', () => ({
  readInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0, gestureLeft: 0, gestureRight: 0, gestureTop: 0, gestureBottom: 0 }),
}));
vi.mock('../themes', () => ({ isThemeDark: () => true }));
vi.mock('./player/liveVideo', () => ({ getLiveVideo: () => null, holdLiveAudio: () => () => {} }));
vi.mock('./player/viewerPause', () => ({ noteViewerPause: vi.fn() }));
vi.mock('./nativeBridge', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  shareText: vi.fn(),
}));
vi.mock('../utils/openExternal', () => ({ openExternal: vi.fn() }));
vi.mock('../stores/clipSessionStore', async () => {
  const { create } = await import('zustand');
  const useClipSessionStore = create<{ state: { rev: number; view: unknown; finishing: number } }>(() => ({
    state: { rev: 0, view: null, finishing: 0 },
  }));
  return {
    useClipSessionStore,
    initClipSession: vi.fn(async () => {}),
    refreshClipSession: vi.fn(async () => {}),
    closeClip: vi.fn(async () => {}),
    finishClip: vi.fn(async () => {}),
    sendClipDraft: vi.fn(async () => 1),
  };
});

import { MobileSheet } from './ui/MobileSheet';
import { PullToRefresh } from './ui/PullToRefresh';
import { SwipeModerator, type SwipeTarget, type TouchSlider } from './chat/SwipeModerator';
import { capRoomDrafts } from './chat/chatDrafts';
import { MobileClipEditor } from './watch/MobileClipEditor';
import { useClipSessionStore, sendClipDraft } from '../stores/clipSessionStore';
import { useMobileNavStore } from './navStore';

const navInitial = useMobileNavStore.getState();
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.skipAnimations = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useMobileNavStore.setState(navInitial, true);
  useClipSessionStore.setState({ state: { rev: 0, view: null, finishing: 0 } });
  MotionGlobalConfig.skipAnimations = false;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function sheetDragWrap(): HTMLElement {
  return document.body.querySelector('[role="dialog"] > .pointer-events-none') as HTMLElement;
}

function sheetHandle(): HTMLElement {
  const pill = document.body.querySelector('[role="dialog"] .w-9.h-1') as HTMLElement;
  return pill.parentElement as HTMLElement;
}

describe('Mobile 100x real interaction behavior', () => {
  it('MobileSheet resets drag offset when reopened while exit animation is still mounted', async () => {
    MotionGlobalConfig.skipAnimations = false;
    vi.spyOn(HTMLElement.prototype, 'animate').mockImplementation(
      () =>
        ({
          cancel: vi.fn(),
          finish: vi.fn(),
          play: vi.fn(),
          pause: vi.fn(),
          finished: Promise.resolve(),
        }) as unknown as Animation,
    );
    let closeCount = 0;
    const renderSheet = (open: boolean) =>
      root.render(
        <MobileSheet open={open} onClose={() => { closeCount += 1; }}>
          <div>Body</div>
        </MobileSheet>,
      );

    await act(async () => {
      renderSheet(true);
    });

    const handle = sheetHandle();
    const wrap = sheetDragWrap();
    act(() => {
      handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientY: 100 }));
      handle.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientY: 250 }));
    });
    expect(wrap.style.transform).toBe('translate3d(0, 150px, 0)');

    act(() => {
      handle.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientY: 250 }));
    });
    expect(closeCount).toBe(1);

    // Trigger close and reopen immediately while AnimatePresence exit is in flight.
    await act(async () => {
      renderSheet(false);
    });
    await act(async () => {
      renderSheet(true);
    });

    expect(sheetDragWrap().style.transform).toBe('');
  });

  it('MobileSheet springs back cleanly when onClose keeps open or pointercancel fires', async () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    await act(async () => {
      root.render(
        <MobileSheet open onClose={onClose}>
          <div>Body</div>
        </MobileSheet>,
      );
    });

    const handle = sheetHandle();
    const wrap = sheetDragWrap();

    // Pointer cancel mid-drag must restore transform without calling onClose.
    act(() => {
      handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, clientY: 100 }));
      handle.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2, clientY: 240 }));
    });
    expect(wrap.style.transform).toBe('translate3d(0, 140px, 0)');
    act(() => {
      handle.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 2, clientY: 240 }));
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(wrap.style.transform).toBe('');

    // Drag past threshold when parent declines / delays closing -> 180ms guard restores position.
    act(() => {
      handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3, clientY: 100 }));
      handle.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 3, clientY: 250 }));
      handle.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 3, clientY: 250 }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(wrap.style.transform).toBe('');
  });

  it('PullToRefresh ignores touchcancel after arming and animates indicator via translate3d', async () => {
    const onRefresh = vi.fn(async () => {});
    let scrollerEl: HTMLDivElement | null = null;
    await act(async () => {
      root.render(
        <PullToRefresh onRefresh={onRefresh} scrollerRef={{ get current() { return scrollerEl; }, set current(v) { scrollerEl = v; } }}>
          <div>Row</div>
        </PullToRefresh>,
      );
    });

    const scroller = scrollerEl!;
    const fireTouch = (type: string, y: number) => {
      const ev = Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
        touches: [{ clientX: 50, clientY: y }],
      });
      act(() => {
        scroller.dispatchEvent(ev);
      });
    };

    fireTouch('touchstart', 0);
    fireTouch('touchmove', 140);
    expect(scroller.style.transform).toBe('translateY(70px)');
    const indicator = host.querySelector('div[style*="translate3d"]') as HTMLElement | null;
    expect(indicator).not.toBeNull();
    expect(indicator!.style.top).toBe('-30px');
    expect(indicator!.style.transform).toContain('translate3d(-50%, 54px, 0)');

    // touchcancel must reset without firing onRefresh.
    fireTouch('touchcancel', 140);
    expect(onRefresh).not.toHaveBeenCalled();
    expect(scroller.style.transform).toBe('');

    // Normal touchend past arm threshold invokes onRefresh once.
    fireTouch('touchstart', 0);
    fireTouch('touchmove', 140);
    fireTouch('touchend', 140);
    await act(async () => {});
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('SwipeModerator positions chip and wash with compositor transforms instead of layout offsets', async () => {
    const slider: TouchSlider = {
      enabled: true,
      style: 'preview',
      steps: [
        { action: 'delete', seconds: null, label: 'Delete', chip: 'Delete message', tone: null },
        { action: 'timeout', seconds: 60, label: '1m', chip: 'Time out 1m', tone: 0 },
      ],
      dead: 72,
      spacing: 34,
      starts: [72, 106],
      end: 180,
      ban_dwell_ms: 350,
      ban_still: 10,
      hysteresis: 4,
      leash: 120,
      engage: 10,
      cancel_words: 'Cancel',
      hold_ban_words: 'Hold',
      nudge_words: 'Swipe',
      start: 0,
      flipped: false,
      quick_seconds: 60,
    };

    function Harness() {
      const listRef = useRef<HTMLDivElement>(null);
      const pauseRatioRef = useRef<() => number | undefined>(() => undefined);
      return (
        <div ref={listRef} data-list style={{ position: 'relative', width: 320, height: 200 }}>
          <div data-message-id="m1" style={{ width: 320, height: 40 }}>
            <span data-mod-body>hello</span>
          </div>
          <SwipeModerator
            listRef={listRef}
            modEnabled
            replyEnabled={false}
            flipped={false}
            broadcasterId="1"
            targetFor={() => ({ userId: '9', name: 'viewer' } as unknown as SwipeTarget)}
            replyFor={() => null}
            sliderFor={async () => slider}
            fanArmed={() => false}
            cancelHold={() => {}}
            onDone={() => {}}
            onReply={() => {}}
            pauseRatioRef={pauseRatioRef}
          />
        </div>
      );
    }

    await act(async () => {
      root.render(<Harness />);
    });

    const row = host.querySelector('[data-message-id="m1"]') as HTMLElement;
    const list = host.querySelector('[data-list]') as HTMLElement;
    row.getBoundingClientRect = () => new DOMRect(0, 20, 320, 40);
    list.getBoundingClientRect = () => new DOMRect(0, 0, 320, 200);

    act(() => {
      row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: 20, clientY: 40 }));
    });
    await act(async () => {});
    act(() => {
      row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: 110, clientY: 40 }));
    });

    const overlay = list.querySelector('[aria-live="polite"]') as HTMLElement | null;
    expect(overlay).not.toBeNull();
    const wash = overlay!.querySelector('.inset-x-0.inset-y-0') as HTMLElement | null;
    const chip = overlay!.querySelector('.rounded-full.border') as HTMLElement | null;
    expect(wash!.style.transform).toContain('scaleX(');
    expect(chip!.style.left).toBe('0px');
    expect(chip!.style.transform).toContain('translate3d(');
  });

  it('MobileClipEditor flushes pending rAF draft on fast lift and cancels frame on unmount', async () => {
    const queued = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      const id = nextId++;
      queued.set(id, cb);
      return id;
    });
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id: number) => {
      queued.delete(id);
    });

    useClipSessionStore.setState({
      state: {
        rev: 1,
        finishing: 0,
        view: {
          id: 42,
          phase: 'editing',
          channelId: '1',
          login: 'streamer',
          channelName: 'Streamer',
          source: 'live',
          previewUrl: 'https://example.com/preview.mp4',
          windowSeconds: 60,
          start: 10,
          end: 30,
          minSeconds: 5,
          maxSeconds: 60,
          title: 'Clip title',
          titleSeq: 1,
          restartable: false,
        },
      },
    });

    await act(async () => {
      root.render(<MobileClipEditor />);
    });

    const track = document.body.querySelector('.sn-clip-track') as HTMLElement;
    expect(track).not.toBeNull();
    track.getBoundingClientRect = () => new DOMRect(0, 0, 300, 48);

    // Grip near start (10/60 * 300 = 50px). Move before rAF runs, then lift -> cancels rAF & flushes draft.
    act(() => {
      track.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 50 }));
      window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 75 }));
    });
    expect(queued.size).toBe(1);
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: 75 }));
    });
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendClipDraft)).toHaveBeenCalledTimes(1);

    // Start another drag with a pending rAF and unmount -> cleanup cancels the queued rAF cleanly.
    act(() => {
      track.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, clientX: 75 }));
      window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2, clientX: 100 }));
    });
    expect(queued.size).toBe(1);
    act(() => {
      root.unmount();
    });
    expect(cancelSpy).toHaveBeenCalledTimes(2);
    expect(queued.size).toBe(0);
    // Re-create root for afterEach cleanly.
    root = createRoot(host);
  });

  it('capRoomDrafts enforces 32-room hard cap while retaining active keepKey', () => {
    const drafts: Record<string, { text: string }> = {};
    for (let i = 0; i < 40; i++) {
      drafts[`twitch:room${i}`] = { text: `draft-${i}` };
    }
    capRoomDrafts(drafts, 'twitch:room0');
    const keys = Object.keys(drafts);
    expect(keys.length).toBe(32);
    expect(drafts['twitch:room0']).toEqual({ text: 'draft-0' });
    expect(drafts['twitch:room1']).toBeUndefined();
    expect(drafts['twitch:room39']).toEqual({ text: 'draft-39' });
  });
});
