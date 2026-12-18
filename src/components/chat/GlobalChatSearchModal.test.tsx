// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;

const invokeMock = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => null as unknown));
const lastSearchChatArgs = () => invokeMock.mock.calls.filter(([command]) => command === 'search_chat').at(-1)?.[1];
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
}));

import GlobalChatSearchModal, { type GlobalSearchChannel } from './GlobalChatSearchModal';
import ChatSearchBar, { type ChatSearchHit } from './ChatSearchBar';
import {
  classifySearchJumpOutcome,
  collectAppOpenSearchChannels,
  isSearchJumpHostVisible,
  routeAppSearchHit,
  routeMultiChatSearchHit,
} from './globalSearchRouting';
import { getBindableCommand } from '../../keybindings/commands';
import { createKeybindingDispatcher } from '../../keybindings/useKeybindings';
import { registerGlobalChatSearchController } from '../../keybindings/globalChatSearchController';
import { registerChatSearchController } from '../../keybindings/chatSearchController';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  invokeMock.mockReset();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const SAMPLE_CHANNELS: GlobalSearchChannel[] = [
  { key: 'forsen', label: 'Forsen', provider: 'twitch' },
  { key: 'kick:xqc', label: 'xQc', provider: 'kick' },
];

describe('GlobalChatSearchModal, keybindings, allowlist, and routing', () => {
  it('registers Ctrl+Shift+F under Chat and stands down useKeybindings while open', () => {
    const cmd = getBindableCommand('chat.searchAll');
    expect(cmd).toBeDefined();
    expect(cmd?.category).toBe('Chat');
    expect(cmd?.defaultBindings).toEqual(['Ctrl+Shift+F']);

    const openGlobal = vi.fn();
    let globalOpen = false;
    const unregGlobal = registerGlobalChatSearchController({
      open: () => {
        globalOpen = true;
        openGlobal();
      },
      close: () => {
        globalOpen = false;
      },
      isOpen: () => globalOpen,
    });
    const openInPane = vi.fn();
    const unregPane = registerChatSearchController({
      isActive: () => true,
      isMain: () => true,
      openSearch: openInPane,
      closeSearch: () => false,
    });

    const dispatch = createKeybindingDispatcher(window);
    dispatch(
      new KeyboardEvent('keydown', {
        key: 'F',
        code: 'KeyF',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(openGlobal).toHaveBeenCalledTimes(1);
    expect(globalOpen).toBe(true);

    dispatch(
      new KeyboardEvent('keydown', {
        key: 'f',
        code: 'KeyF',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(openInPane).not.toHaveBeenCalled();

    unregGlobal();
    unregPane();
  });

  it('gives typed in: precedence over a selected channel pill and passes open-channel allowlist', async () => {
    const sampleHit: ChatSearchHit = {
      id: 'm-1',
      channel: 'kick:xqc',
      ts_ms: 1700000000000,
      login: 'alice',
      display_name: 'Alice',
      user_id: '10',
      content: 'hello kick',
      flags: 0,
    };
    invokeMock.mockResolvedValue([sampleHit]);

    const onClose = vi.fn();
    const onSelectHit = vi.fn();

    await act(async () => {
      root.render(
        <GlobalChatSearchModal
          open
          onClose={onClose}
          openChannels={SAMPLE_CHANNELS}
          onSelectHit={onSelectHit}
        />,
      );
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.parentElement?.className).toContain('z-[var(--sn-z-global-search)]');
    expect(dialog?.hasAttribute('data-sn-owns-keys')).toBe(true);

    const forsenPill = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Forsen'),
    )!;
    await act(async () => {
      forsenPill.click();
    });

    const input = dialog!.querySelector<HTMLInputElement>('input[aria-label="Search across all open chats"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'hello');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
      await Promise.resolve();
    });

    expect(lastSearchChatArgs()).toEqual({
      channel: 'forsen',
      query: 'hello',
      limit: 150,
      channels: ['forsen', 'kick:xqc'],
    });

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'in:kick:xqc hello');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
      await Promise.resolve();
    });

    expect(lastSearchChatArgs()).toEqual({
      channel: null,
      query: 'in:kick:xqc hello',
      limit: 150,
      channels: ['forsen', 'kick:xqc'],
    });
    const allPill = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('All open chats'),
    )!;
    expect(allPill.getAttribute('aria-pressed')).toBe('true');
    expect(forsenPill.getAttribute('aria-pressed')).toBe('false');

    const option = dialog!.querySelector<HTMLLIElement>('[role="option"]')!;
    await act(async () => {
      option.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelectHit).toHaveBeenCalledWith(sampleHit);
  });

  it('shows Searching without flashing empty state during debounce, blocks stale Enter, and strips in: on pill click', async () => {
    let resolveSearch!: (hits: ChatSearchHit[]) => void;
    invokeMock.mockImplementation(
      () =>
        new Promise<ChatSearchHit[]>((resolve) => {
          resolveSearch = resolve;
        }),
    );

    const onClose = vi.fn();
    const onSelectHit = vi.fn();

    await act(async () => {
      root.render(
        <GlobalChatSearchModal
          open
          onClose={onClose}
          openChannels={SAMPLE_CHANNELS}
          onSelectHit={onSelectHit}
        />,
      );
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')!;
    const input = dialog.querySelector<HTMLInputElement>('input[aria-label="Search across all open chats"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

    await act(async () => {
      setter?.call(input, 'in:kick:xqc hello');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(dialog.textContent).toContain('Searching...');
    expect(dialog.textContent).not.toContain('Nothing in recent history matches.');

    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onSelectHit).not.toHaveBeenCalled();

    const firstHit: ChatSearchHit = {
      id: 'm-2',
      channel: 'kick:xqc',
      ts_ms: 1700000000000,
      login: 'bob',
      display_name: 'Bob',
      user_id: '11',
      content: 'hello there',
      flags: 0,
    };

    await act(async () => {
      vi.advanceTimersByTime(70);
      resolveSearch([firstHit]);
      await Promise.resolve();
    });

    expect(dialog.textContent).toContain('1 match');

    const forsenPill = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Forsen'),
    )!;
    invokeMock.mockResolvedValueOnce([]);
    await act(async () => {
      forsenPill.click();
    });

    expect(input.value).toBe('hello');
    expect(forsenPill.getAttribute('aria-pressed')).toBe('true');

    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onSelectHit).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(70);
      await Promise.resolve();
    });

    expect(lastSearchChatArgs()).toEqual({
      channel: 'forsen',
      query: 'hello',
      limit: 150,
      channels: ['forsen', 'kick:xqc'],
    });
    expect(dialog.textContent).toContain('Nothing in recent history matches.');
  });

  it('builds mode-branched open-channel allowlists for MultiNook, Solo, and Home', () => {
    const home = collectAppOpenSearchChannels({
      isMultiNookActive: false,
      multiNookSlots: [],
      streamUrl: null,
      currentMediaType: null,
      currentStream: null,
      watchedProvider: 'twitch',
      chatFromElsewhere: null,
      activeBlendCompanions: [],
      dockChats: [{ provider: 'twitch', login: 'persisteddock' }],
      channelsInPopouts: new Set(),
    });
    expect(home).toEqual([]);

    const nook = collectAppOpenSearchChannels({
      isMultiNookActive: true,
      multiNookSlots: [
        { id: '1', provider: 'twitch', channelLogin: 'Forsen', isMinimized: false },
        { id: '2', provider: 'kick', channelLogin: 'xQc', isMinimized: false },
        { id: '3', provider: 'twitch', channelLogin: 'hidden', isMinimized: true },
      ],
      streamUrl: 'https://example.com',
      currentMediaType: 'live',
      currentStream: { user_login: 'solo' },
      watchedProvider: 'twitch',
      chatFromElsewhere: null,
      activeBlendCompanions: ['youtube:ignored'],
      dockChats: [{ provider: 'twitch', login: 'docked' }],
      channelsInPopouts: new Set(),
    });
    expect(nook.map((c) => c.key)).toEqual(['forsen', 'kick:xqc']);

    const solo = collectAppOpenSearchChannels({
      isMultiNookActive: false,
      multiNookSlots: [],
      streamUrl: 'https://example.com',
      currentMediaType: 'live',
      currentStream: { user_login: 'Forsen', user_name: 'Forsen' },
      watchedProvider: 'twitch',
      chatFromElsewhere: null,
      activeBlendCompanions: ['youtube:yt123'],
      dockChats: [
        { provider: 'twitch', login: 'lirik' },
        { provider: 'twitch', login: 'inpopout' },
      ],
      channelsInPopouts: new Set(['inpopout']),
    });
    expect(solo.map((c) => c.key)).toEqual(['forsen', 'youtube:yt123', 'lirik']);

    const replaced = collectAppOpenSearchChannels({
      isMultiNookActive: false,
      multiNookSlots: [],
      streamUrl: 'https://example.com',
      currentMediaType: 'live',
      currentStream: { user_login: 'Forsen', user_name: 'Forsen' },
      watchedProvider: 'twitch',
      chatFromElsewhere: { provider: 'kick', channel: 'forsenkick', name: 'Forsen Kick' },
      activeBlendCompanions: ['youtube:yt123'],
      dockChats: [{ provider: 'twitch', login: 'lirik' }],
      channelsInPopouts: new Set(),
    });
    expect(replaced).toEqual([
      { key: 'kick:forsenkick', label: 'Forsen Kick', provider: 'kick' },
      { key: 'youtube:yt123', label: 'yt123', provider: 'youtube' },
      { key: 'lirik', label: 'lirik', provider: 'twitch' },
    ]);
  });

  it('routes App and MultiChat hits using canonical makeKey and unconditionally closes ModRoom/Mentions', () => {
    const showDockedChat = vi.fn();
    const requestSearchJump = vi.fn();
    const setActiveChatChannelId = vi.fn();
    const toggleHome = vi.fn();
    const setFsChatOpen = vi.fn();
    const revealChat = vi.fn();
    const toggleChatHidden = vi.fn();
    const addToast = vi.fn();

    const hit: ChatSearchHit = {
      id: 'h1',
      channel: 'kick:xqc',
      ts_ms: 1,
      login: 'u',
      display_name: 'U',
      user_id: '1',
      content: 'hi',
      flags: 0,
    };

    const ok = routeAppSearchHit(hit, {
      isHomeActive: true,
      toggleHome,
      isPlayerFullscreen: true,
      fsChatOpen: false,
      setFsChatOpen,
      autoHideActive: true,
      chatRevealed: false,
      revealChat,
      isMultiNookActive: false,
      userChatHidden: false,
      nookSlicesHaveChat: false,
      toggleChatHidden,
      chatPlacement: 'right',
      isTheaterMode: false,
      addToast,
      multiNookSlots: [],
      setActiveChatChannelId,
      dockChats: [{ provider: 'kick', login: 'xQc' }],
      chatKey: (c) => `${c.provider}:${c.login.toLowerCase()}`,
      showDockedChat,
      requestSearchJump,
    });

    expect(ok).toBe(true);
    expect(toggleHome).toHaveBeenCalled();
    expect(setFsChatOpen).toHaveBeenCalledWith(true);
    expect(revealChat).toHaveBeenCalled();
    expect(showDockedChat).toHaveBeenCalledWith('kick:xqc');
    expect(requestSearchJump).toHaveBeenCalledWith({
      id: 'h1',
      channel: 'kick:xqc',
      targetSurface: 'pane',
    });

    const setModsMode = vi.fn();
    const setIsMentionsMode = vi.fn();
    const selectChannel = vi.fn();
    const mcJump = vi.fn();

    routeMultiChatSearchHit(hit, {
      isBlendedMode: true,
      channels: [
        { channel: 'forsen', provider: 'twitch' },
        { channel: 'xQc', provider: 'kick' },
      ],
      entryKey: (c) => `${c.provider ?? 'twitch'}:${c.channel.toLowerCase()}`,
      setModsMode,
      setIsMentionsMode,
      selectChannel,
      requestSearchJump: mcJump,
    });
    expect(setModsMode).toHaveBeenCalledWith(false);
    expect(setIsMentionsMode).toHaveBeenCalledWith(false);
    expect(selectChannel).not.toHaveBeenCalled();
    expect(mcJump).toHaveBeenCalledWith({
      id: 'h1',
      channel: 'kick:xqc',
      targetSurface: 'blended',
    });

    mcJump.mockClear();
    routeMultiChatSearchHit(hit, {
      isBlendedMode: false,
      channels: [{ channel: 'xQc', provider: 'kick' }],
      entryKey: (c) => `${c.provider ?? 'twitch'}:${c.channel.toLowerCase()}`,
      setModsMode,
      setIsMentionsMode,
      selectChannel,
      requestSearchJump: mcJump,
    });
    expect(selectChannel).toHaveBeenCalledWith('kick:xqc');
    expect(mcJump).toHaveBeenCalledWith({
      id: 'h1',
      channel: 'kick:xqc',
      targetSurface: 'pane',
    });
  });

  it('handles 4-outcome jump responses and shows in: hint chip in ChatSearchBar when global', async () => {
    invokeMock.mockResolvedValue([
      {
        id: 'm99',
        channel: 'forsen',
        ts_ms: 1700000000000,
        login: 'bob',
        display_name: 'Bob',
        user_id: '2',
        content: 'filtered message',
        flags: 0,
      },
    ]);

    const onJumpTo = vi.fn().mockReturnValue('hidden_by_filter');

    await act(async () => {
      root.render(
        <ChatSearchBar
          channelKey={null}
          channels={['forsen']}
          onJumpTo={onJumpTo}
          onClose={() => {}}
        />,
      );
    });

    expect(host.textContent).toContain('in:');

    const input = host.querySelector<HTMLInputElement>('input[aria-label="Search chat messages"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'filtered');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
      await Promise.resolve();
    });

    const opt = host.querySelector<HTMLLIElement>('[role="option"]')!;
    await act(async () => {
      opt.click();
    });

    expect(onJumpTo).toHaveBeenCalledWith('m99', expect.objectContaining({ id: 'm99' }));
    expect(host.textContent).toContain('filtered');
  });

  it('classifies all four search jump outcomes and never lets drawn override hidden visRow', () => {
    interface Row {
      id: string;
      hidden?: boolean;
      passesSaved?: boolean;
      passesLocal?: boolean;
    }
    const visibleRow: Row = { id: 'm1', hidden: false, passesSaved: true, passesLocal: true };
    const hiddenRow: Row = { id: 'm2', hidden: true, passesSaved: true, passesLocal: true };
    const filteredRow: Row = { id: 'm3', hidden: false, passesSaved: false, passesLocal: true };
    const collapsedRow: Row = { id: 'm4', hidden: false, passesSaved: true, passesLocal: true };

    expect(
      classifySearchJumpOutcome<Row>({
        visRow: visibleRow,
        rawRow: visibleRow,
        drawn: false,
        isRowHidden: (r) => Boolean(r.hidden),
        hasActiveFilters: false,
        passesSavedFilter: (r) => r.passesSaved !== false,
        passesLocalFilters: (r) => r.passesLocal !== false,
      }),
    ).toBe('landed');

    expect(
      classifySearchJumpOutcome<Row>({
        visRow: undefined,
        rawRow: undefined,
        drawn: true,
        isRowHidden: (r) => Boolean(r.hidden),
        hasActiveFilters: false,
        passesSavedFilter: () => true,
        passesLocalFilters: () => true,
      }),
    ).toBe('landed');

    expect(
      classifySearchJumpOutcome<Row>({
        visRow: hiddenRow,
        rawRow: hiddenRow,
        drawn: true,
        isRowHidden: (r) => Boolean(r.hidden),
        hasActiveFilters: false,
        passesSavedFilter: (r) => r.passesSaved !== false,
        passesLocalFilters: (r) => r.passesLocal !== false,
      }),
    ).toBe('collapsed_or_hidden');

    expect(
      classifySearchJumpOutcome<Row>({
        visRow: undefined,
        rawRow: filteredRow,
        drawn: false,
        isRowHidden: (r) => Boolean(r.hidden),
        hasActiveFilters: true,
        passesSavedFilter: (r) => r.passesSaved !== false,
        passesLocalFilters: (r) => r.passesLocal !== false,
      }),
    ).toBe('hidden_by_filter');

    expect(
      classifySearchJumpOutcome<Row>({
        visRow: undefined,
        rawRow: collapsedRow,
        drawn: false,
        isRowHidden: (r) => Boolean(r.hidden),
        hasActiveFilters: true,
        passesSavedFilter: (r) => r.passesSaved !== false,
        passesLocalFilters: (r) => r.passesLocal !== false,
      }),
    ).toBe('collapsed_or_hidden');

    expect(
      classifySearchJumpOutcome<Row>({
        visRow: undefined,
        rawRow: undefined,
        drawn: false,
        isRowHidden: (r) => Boolean(r.hidden),
        hasActiveFilters: false,
        passesSavedFilter: () => true,
        passesLocalFilters: () => true,
      }),
    ).toBe('missing');
  });

  it('routes Compact+Keep-Chat and MultiNook Sliced hits while blocking hidden solo layouts', () => {
    const baseHit: ChatSearchHit = {
      id: 'h2',
      channel: 'forsen',
      ts_ms: 1,
      login: 'u',
      display_name: 'U',
      user_id: '1',
      content: 'hi',
      flags: 0,
    };
    const makeDeps = (overrides: Partial<Parameters<typeof routeAppSearchHit>[1]> = {}) => ({
      isHomeActive: false,
      toggleHome: vi.fn(),
      isPlayerFullscreen: false,
      fsChatOpen: false,
      setFsChatOpen: vi.fn(),
      autoHideActive: false,
      chatRevealed: false,
      revealChat: vi.fn(),
      isMultiNookActive: false,
      userChatHidden: false,
      nookSlicesHaveChat: false,
      toggleChatHidden: vi.fn(),
      chatPlacement: 'right',
      isTheaterMode: false,
      addToast: vi.fn(),
      multiNookSlots: [],
      setActiveChatChannelId: vi.fn(),
      dockChats: [],
      chatKey: (c: { provider: string; login: string }) => `${c.provider}:${c.login.toLowerCase()}`,
      showDockedChat: vi.fn(),
      requestSearchJump: vi.fn(),
      ...overrides,
    });

    const compactDeps = makeDeps({ isTheaterMode: true, chatPlacement: 'right' });
    expect(routeAppSearchHit(baseHit, compactDeps)).toBe(true);
    expect(compactDeps.addToast).not.toHaveBeenCalled();
    expect(compactDeps.requestSearchJump).toHaveBeenCalledWith({
      id: 'h2',
      channel: 'forsen',
      targetSurface: 'pane',
    });

    const slicedDeps = makeDeps({
      isMultiNookActive: true,
      nookSlicesHaveChat: true,
      chatPlacement: 'hidden',
      multiNookSlots: [{ id: '1', provider: 'twitch', channelLogin: 'forsen' }],
    });
    expect(routeAppSearchHit(baseHit, slicedDeps)).toBe(true);
    expect(slicedDeps.addToast).not.toHaveBeenCalled();
    expect(slicedDeps.setActiveChatChannelId).toHaveBeenCalledWith('twitch:forsen');
    expect(slicedDeps.requestSearchJump).toHaveBeenCalledWith({
      id: 'h2',
      channel: 'forsen',
      targetSurface: 'pane',
    });

    const hiddenSoloDeps = makeDeps({ chatPlacement: 'hidden', isTheaterMode: false });
    expect(routeAppSearchHit(baseHit, hiddenSoloDeps)).toBe(false);
    expect(hiddenSoloDeps.addToast).toHaveBeenCalledWith('Chat is hidden in the current layout', 'info');
    expect(hiddenSoloDeps.requestSearchJump).not.toHaveBeenCalled();
  });

  it('treats a sized chat host inside a collapsed data-chat-clip-host ancestor as hidden until expanded', () => {
    const makeRect = (width: number, height: number): DOMRect =>
      ({
        width,
        height,
        top: 0,
        left: 0,
        right: width,
        bottom: height,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    const standalone = document.createElement('div');
    host.append(standalone);
    vi.spyOn(standalone, 'getBoundingClientRect').mockReturnValue(makeRect(340, 800));
    expect(isSearchJumpHostVisible(standalone)).toBe(true);

    const clipHost = document.createElement('div');
    clipHost.setAttribute('data-chat-clip-host', '');
    const inner = document.createElement('div');
    clipHost.append(inner);
    host.append(clipHost);

    vi.spyOn(inner, 'getBoundingClientRect').mockReturnValue(makeRect(340, 800));
    const clipRectSpy = vi.spyOn(clipHost, 'getBoundingClientRect').mockReturnValue(makeRect(0, 800));
    expect(isSearchJumpHostVisible(inner)).toBe(false);

    clipRectSpy.mockReturnValue(makeRect(340, 800));
    expect(isSearchJumpHostVisible(inner)).toBe(true);
  });
});
