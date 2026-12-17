// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MobileChatFilterSheet } from './MobileChatFilterSheet';
import { MobileChatSearchSheet } from './MobileChatSearchSheet';
import { useChatTabsStore } from './chatTabsStore';
import { useAppStore } from '../../stores/AppStore';
import {
  passesLocalViews,
  useLocalChatViewStore,
} from '../../stores/localChatViewStore';
import {
  clearSearchJump,
  takeSearchJump,
} from '../../stores/chatSearchJumpStore';
import { projectMessageRepeats } from '../../utils/messageRepeat';
import type { BackendChatMessage } from '../../services/twitchChat';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => null as unknown));
const lastSearchChatArgs = () => invokeMock.mock.calls.filter(([command]) => command === 'search_chat').at(-1)?.[1];
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
}));

vi.mock('../ui/MobileSheet', () => ({
  MobileSheet: ({
    open,
    title,
    children,
  }: {
    open: boolean;
    title?: string;
    children: React.ReactNode;
  }) =>
    open ? (
      <div data-mobile-sheet="" aria-label={title}>
        {children}
      </div>
    ) : null,
}));

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  invokeMock.mockReset();
  clearSearchJump();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
  useAppStore.setState((s) => ({
    settings: {
      ...s.settings,
      chat_filters: { ...s.settings.chat_filters, hide_bots: false, hide_commands: false },
      chat_query: {
        ...s.settings.chat_query,
        filters: [{ id: 'sf1', name: 'Subs', expr: 'flags.sub', enabled: true }],
      },
    },
  }));
  useChatTabsStore.setState({
    tabs: [
      {
        channel: 'kick:slug',
        provider: 'kick',
        login: 'slug',
        channelId: null,
        label: 'Slug',
        pinnedToStream: false,
        kept: true,
        live: true,
        viewerCount: 100,
        mentions: 0,
      },
      {
        channel: 'forsen',
        provider: 'twitch',
        login: 'forsen',
        channelId: '1',
        label: 'Forsen',
        pinnedToStream: true,
        kept: false,
        live: true,
        viewerCount: 5000,
        mentions: 0,
      },
    ],
    activeChannel: 'kick:slug',
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  clearSearchJump();
  vi.useRealTimers();
});

describe('MobileChatFilterSheet & MobileChatSearchSheet', () => {
  it('stores room-scoped presets under composite sliceKey kick:slug and respects global settings', async () => {
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_filters: { ...s.settings.chat_filters, hide_bots: true, hide_commands: false },
      },
    }));

    await act(async () => {
      root.render(
        <MobileChatFilterSheet
          open
          onClose={() => {}}
          sliceKey="kick:slug"
          channelLabel="Slug"
        />,
      );
    });

    expect(host.textContent).toContain('On globally');
    const modsBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Mods only'),
    )!;
    await act(async () => {
      modsBtn.click();
    });

    expect(useLocalChatViewStore.getState().views['kick:slug']).toEqual(['mod']);
    expect(useLocalChatViewStore.getState().views['slug']).toBeUndefined();
  });

  it('searches This chat vs All open chats with sliceKey kick:slug, switches tab, and queues chatSearchJumpStore', async () => {
    const setActiveSpy = vi.spyOn(useChatTabsStore.getState(), 'setActive');
    invokeMock.mockResolvedValue([
      {
        id: 'm-forsen-1',
        channel: 'forsen',
        ts_ms: 1700000000000,
        login: 'alice',
        display_name: 'Alice',
        user_id: '10',
        content: 'hello from forsen',
        flags: 0,
      },
    ]);

    const onClose = vi.fn();
    await act(async () => {
      root.render(
        <MobileChatSearchSheet
          open
          onClose={onClose}
          sliceKey="kick:slug"
          channelLabel="Slug"
        />,
      );
    });

    const input = host.querySelector<HTMLInputElement>('input[aria-label="Search chat messages"]')!;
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
      channel: 'kick:slug',
      query: 'hello',
      limit: 100,
      channels: ['kick:slug', 'forsen'],
    });

    const allTab = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('All open chats'),
    )!;
    await act(async () => {
      allTab.click();
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
      await Promise.resolve();
    });

    expect(lastSearchChatArgs()).toEqual({
      channel: null,
      query: 'hello',
      limit: 100,
      channels: ['kick:slug', 'forsen'],
    });

    const resultBtn = host.querySelector<HTMLButtonElement>('[role="option"] button')!;
    await act(async () => {
      resultBtn.click();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(setActiveSpy).toHaveBeenCalledWith('forsen');
    const queued = takeSearchJump((j) => j.channel === 'forsen');
    expect(queued?.id).toBe('m-forsen-1');
  });

  it('filters local views before projectMessageRepeats so filtered bots never anchor a visible wave', () => {
    const botRow = {
      id: 'bot-1',
      username: 'nightbot',
      display_name: 'Nightbot',
      user_id: '1',
      timestamp: '1700000001000',
      content: 'GG',
      badges: [],
      tags: {},
      channel: 'forsen',
      provider: 'twitch',
      metadata: { rules_evaluated: true, filter_ids: ['local:bot'] },
    } as unknown as BackendChatMessage;
    const human1 = {
      ...botRow,
      id: 'h-1',
      username: 'alice',
      display_name: 'Alice',
      user_id: '2',
      timestamp: '1700000002000',
      metadata: { rules_evaluated: true, filter_ids: [] },
    } as unknown as BackendChatMessage;
    const human2 = {
      ...botRow,
      id: 'h-2',
      username: 'bob',
      display_name: 'Bob',
      user_id: '3',
      timestamp: '1700000003000',
      metadata: { rules_evaluated: true, filter_ids: [] },
    } as unknown as BackendChatMessage;

    const filtered = [botRow, human1, human2].filter((m) => passesLocalViews(m, ['!local:bot']));
    const projected = projectMessageRepeats(filtered, { settings: { mode: 'collapse' } });

    expect(projected.visible.map((m) => (typeof m === 'string' ? m : m.id))).toEqual(['h-1']);
    expect(projected.repeats.get('h-1')?.count).toBe(2);
  });
});
