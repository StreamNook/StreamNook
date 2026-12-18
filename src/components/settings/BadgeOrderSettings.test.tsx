// @vitest-environment happy-dom
//
// Settings > Chat > Badge order (SN-296): the rows, the service switches, the
// reset arrow, the module-level editor state across a remount, and the live
// preview line. framer-motion's Reorder is replaced by plain divs (happy-dom
// has no layout); `motion` stays real for the preview's badge glide.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The store loads settings at import, so invoke answers from the start.
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({ getCurrentWebviewWindow: () => ({ label: 'main' }) }));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));
vi.mock('framer-motion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('framer-motion')>();
  const React = await import('react');
  function Group(props: Record<string, unknown>) {
    return React.createElement('div', { role: props.role as string }, props.children as React.ReactNode);
  }
  const Item = React.forwardRef<HTMLDivElement, Record<string, unknown>>(function Item(props, ref) {
    return React.createElement(
      'div',
      { ref, className: props.className as string, 'data-reorder-row': props.value as string },
      props.children as React.ReactNode,
    );
  });
  return {
    ...actual,
    Reorder: { Group, Item },
    useDragControls: () => React.useState(() => ({ start: () => {}, stop: () => {}, cancel: () => {}, subscribe: () => () => {} }))[0],
  };
});

import { MotionGlobalConfig } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { BADGE_TIER_DEFAULT_ORDER, moveTier, resolveBadgeOrder } from '../../utils/badgeOrder';
import type { ChatDesignSettings } from '../../types';
import { BadgeOrderSettings } from './BadgeOrderSettings';
import { useBadgeOrderResetArrow } from './badgeOrderEditor';
import { forgetBadgeOrderSyncForTest } from './badgeOrderSyncWindow';
import { BadgeOrderPreview } from './ChatPreview';

MotionGlobalConfig.skipAnimations = true;

const D = [...BADGE_TIER_DEFAULT_ORDER];
const initial = useAppStore.getState();

interface Pending {
  args: { path: string; edit: Record<string, unknown>; origin: string };
  resolve: (answer: unknown) => void;
}
let pending: Pending[] = [];
let host: HTMLElement;
let root: Root;

function setDesign(patch: Partial<ChatDesignSettings>) {
  act(() => {
    useAppStore.setState({
      settings: { ...initial.settings, chat_design: { ...initial.settings.chat_design, ...patch } },
    } as never);
  });
}

