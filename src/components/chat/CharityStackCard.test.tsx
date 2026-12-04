// @vitest-environment happy-dom
// The fundraiser card of the top-of-chat stack (the desktop's; the phones draw
// the same card): present only with a campaign, Fundraiser card on and the
// channel's own room (never a VOD's recorded chat), drawn in Rust's form, and
// Donate opens Twitch's page for this chat's channel without opening or folding
// the card.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const app = vi.hoisted(() => ({
  settings: { chat_design: {} as { fundraiser_card?: boolean } },
  addToast: () => {},
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => 'charity-xqc') }));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign((sel: (s: typeof app) => unknown) => sel(app), { getState: () => app }),
}));
vi.mock('../../utils/logger', () => ({ Logger: { debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('../../utils/lowPower', () => ({ usePerformanceQuiet: () => false }));
vi.mock('../../utils/platform', () => ({
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import { invoke } from '@tauri-apps/api/core';
import { CharityStackCard, charityStackId } from './CharityStackCard';
import type { StackCardControl } from './chatTopStack';
import type { CharityCampaign } from '../../types';

const campaign: CharityCampaign = {
  id: 'camp-1',
  charity_name: 'Direct Relief',
  charity_logo_url: null,
  raised: 203100,
  goal: 1000000,
  currency: 'USD',
  raised_text: '$2,031.00',
  goal_text: '$10,000.00',
  percent: 20,
  progress_text: '$2,031.00 raised of $10,000.00',
};

const control = (over: Partial<StackCardControl> = {}): StackCardControl => ({
  placed: true,
  open: false,
  form: 'strip',
  height: 36,
  moreCards: 0,
  order: 6,
  onToggle: () => {},
  onPresence: () => {},
  onWaiting: () => {},
  ...over,
});

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  app.settings.chat_design = {};
  vi.mocked(invoke).mockClear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

type Props = Parameters<typeof CharityStackCard>[0];
const draw = (over: Partial<Props> = {}) =>
  act(() =>
    root.render(<CharityStackCard campaign={campaign} login="xqc" replay={false} stack={control()} {...over} />),
  );
const click = (el: Element | null) => {
  expect(el).not.toBeNull();
  act(() => {
    (el as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};
const donateButton = () => host.querySelector('[aria-label="Donate to Direct Relief"]');

describe('the fundraiser card is present', () => {
  it("only with a campaign, Fundraiser card on and the channel's own room", () => {
    expect(charityStackId(campaign, true, false)).toBe('camp-1');
    expect(charityStackId(null, true, false)).toBeNull();
    expect(charityStackId(campaign, false, false)).toBeNull();
    expect(charityStackId(campaign, true, true)).toBeNull();
  });

  it('reports the campaign and draws its strip while Fundraiser card is on (the default)', () => {
    const ids: Array<string | null> = [];
    draw({ stack: control({ onPresence: (id) => ids.push(id) }) });
    expect(ids.at(-1)).toBe('camp-1');
    expect(host.querySelector('[data-stack-card="charity"] [data-charity-card="camp-1"]')).not.toBeNull();
    expect(host.textContent).toContain('Direct Relief');
    expect(host.textContent).toContain('$2,031.00');
  });

  it('reports nothing and draws nothing with Fundraiser card off', () => {
    app.settings.chat_design = { fundraiser_card: false };
    const ids: Array<string | null> = [];
    draw({ stack: control({ onPresence: (id) => ids.push(id) }) });
    expect(ids).not.toContain('camp-1');
    expect(host.querySelector('[data-charity-card]')).toBeNull();
  });

  it("reports nothing over a VOD's recorded chat", () => {
    const ids: Array<string | null> = [];
    draw({ replay: true, stack: control({ onPresence: (id) => ids.push(id) }) });
    expect(ids).not.toContain('camp-1');
    expect(host.querySelector('[data-charity-card]')).toBeNull();
  });

  it('keeps reporting while Rust folds it, drawing nothing', () => {
    const ids: Array<string | null> = [];
    draw({ stack: control({ form: 'folded', height: 0, onPresence: (id) => ids.push(id) }) });
    expect(ids.at(-1)).toBe('camp-1');
    expect(host.querySelector('[data-charity-card]')).toBeNull();
  });

  it('keeps the amount whole on the strip: the name gives way first', () => {
    draw();
    const amount = Array.from(host.querySelectorAll('span')).find((s) => s.textContent === '$2,031.00');
    expect(amount?.className).toContain('shrink-0');
    expect(amount?.className).not.toContain('truncate');
    expect(host.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe('$2,031.00 raised of $10,000.00');
  });
});
// New module: no behavior of today's code to catch.

describe('Donate', () => {
  it("on the strip opens this channel's donate page and leaves the card as it was", () => {
    const onToggle = vi.fn();
    draw({ stack: control({ onToggle }) });
    click(donateButton());
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('open_charity_window', { channelLogin: 'xqc' });
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('on the open card does the same, and the chevron folds it', () => {
    const onToggle = vi.fn();
    draw({ stack: control({ form: 'open', open: true, height: 112, onToggle }) });
    expect(host.textContent).toContain('Fundraising for');
    expect(host.textContent).toContain('$2,031.00 raised of $10,000.00');
    click(donateButton());
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('open_charity_window', { channelLogin: 'xqc' });
    expect(onToggle).not.toHaveBeenCalled();
    click(host.querySelector('[aria-label="Fold to one line"]'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('a tap on the rest of the strip opens the card', () => {
    const onToggle = vi.fn();
    draw({ stack: control({ onToggle }) });
    click(host.querySelector('[data-charity-card] button[aria-expanded="false"]'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe('the open card on the desktop', () => {
  it('does not fold on a press outside it, as the pinned message', async () => {
    const onToggle = vi.fn();
    draw({ stack: control({ form: 'open', open: true, height: 112, onToggle }) });
    await act(async () => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 5));
    });
    expect(onToggle).not.toHaveBeenCalled();
  });
});
