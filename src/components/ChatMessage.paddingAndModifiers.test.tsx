/**
 * Render tests for ChatMessage padding styles (Cozy/Compact/Twitch, gift-to-me,
 * Cologne frame) and show_emote_modifier_text rendering contracts.
 */
// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  };
  const noop = () => {};
  const el = () => ({
    style: {},
    dataset: {} as Record<string, string>,
    setAttribute: noop,
    appendChild: noop,
    classList: { add: noop, remove: noop, toggle: noop },
    addEventListener: noop,
    removeEventListener: noop,
  });
  const g = globalThis as Record<string, unknown>;
  g.localStorage = storage;
  g.sessionStorage = storage;
  g.document = {
    documentElement: el(),
    body: el(),
    head: el(),
    createElement: el,
    addEventListener: noop,
    removeEventListener: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    visibilityState: 'visible',
    fonts: { ready: Promise.resolve() },
  };
  g.window = Object.assign(globalThis, {
    location: { hash: '', href: 'http://localhost/', origin: 'http://localhost', search: '' },
    addEventListener: noop,
    removeEventListener: noop,
    matchMedia: () => ({
      matches: false,
      addEventListener: noop,
      removeEventListener: noop,
      addListener: noop,
      removeListener: noop,
    }),
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0),
    cancelAnimationFrame: noop,
    __TAURI_INTERNALS__: {
      invoke: () => Promise.resolve(null),
      transformCallback: () => 0,
      metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
    },
  });
  if (!g.navigator) g.navigator = { userAgent: 'node', platform: 'Win32', language: 'en-US' };
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(null)),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(() => Promise.resolve(() => {})), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: class {},
  getCurrentWebviewWindow: () => ({ label: 'main' }),
}));

import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import ChatMessage from './ChatMessage';
import { useAppStore } from '../stores/AppStore';
import { useChatUserStore } from '../stores/chatUserStore';

const MOD_HIDDEN = 1;
const MOD_FLIP_X = 1 << 1;
const MOD_PREFIX = 1 << 18;
const MOD_BTTV_WIDE = 1 << 19;

const baseEmote = (name: string) => ({
  type: 'emote',
  content: name,
  emote_id: '01GB4CK01800090V9B3D8CGEEX',
  emote_url: 'https://cdn.7tv.app/emote/01GB4CK01800090V9B3D8CGEEX/2x.avif',
});

function renderMsg(
  overrides: Record<string, unknown>,
  design: Record<string, unknown> = {},
): string {
  const initial = useAppStore.getInitialState() as unknown as { settings: Record<string, unknown> };
  initial.settings.chat_design = {
    message_spacing: 8,
    padding_style: 'cozy',
    link_previews: false,
    compact_emote_tooltips: true,
    show_chat_atmospheres: true,
    ...design,
  };
  const baseMessage = {
    id: 'msg-1',
    user_id: '101',
    username: 'viewer',
    display_name: 'Viewer',
    color: '#FF69B4',
    badges: [],
    timestamp: '1000',
    content: 'hello world',
    provider: 'twitch',
    channel: 'chan',
    tags: { 'user-id': '101', id: 'msg-1' },
    segments: [{ type: 'text', content: 'hello world' }],
    metadata: {
      is_action: false,
      is_mentioned: false,
      is_first_message: false,
      is_from_shared_chat: false,
      shown_name: 'Viewer',
      rules_evaluated: true,
      has_words: true,
    },
  };
  return renderToStaticMarkup(
    createElement(ChatMessage, { message: { ...baseMessage, ...overrides } as never }),
  );
}

