// @vitest-environment happy-dom
// A row swipe the system takes from the finger (pointercancel: Android's edge Back gesture, or a
// pan of the browser's own) ends like a lift only for an armed reply; a mod step never runs.
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../services/moderation', () => ({ holdChatRow: vi.fn(), moderateWithToast: vi.fn(async () => {}) }));
vi.mock('../../utils/logger', () => ({ Logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('../ui/haptics', () => ({
  hapticCommit: vi.fn(),
  hapticDestructive: vi.fn(),
  hapticStep: vi.fn(),
  hapticTick: vi.fn(),
}));
vi.mock('../nativeInsets', () => ({
  readInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0, gestureLeft: 0, gestureRight: 0, gestureTop: 0, gestureBottom: 0 }),
}));
vi.mock('../../themes', () => ({ isThemeDark: () => true }));

import { moderateWithToast } from '../../services/moderation';
import { Logger } from '../../utils/logger';
import { SwipeModerator, type SwipeTarget, type TouchSlider } from './SwipeModerator';
import type { ReplyTarget } from './replySwipe';

const slider: TouchSlider = {
  enabled: true,
  style: 'preview',
  steps: [
    { action: 'delete', seconds: null, label: 'Delete', chip: 'Delete message', tone: null },
    { action: 'timeout', seconds: 60, label: '1m', chip: 'Time out 1m', tone: 0 },
    { action: 'timeout', seconds: 600, label: '10m', chip: 'Time out 10m', tone: 0.325 },
    { action: 'timeout', seconds: 3600, label: '1h', chip: 'Time out 1h', tone: 0.65 },
    { action: 'ban', seconds: null, label: 'Ban', chip: 'Ban', tone: 1 },
  ],
  dead: 72,
  spacing: 34,
  starts: [72, 106, 140, 174, 242],
  end: 293,
  ban_dwell_ms: 350,
  ban_still: 10,
  hysteresis: 4,
  leash: 120,
  engage: 10,
  cancel_words: 'Let go to cancel',
  hold_ban_words: 'Hold for Ban, let go to cancel',
  nudge_words: 'Swipe right on a message to moderate it',
  start: 0,
  flipped: false,
  quick_seconds: 60,
};

const reply: ReplyTarget = { messageId: 'm1', username: 'viewer' };
const target = { userId: '9', name: 'viewer' } as unknown as SwipeTarget;
const onReply = vi.fn();

let host: HTMLElement;
let root: Root;

function Pane({ mod }: { mod: boolean }) {
  const listRef = useRef<HTMLDivElement>(null);
  const pauseRatioRef = useRef<() => number | undefined>(() => undefined);
  return (
    <div ref={listRef} data-list>
      <div data-message-id="m1">
        <span data-mod-body>hello</span>
      </div>
      <SwipeModerator
        listRef={listRef}
        modEnabled={mod}
        replyEnabled
        flipped={false}
        broadcasterId="1"
        targetFor={() => (mod ? target : null)}
        replyFor={() => reply}
        sliderFor={async () => slider}
        fanArmed={() => false}
        cancelHold={() => {}}
        onDone={() => {}}
        onReply={onReply}
        pauseRatioRef={pauseRatioRef}
      />
    </div>
  );
}

const row = () => host.querySelector<HTMLElement>('[data-message-id="m1"]')!;

function fire(type: string, clientX: number) {
  act(() => {
    row().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX, clientY: 100 }));
  });
}

async function render(mod: boolean) {
  await act(async () => root.render(<Pane mod={mod} />));
}

/** A press that settles the core's slider before the finger moves. */
async function down(clientX: number) {
  fire('pointerdown', clientX);
  await act(async () => {});
}

beforeEach(() => {
  onReply.mockReset();
  vi.mocked(moderateWithToast).mockClear();
  vi.mocked(Logger.warn).mockClear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const logged = () => vi.mocked(Logger.warn).mock.calls.map((c) => c[1]);

describe('a reply swipe the system takes from the finger', () => {
  it('starts an armed reply once, as a lift would', async () => {
    await render(false);
    await down(300);
    fire('pointermove', 288);
    fire('pointermove', 220);
    fire('pointercancel', 220);
    expect(onReply).toHaveBeenCalledTimes(1);
    expect(onReply).toHaveBeenCalledWith(reply);
    expect(logged()).toContain('ended by cancel: started the armed reply');
  });

  it('does nothing for a reply swipe short of the arm point', async () => {
    await render(false);
    await down(300);
    fire('pointermove', 288);
    fire('pointermove', 270);
    fire('pointercancel', 270);
    expect(onReply).not.toHaveBeenCalled();
    expect(logged()).toContain('ended by cancel: cancelled');
  });

  it('does nothing for a press that never became a swipe', async () => {
    await render(false);
    await down(300);
    fire('pointercancel', 300);
    expect(onReply).not.toHaveBeenCalled();
    expect(logged().some((l) => String(l).startsWith('ended by'))).toBe(false);
  });

  it('names a lift that started the reply', async () => {
    await render(false);
    await down(300);
    fire('pointermove', 288);
    fire('pointermove', 220);
    fire('pointerup', 220);
    expect(onReply).toHaveBeenCalledTimes(1);
    expect(logged()).toContain('ended by lift: started the reply');
  });
});

describe('a mod swipe the system takes from the finger', () => {
  it('never runs the armed step', async () => {
    await render(true);
    await down(100);
    fire('pointermove', 112);
    fire('pointermove', 176);
    fire('pointercancel', 176);
    expect(moderateWithToast).not.toHaveBeenCalled();
    expect(onReply).not.toHaveBeenCalled();
    expect(logged()).toContain('ended by cancel: dropped the mod step');
  });

  it('runs the same armed step on a lift', async () => {
    await render(true);
    await down(100);
    fire('pointermove', 112);
    fire('pointermove', 176);
    fire('pointerup', 176);
    expect(moderateWithToast).toHaveBeenCalledTimes(1);
    expect(logged()).toContain('ended by lift: ran the armed step');
  });
});
