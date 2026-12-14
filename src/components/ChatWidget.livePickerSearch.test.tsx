// @vitest-environment happy-dom
import {
  act,
  createElement,
  forwardRef,
  type ForwardRefExoticComponent,
  type ReactNode,
  type RefAttributes,
} from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => {
  type MockMotionComp = ForwardRefExoticComponent<Record<string, unknown> & RefAttributes<HTMLElement>>;
  const cache = new Map<string, MockMotionComp>();
  const MOTION_PROPS = new Set([
    'initial', 'animate', 'exit', 'transition', 'variants',
    'whileHover', 'whileTap', 'layout', 'onAnimationComplete',
  ]);
  const motion = new Proxy(
    {},
    {
      get(_target, prop: string) {
        const cached = cache.get(prop);
        if (cached) return cached;
        const created = forwardRef<HTMLElement, Record<string, unknown>>(function MockMotion(props, ref) {
          const { children } = props;
          const rest: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(props)) {
            if (k !== 'children' && !MOTION_PROPS.has(k)) rest[k] = v;
          }
          return createElement(prop, { ...rest, ref }, children as ReactNode);
        });
        cache.set(prop, created);
        return created;
      },
    },
  );
  return {
    AnimatePresence: ({ children }: { children?: ReactNode }) => children ?? null,
    MotionConfig: ({ children }: { children?: ReactNode }) => children ?? null,
    useReducedMotion: () => false,
    motion,
  };
});

const hoisted = vi.hoisted(() => ({
  chat: {
    connectChat: vi.fn(),
    sendMessage: vi.fn(),
    setPaused: vi.fn(),
    isConnected: true,
    roomState: { subsOnly: false, modes: null },
    userBadges: '',
  },
  isSevenTvEditor: false,
  lastPickerProps: null as null | {
    open: boolean;
    onClose: () => void;
    composerRef?: { current: HTMLElement | null };
    externalQuery?: string;
    onDismissExternalQuery?: () => void;
    onInsert: (text: string, meta?: { fromExternalQuery?: boolean }) => void;
  },
}));

vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => hoisted.chat }));
vi.mock('./chat/EmotePickerPanel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./chat/EmotePickerPanel')>();
  return {
    ...actual,
    EmotePickerPanel: (props: {
      open: boolean;
      onClose: () => void;
      composerRef?: { current: HTMLElement | null };
      externalQuery?: string;
      onDismissExternalQuery?: () => void;
      onInsert: (text: string, meta?: { fromExternalQuery?: boolean }) => void;
    }) => {
      hoisted.lastPickerProps = props;
      if (!props.open) return null;
      return (
        <div data-testid="mock-emote-picker" data-external-query={props.externalQuery ?? ''}>
          <button
            type="button"
            data-testid="pick-live-emote"
            onClick={() => props.onInsert('peepoHey', { fromExternalQuery: Boolean(props.externalQuery) })}
          >
            peepoHey
          </button>
        </div>
      );
    },
  };
});

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn((command: string) => {
    if (command === 'get_chat_restriction') return Promise.resolve(null);
    if (command === 'seventv_is_editor_for_channel') return Promise.resolve(hoisted.isSevenTvEditor);
    if (command === 'emote_match') {
      return Promise.resolve({
        rows: [{ id: '1', name: 'peepoHey', url: 'https://example.invalid/p.png', provider: '7tv', scope: 'channel' }],
        total: 1,
        ready: true,
        counts: { '7tv': 1 },
      });
    }
    return new Promise(() => {});
  }),
}));

vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

import { invoke } from '@tauri-apps/api/core';
import { useAccountRosterStore } from '../stores/accountRosterStore';
import { useAppStore } from '../stores/AppStore';
import ChatWidget from './ChatWidget';

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let prevUser: ReturnType<typeof useAppStore.getState>['currentUser'];
let prevSettings: ReturnType<typeof useAppStore.getState>['settings'];
let prevRoster: ReturnType<typeof useAccountRosterStore.getState>['roster'];