describe('ChatMessage padding style', () => {
  it('applies Cozy, Compact, and Twitch padding to normal chat rows', () => {
    const cozy = renderMsg({}, { padding_style: 'cozy', message_spacing: 8 });
    expect(cozy).toContain('padding-left:12px;padding-right:12px;padding-top:4px;padding-bottom:4px');
    expect(cozy).not.toMatch(/class="[^"]*\bpx-3\b/);

    const compact = renderMsg({}, { padding_style: 'compact', message_spacing: 8 });
    expect(compact).toContain('padding-left:8px;padding-right:8px;padding-top:2px;padding-bottom:2px');

    const twitch = renderMsg({}, { padding_style: 'twitch', message_spacing: 8 });
    expect(twitch).toContain('padding-left:20px;padding-right:20px;padding-top:5px;padding-bottom:5px');
  });

  it('aligns gift-to-me left padding with padding_style minus 4px border width', () => {
    const giftOverrides = {
      tags: {
        'user-id': '202',
        id: 'gift-1',
        'msg-id': 'subgift',
        'system-msg': 'Gifter gifted a Tier 1 sub to Viewer!',
        'msg-param-sub-plan': '1000',
      },
      metadata: {
        is_action: false,
        is_mentioned: true,
        is_first_message: false,
        is_from_shared_chat: false,
        shown_name: 'Gifter',
        rules_evaluated: true,
      },
    };

    const compactGift = renderMsg(giftOverrides, { padding_style: 'compact', message_spacing: 8 });
    expect(compactGift).toContain('padding-left:4px;padding-right:8px;padding-top:2px;padding-bottom:2px');

    const twitchGift = renderMsg(giftOverrides, { padding_style: 'twitch', message_spacing: 8 });
    expect(twitchGift).toContain('padding-left:16px;padding-right:20px;padding-top:5px;padding-bottom:5px');
  });

  it('preserves Cologne frame 18px padding override regardless of padding_style', () => {
    const initialUsers = useChatUserStore.getInitialState().users;
    initialUsers.set('303', {
      userId: '303',
      username: 'viewer',
      displayName: 'Viewer',
      color: '#FF69B4',
      lastSeen: 1,
      cologne: { coin: false, frame: true },
    });
    try {
      const html = renderMsg(
        { user_id: '303', tags: { 'user-id': '303', id: 'msg-cologne' } },
        { padding_style: 'compact', message_spacing: 8 },
      );
      expect(html).toContain('padding-left:18px;padding-right:18px;padding-top:7px;padding-bottom:7px;min-height:36px');
    } finally {
      initialUsers.delete('303');
    }
  });
});

describe('ChatMessage show_emote_modifier_text', () => {
  const modifiedSegments = [
    { type: 'text', content: 'look ' },
    {
      ...baseEmote('w!'),
      is_zero_width: true,
      modifier_flags: MOD_PREFIX | MOD_HIDDEN | MOD_BTTV_WIDE,
    },
    { type: 'text', content: ' ' },
    baseEmote('KEKW'),
    { type: 'text', content: ' ' },
    {
      ...baseEmote('ffzX'),
      is_zero_width: true,
      modifier_flags: MOD_HIDDEN | MOD_FLIP_X,
    },
    { type: 'text', content: ' ' },
    {
      ...baseEmote('cvHazmat'),
      is_zero_width: true,
    },
  ];

  it('hides modifier text by default', () => {
    const html = renderMsg({ segments: modifiedSegments }, { show_emote_modifier_text: false });
    expect(html).not.toContain('ml-1 text-[0.82em] text-textMuted select-text');
  });

  it('shows only MOD_HIDDEN contributing modifiers outside Tooltip and emote words without opacity-80', () => {
    const html = renderMsg(
      { segments: modifiedSegments },
      { show_emote_modifier_text: true, emote_words: 'under' },
    );
    const modSpan = '<span class="ml-1 text-[0.82em] text-textMuted select-text">w! ffzX</span>';
    expect(html).toContain(modSpan);
    expect(html).not.toContain('opacity-80');
    expect(html).not.toContain('w! ffzX cvHazmat');

    const wordIdx = html.indexOf('sn-emote-word-under');
    const modIdx = html.indexOf(modSpan);
    expect(wordIdx).toBeGreaterThan(-1);
    expect(modIdx).toBeGreaterThan(wordIdx);
    const wordCloseIdx = html.indexOf('</span></span>', wordIdx);
    expect(modIdx).toBeGreaterThan(wordCloseIdx);
  });

  it('omits modifier text on giant solo emotes', () => {
    const html = renderMsg(
      {
        tags: { 'user-id': '101', id: 'msg-giant', 'msg-id': 'gigantified-emote-message' },
        segments: [
          {
            ...baseEmote('w!'),
            is_zero_width: true,
            modifier_flags: MOD_PREFIX | MOD_HIDDEN | MOD_BTTV_WIDE,
          },
          { type: 'text', content: ' ' },
          baseEmote('KEKW'),
        ],
      },
      { show_emote_modifier_text: true, giant_emotes: true },
    );
    expect(html).not.toContain('ml-1 text-[0.82em] text-textMuted select-text');
  });

  it('excludes FFZ hidden modifiers when ffz_emote_effects is off', () => {
    const html = renderMsg(
      { segments: modifiedSegments },
      { show_emote_modifier_text: true, ffz_emote_effects: false },
    );
    expect(html).toContain('<span class="ml-1 text-[0.82em] text-textMuted select-text">w!</span>');
    expect(html).not.toContain('>w! ffzX<');
  });
});
