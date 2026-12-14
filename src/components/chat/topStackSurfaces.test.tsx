// @vitest-environment happy-dom
// SN-284 S2: what the top-of-chat stack does on the desktop surfaces. The hype
// train is a card of the stack (never of the header), stays mounted when Rust
// folds it, on the other views of the column and through a form change, and the
// stack is the same for people with Pin mentions off.
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounts = vi.hoisted(() => ({ n: 0, unmounts: 0 }));
vi.mock('../HypeTrainBanner', () => ({
  default: function Banner({ train }: { train: { id: string } }) {
    useEffect(() => {
      mounts.n += 1;
      return () => {
        mounts.unmounts += 1;
      };
    }, []);
    return <div data-banner={train.id} />;
  },
}));
vi.mock('../../stores/AppStore', () => ({ useAppStore: (sel: (s: unknown) => unknown) => sel({ settings: {} }) }));
vi.mock('../../utils/lowPower', () => ({ usePerformanceQuiet: () => false }));

import { HypeStackCard, hypeStackId } from './HypeStackCard';
import type { StackCardControl } from './chatTopStack';
import type { HypeTrainData } from '../../types';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', '..', p), 'utf8');

const train = (id: string): HypeTrainData =>
  ({ id, broadcaster_user_id: id, broadcaster_user_login: id, broadcaster_user_name: id, level: 2, total: 1, progress: 1, goal: 5, top_contributions: [], started_at: '', expires_at: '' }) as HypeTrainData;

const control = (over: Partial<StackCardControl> = {}): StackCardControl => ({
  placed: true,
  open: false,
  form: 'strip',
  height: 40,
  moreCards: 0,
  order: 0,
  onToggle: () => {},
  onPresence: () => {},
  onWaiting: () => {},
  ...over,
});

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  mounts.n = 0;
  mounts.unmounts = 0;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const card = () => host.querySelector<HTMLElement>('[data-stack-card="hype"]');

describe('the hype train card', () => {
  it('reports every running train as its identity, and nothing when none runs', () => {
    expect(hypeStackId([train('a'), train('b')])).toBe('a|b');
    expect(hypeStackId([])).toBeNull();
  });

  it('is drawn when Rust gave it a strip', () => {
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={control()} />));
    expect(card()?.className).not.toContain('hidden');
    expect(host.querySelector('[data-banner="a"]')).not.toBeNull();
  });

  it('stays mounted, not drawn, when folded into "N more cards"', () => {
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={control({ form: 'folded', height: 0 })} />));
    expect(card()?.className.split(' ')).toContain('hidden');
    expect(host.querySelector('[data-banner="a"]')).not.toBeNull();
    expect(mounts.n).toBe(1);
  });

  it('stays mounted with no slot at all (the other views of the column)', () => {
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={control({ placed: false, form: null, height: 0 })} />));
    expect(host.querySelector('[data-banner="a"]')).not.toBeNull();
  });

  it('never remounts the banner on a form change or an order change', () => {
    const forms: Partial<StackCardControl>[] = [
      { form: 'strip' },
      { form: 'folded', height: 0 },
      { form: 'strip', order: 3 },
      { placed: false, form: null },
      { form: 'strip' },
    ];
    for (const f of forms) act(() => root.render(<HypeStackCard trains={[train('a')]} stack={control(f)} />));
    expect(mounts.n).toBe(1);
    expect(mounts.unmounts).toBe(0);
  });

  it('draws one strip per train', () => {
    act(() => root.render(<HypeStackCard trains={[train('a'), train('b')]} stack={control()} />));
    expect(host.querySelectorAll('[data-banner]')).toHaveLength(2);
  });

  it('keeps its slot while the last train fades, then gives it back', async () => {
    const ids: Array<string | null> = [];
    const stack = control({ onPresence: (id) => ids.push(id) });
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={stack} />));
    act(() => root.render(<HypeStackCard trains={[]} stack={stack} />));
    expect(ids.at(-1)).toBe('a');
    expect(card()).not.toBeNull();
    await act(async () => void (await new Promise((r) => setTimeout(r, 1200))));
    expect(ids.at(-1)).toBeNull();
    expect(card()).toBeNull();
  });

  it('a train saved as its card fades stands again on the same card', async () => {
    const ids: Array<string | null> = [];
    const stack = control({ onPresence: (id) => ids.push(id) });
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={stack} />));
    act(() => root.render(<HypeStackCard trains={[]} stack={stack} />));
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={stack} />));
    await act(async () => void (await new Promise((r) => setTimeout(r, 1200))));
    expect(ids.at(-1)).toBe('a');
    expect(card()).not.toBeNull();
    expect(host.querySelectorAll('[data-stack-card="hype"]')).toHaveLength(1);
  });

  it('goes at once when another card takes its place', () => {
    const ids: Array<string | null> = [];
    const stack = control({ onPresence: (id) => ids.push(id), marks: [{ kind: 'poll', note: null, active: false, onPress: () => {} }] });
    act(() => root.render(<HypeStackCard trains={[train('a')]} stack={stack} />));
    act(() => root.render(<HypeStackCard trains={[]} stack={stack} />));
    expect(ids.at(-1)).toBeNull();
  });
});