async function typeInBox(box: HTMLTextAreaElement, value: string, caret = value.length) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
    box.setSelectionRange(caret, caret);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeEach(() => {
  mockWindows('multichat-default');
  hoisted.isSevenTvEditor = false;
  hoisted.lastPickerProps = null;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  prevUser = useAppStore.getState().currentUser;
  prevSettings = useAppStore.getState().settings;
  prevRoster = useAccountRosterStore.getState().roster;
  vi.mocked(invoke).mockClear();
  useAccountRosterStore.setState({ roster: null });
  useAppStore.setState({
    currentUser: { username: 'viewer', user_id: '1', access_token: '' },
    settings: {
      ...prevSettings,
      chat_input: {
        ...prevSettings.chat_input,
        emote_colon_search_enabled: true,
        emote_suggest_on_type: true,
        emote_picker_live_search: true,
      },
    },
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  clearMocks();
  useAppStore.setState({ currentUser: prevUser, settings: prevSettings });
  useAccountRosterStore.setState({ roster: prevRoster });
});

describe('ChatWidget live picker search and 7TV editor slash autocomplete', () => {
  it('mirrors active word into open picker, suppresses emoteList, replaces active word on pick, and closes on Escape', async () => {
    await act(async () => {
      root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />);
    });

    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const deckBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Emotes, GIFs and commands"]')!;
    await act(async () => {
      deckBtn.click();
    });

    expect(hoisted.lastPickerProps?.open).toBe(true);
    expect(hoisted.lastPickerProps?.composerRef?.current).toBe(box);

    await typeInBox(box, 'hello :pep');
    expect(hoisted.lastPickerProps?.externalQuery).toBe('pep');
    expect(box.getAttribute('aria-expanded')).toBe('false');

    const pickBtn = host.querySelector<HTMLButtonElement>('[data-testid="pick-live-emote"]')!;
    await act(async () => {
      pickBtn.click();
    });

    expect(box.value).toBe('hello peepoHey ');
    expect(hoisted.lastPickerProps?.open).toBe(true);
    expect(hoisted.lastPickerProps?.externalQuery).toBeUndefined();

    await act(async () => {
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(hoisted.lastPickerProps?.open).toBe(false);
  });

  it('never filters from text that was already in the box when the picker opened', async () => {
    await act(async () => {
      root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />);
    });
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    await typeInBox(box, 'hello pep');
    const deckBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Emotes, GIFs and commands"]')!;
    await act(async () => {
      deckBtn.click();
    });
    expect(hoisted.lastPickerProps?.open).toBe(true);
    expect(hoisted.lastPickerProps?.externalQuery).toBeUndefined();

    await typeInBox(box, 'hello pep kapp');
    expect(hoisted.lastPickerProps?.externalQuery).toBe('kapp');

    await act(async () => {
      hoisted.lastPickerProps?.onDismissExternalQuery?.();
    });
    expect(hoisted.lastPickerProps?.externalQuery).toBeUndefined();

    await typeInBox(box, 'hello pep kappa');
    expect(hoisted.lastPickerProps?.externalQuery).toBe('kappa');

    const pickBtn = host.querySelector<HTMLButtonElement>('[data-testid="pick-live-emote"]')!;
    await act(async () => {
      pickBtn.click();
    });
    expect(box.value).toBe('hello pep peepoHey ');
  });

  it('shows /add, /remove, /alias in slash autocomplete only for accepted Twitch 7TV editors', async () => {
    hoisted.isSevenTvEditor = false;
    await act(async () => {
      root.render(<ChatWidget channelOverride={{ user_login: 'room-non-editor', user_id: '20' }} />);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    await typeInBox(box, '/add');
    expect(host.textContent).not.toContain("Add a 7TV emote to this channel's set");

    act(() => root.unmount());
    root = createRoot(host);
    hoisted.isSevenTvEditor = true;
    await act(async () => {
      root.render(<ChatWidget channelOverride={{ user_login: 'room-editor', user_id: '21' }} />);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const box2 = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    await typeInBox(box2, '/add');
    expect(host.textContent).toContain("Add a 7TV emote to this channel's set");
    await typeInBox(box2, '/alias');
    expect(host.textContent).toContain("Rename a 7TV emote in this channel's set");
    await typeInBox(box2, '/remove');
    expect(host.textContent).toContain("Remove a 7TV emote from this channel's set");
  });

  it('re-fetches 7TV editor access and updates /add live when 7TV auth connects or disconnects', async () => {
    hoisted.isSevenTvEditor = false;
    useAccountRosterStore.setState({
      roster: {
        main: [],
        extras: [
          {
            id: 'seventv',
            status: 'not_connected',
            name: null,
            handle: null,
            avatar_url: null,
            account_id: null,
          },
        ],
      },
    });

    await act(async () => {
      root.render(<ChatWidget channelOverride={{ user_login: 'room-live-auth', user_id: '22' }} />);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const editorCalls = () =>
      vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'seventv_is_editor_for_channel').length;
    expect(editorCalls()).toBe(1);

    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    await typeInBox(box, '/add');
    expect(host.textContent).not.toContain("Add a 7TV emote to this channel's set");

    hoisted.isSevenTvEditor = true;
    await act(async () => {
      useAccountRosterStore.setState({
        roster: {
          main: [],
          extras: [
            {
              id: 'seventv',
              status: 'connected',
              name: 'viewer',
              handle: 'viewer',
              avatar_url: null,
              account_id: '7tv-user-1',
            },
          ],
        },
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(editorCalls()).toBe(2);
    await typeInBox(box, '');
    await typeInBox(box, '/add');
    expect(host.textContent).toContain("Add a 7TV emote to this channel's set");

    hoisted.isSevenTvEditor = false;
    await act(async () => {
      useAccountRosterStore.setState({
        roster: {
          main: [],
          extras: [
            {
              id: 'seventv',
              status: 'not_connected',
              name: null,
              handle: null,
              avatar_url: null,
              account_id: null,
            },
          ],
        },
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(editorCalls()).toBe(3);
    await typeInBox(box, '');
    await typeInBox(box, '/add');
    expect(host.textContent).not.toContain("Add a 7TV emote to this channel's set");
  });

  it('recomputes an open slash list when the 7TV editor answer lands and labels those commands', async () => {
    hoisted.isSevenTvEditor = false;
    useAccountRosterStore.setState({
      roster: {
        main: [],
        extras: [
          { id: 'seventv', status: 'not_connected', name: null, handle: null, avatar_url: null, account_id: null },
        ],
      },
    });
    await act(async () => {
      root.render(<ChatWidget channelOverride={{ user_login: 'room-late-answer', user_id: '23' }} />);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    await typeInBox(box, '/ad');
    expect(host.textContent).not.toContain("Add a 7TV emote to this channel's set");

    hoisted.isSevenTvEditor = true;
    await act(async () => {
      useAccountRosterStore.setState({
        roster: {
          main: [],
          extras: [
            { id: 'seventv', status: 'connected', name: 'viewer', handle: 'viewer', avatar_url: null, account_id: '7tv-user-1' },
          ],
        },
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(box.value).toBe('/ad');
    expect(host.textContent).toContain("Add a 7TV emote to this channel's set");
    expect(host.textContent).toContain('7TV editor');
  });
});