beforeEach(() => {
  useAppStore.setState(initial, true);
  forgetBadgeOrderSyncForTest();
  pending = [];
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(((cmd: string, args?: unknown) =>
    cmd === 'edit_settings_list'
      ? new Promise<unknown>((resolve) => pending.push({ args: args as Pending['args'], resolve }))
      : Promise.resolve(null)) as typeof invoke);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const mount = (props: { showBadges?: boolean; showAddons?: boolean } = {}) =>
  act(() =>
    root.render(
      <BadgeOrderSettings
        showBadges={props.showBadges ?? true}
        showAddons={props.showAddons ?? true}
        foldLimit={0}
        serviceMark={() => null}
      />,
    ),
  );
const rows = () => Array.from(host.querySelectorAll('[data-reorder-row]')).map((el) => el.getAttribute('data-reorder-row'));
const switchOf = (id: string) => host.querySelector<HTMLButtonElement>(`[data-reorder-row="${id}"] [role="switch"]`);
const gripOf = (id: string) => host.querySelector<HTMLButtonElement>(`[data-reorder-row="${id}"] button[aria-describedby]`);
const click = (el: Element | null) =>
  act(() => {
    if (!el) throw new Error('nothing to click');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  });
const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const lineAlts = () =>
  Array.from(host.querySelectorAll('[data-badge-order-line] img')).map((img) => img.getAttribute('alt'));

describe('BadgeOrderSettings', () => {
  it('draws the 17 tiers in the resolved order; the platform row has no switch; a hidden row has its switch off and a live grip', () => {
    setDesign({ badge_order: ['streamnook', 'platform'], hidden_badge_providers: ['ffz'] });
    mount();
    expect(rows()).toEqual(resolveBadgeOrder(['streamnook', 'platform']));
    expect(rows()).toHaveLength(17);
    expect(switchOf('platform')).toBeNull();
    expect(switchOf('ffz')?.getAttribute('aria-checked')).toBe('false');
    expect(switchOf('dankchat')?.getAttribute('aria-checked')).toBe('true');
    expect(gripOf('ffz')?.disabled).toBe(false);
  });

  it('switches send the op for the state they should end in', () => {
    setDesign({ hidden_badge_providers: ['ffz'] });
    mount();
    click(switchOf('ffz'));
    click(switchOf('dankchat'));
    expect(pending.map((p) => p.args)).toEqual([
      { path: 'chat_design.hidden_badge_providers', edit: { op: 'remove', value: 'ffz' }, origin: 'main' },
      { path: 'chat_design.hidden_badge_providers', edit: { op: 'add', item: 'dankchat' }, origin: 'main' },
    ]);
  });

  // Round 3, M3: fails with a chained lane (the second click waits for the first answer).
  it('two quick clicks on one switch both go out before any answer, and the switch follows each', () => {
    mount();
    click(switchOf('ffz'));
    expect(switchOf('ffz')?.getAttribute('aria-checked')).toBe('false');
    click(switchOf('ffz'));
    expect(switchOf('ffz')?.getAttribute('aria-checked')).toBe('true');
    expect(pending.map((p) => p.args.edit)).toEqual([
      { op: 'add', item: 'ffz' },
      { op: 'remove', value: 'ffz' },
    ]);
  });

  it('the reset arrow is absent at the default order and sends the reset op', () => {
    function Arrow() {
      const reset = useBadgeOrderResetArrow();
      return reset ? (
        <button type="button" data-reset="" onClick={reset}>
          reset
        </button>
      ) : null;
    }
    act(() => root.render(<Arrow />));
    expect(host.querySelector('[data-reset]')).toBeNull();
    setDesign({ badge_order: moveTier(D, '7tv', 0) });
    expect(host.querySelector('[data-reset]')).not.toBeNull();
    click(host.querySelector('[data-reset]'));
    expect(pending.map((p) => p.args)).toEqual([{ path: 'chat_design.badge_order', edit: { op: 'reset' }, origin: 'main' }]);
    expect(host.querySelector('[data-reset]')).toBeNull();
  });

  // Round 2, traps M9: fails with a mutable instance React is never told
  // about, or one instance per mounted editor (the answer is lost on close).
  it("redraws in the answer's order, and a remount still shows it", async () => {
    mount();
    click(gripOf('7tv'));
    click(gripOf('streamnook'));
    expect(pending).toHaveLength(1);
    expect(pending[0].args.edit).toEqual({ op: 'swap', a: '7tv', b: 'streamnook', from: D });
    const answered = moveTier(D, 'ffz', 0);
    pending[0].resolve({ outcome: 'applied', order: answered, rev: 0 });
    await settle();
    expect(rows()).toEqual(answered);
    act(() => root.unmount());
    root = createRoot(host);
    mount();
    expect(rows()).toEqual(answered);
  });
});

describe('BadgeOrderPreview', () => {
  const draw = (order: readonly string[], isShown: (tier: string) => boolean) =>
    act(() => root.render(<BadgeOrderPreview order={order} isShown={isShown} foldLimit={0} instant />));

  it('draws only the sample tiers, in the edited order, leaving hidden ones out, on one fixed line', () => {
    draw(resolveBadgeOrder(['streamnook', 'platform']), (tier) => tier !== 'ffz');
    expect(lineAlts()).toEqual([
      'StreamNook Member',
      'Moderator',
      '12-Month Subscriber',
      'Bits 1000',
      'Chatterino Supporter',
      'Limerino Founder',
      'DankChat Supporter',
    ]);
    const line = host.querySelector('[data-badge-order-line]');
    expect(line?.className).toContain('h-9');
    expect(line?.className).toContain('whitespace-nowrap');
    expect(line?.className).toContain('overflow-hidden');
  });

  // Round 2, Minor 14: fails with a fixed caption.
  it('the caption names exactly the drawn tiers, in drawn order', () => {
    draw(D, (tier) => tier !== 'ffz' && tier !== 'dankchat');
    const text = host.textContent ?? '';
    expect(text).toContain('Sample badges from Twitch, Chatterino, Limerino, and StreamNook');
    expect(text).not.toContain('FFZ');
    expect(text).not.toContain('DankChat');
  });

  // Traps Minor 12: fails with an empty line.
  it('with every sample tier off it draws them all dimmed and says so, at the same height', () => {
    draw(D, () => false);
    expect(lineAlts()).toHaveLength(8);
    const line = host.querySelector('[data-badge-order-line]');
    expect(line?.className).toContain('opacity-40');
    expect(line?.className).toContain('h-9');
    expect(host.textContent).toContain('Every badge in this sample is turned off');
  });
});