describe('the desktop chat widget', () => {
  const widget = src('src/components/ChatWidget.tsx');
  const between = (a: string, b: string) => {
    const i = widget.indexOf(a);
    const j = widget.indexOf(b, i);
    expect(i).toBeGreaterThan(-1);
    expect(j).toBeGreaterThan(i);
    return widget.slice(i, j);
  };

  it('the measured header (chromeHeight) no longer holds the hype train', () => {
    const header = between('ref={setChromeEl}', 'Staging area removed');
    expect(header).not.toContain('HypeTrainBanner');
    expect(header).not.toContain('HypeStackCard');
    expect(header).not.toContain('currentHypeTrain &&');
  });

  it('the hype train is a card of the stack, mounted on every view', () => {
    const stack = between('<ChatOverlayStack', '</ChatOverlayStack>');
    expect(stack).toContain('<HypeStackCard');
    expect(stack).toContain('topStack.control.hype');
    expect(stack).not.toMatch(/activeView === 'chat' &&\s*\n?\s*<HypeStackCard/);
    expect(stack).not.toMatch(/hidden=\{activeView/);
  });

  it('the other views of the column ask for the hype train alone', () => {
    expect(widget).toMatch(/only: activeView === 'chat' && !searchOpen \? undefined : HYPE_ONLY/);
    expect(widget).toContain("const HYPE_ONLY: readonly StackKind[] = ['hype']");
  });

  it('every user of the chrome height reads the stack bottom instead', () => {
    expect(widget).toContain('const paneTop = Math.max(chromeHeight, stackBottom)');
    expect(widget).toMatch(/animate-panel-slide-up" style=\{\{ paddingTop: paneTop \}\}/);
    expect(widget).toMatch(/key="modroom-pane"[\s\S]*?style=\{\{ paddingTop: paneTop \}\}/);
    expect(widget).toMatch(/<DropsChatBar[\s\S]*?headerInset=\{paneTop\}/);
    expect(widget).toMatch(/<ChatMessagesPanel[\s\S]*?headerInset=\{listSpacer\}/);
    // The dock list opens under the stack (it would sit over the cards at the header), the
    // combined-chat bar keeps the header.
    expect(widget).toContain('<ChatDockPanel top={paneTop} />');
    expect(widget).not.toContain('<ChatDockPanel top={chromeHeight} />');
  });

  it('the channel pin, the mention context card and the pins are stack cards, not floats', () => {
    const stack = between('<ChatOverlayStack', '</ChatOverlayStack>');
    for (const kind of ['channel_pin', 'mention_context', 'mention_pins']) expect(stack).toContain(`topStack.control.${kind}`);
    expect(widget).not.toContain('pinnedTop');
    expect(widget).not.toContain('overlayStackHeight');
  });

  it('every writer of the channel pin writes the one store the stack reads', () => {
    expect(widget).toContain('channelPinOpened: isPinnedExpanded');
    expect(widget).toContain('onChannelPinOpen: setIsPinnedExpanded');
    // The header's pin button and the bar's own taps write the same state.
    expect(widget).toContain('setIsPinnedExpanded(next)');
    expect(widget).toMatch(/onExpand=\{\(pinId\) => \{\s*setIsPinnedExpanded\(true\)/);
    expect(widget).toContain('onCollapse={() => setIsPinnedExpanded(false)}');
  });

  it('the stack is the same with Pin mentions off', () => {
    const stack = between('<ChatOverlayStack', '</ChatOverlayStack>');
    expect(stack).not.toContain('pin_mentions');
    expect(src('src/components/chat/chatTopStack.ts')).not.toContain('pin_mentions');
    expect(src('src/components/chat/ChatOverlayStack.tsx')).not.toContain('pin_mentions');
    expect(src('src/components/multichat/BlendedChatPane.tsx')).toMatch(/<HypeStackCard/);
  });

  it('the combined feed keeps its own top room under an empty stack', () => {
    const blended = src('src/components/multichat/BlendedChatPane.tsx');
    expect(blended).toContain('headerInset={Math.max(stackBottom, BLENDED_TOP_INSET_PX)}');
    expect(blended).toContain('const BLENDED_TOP_INSET_PX = 40');
  });

  it('a tap on a pin asks Rust once (the host does), and the pins card does not re-render with the chat', () => {
    const pins = src('src/components/mentions/DesktopPins.tsx');
    expect(pins).not.toContain("invoke('open_mention'");
    expect(pins).toContain('export const DesktopPins = memo(DesktopPinsView)');
    expect(src('src/components/ChatWidget.tsx')).toContain('onDismiss={dismissMentionCard}');
    expect(src('src/components/multichat/BlendedChatPane.tsx')).toContain('onDismiss={dismissPinCard}');
  });

  it('the channel pin card takes taps only on the card itself', () => {
    expect(src('src/components/chat/PinnedBar.tsx')).toContain("className={`pointer-events-none items-center ${hidden ? 'hidden' : ''}`}");
  });

  it('chat search hides the whole stack (it sits above the search bar) and keeps it mounted', () => {
    const widget = src('src/components/ChatWidget.tsx');
    expect(widget).toMatch(/<ChatOverlayStack\s+top=\{overlayTop\}[\s\S]*?hidden=\{searchOpen\}/);
  });

  it('the fundraiser is a card of the stack on Twitch chats only, once, after the pin', () => {
    const stack = between('<ChatOverlayStack', '</ChatOverlayStack>');
    expect(stack.match(/<CharityStackCard/g)).toHaveLength(1);
    expect(stack).toMatch(/\{isTwitch && \(\s*<CharityStackCard/);
    expect(stack).toContain('campaign={channelState?.charity ?? null}');
    expect(stack).toContain('login={channelStateLogin}');
    expect(stack).toContain("replay={isVodReplay && chatMode === 'replay'}");
    expect(stack).toContain('stack={topStack.control.charity}');
    expect(stack.indexOf('<PinnedBar')).toBeLessThan(stack.indexOf('<CharityStackCard'));
    // The desktop folds it only by its own chevron, as the pinned message.
    expect(stack).not.toContain('foldOnOutsideTap');
  });
  // Catches: no fundraiser card in the desktop chat today.

  it('the combined feed and the settings preview draw no fundraiser card (D4)', () => {
    expect(src('src/components/multichat/BlendedChatPane.tsx')).not.toContain('CharityStackCard');
    expect(src('src/components/settings/LiveChatPreview.tsx')).not.toContain('CharityStackCard');
  });
  // Guard: passes today and must stay so.

  it('the combined feed and the pane ids follow the design', () => {
    const blended = src('src/components/multichat/BlendedChatPane.tsx');
    expect(blended).toMatch(/useChatTopStack\(feedEl, \{\s*surface: 'blended'/);
    expect(blended).not.toMatch(/<HypeTrainBanner/);
    const win = src('src/components/multichat/MultiChatWindow.tsx');
    expect(win).toContain('surfaceId={`pane:${l.id}`}');
    expect(win).toContain('const paneKey = entryKey(entry);');
    expect(win).toContain('surfaceId={`pane:${paneKey}`}');
  });
});

describe('a card that opens in the stack', () => {
  it('is held to the height Rust gave it and scrolls inside it, only while open', async () => {
    const { StackCard } = await import('./ChatOverlayStack');
    const draw = (c: StackCardControl) =>
      act(() =>
        root.render(
          <StackCard kind="channel_pin" control={c} scrollOpen>
            <div />
          </StackCard>,
        ),
      );
    draw(control({ form: 'open', open: true, height: 120 }));
    const open = host.querySelector<HTMLElement>('[data-stack-card="channel_pin"]')!;
    expect(open.style.maxHeight).toBe('120px');
    expect(open.className).toContain('overflow-y-auto');
    draw(control({ form: 'strip', open: false, height: 36 }));
    const strip = host.querySelector<HTMLElement>('[data-stack-card="channel_pin"]')!;
    expect(strip.style.maxHeight).toBe('');
    expect(strip.className).not.toContain('overflow-y-auto');
  });
});
