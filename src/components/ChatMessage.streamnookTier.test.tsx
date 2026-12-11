// @vitest-environment happy-dom
// Verifies StreamNook tier-aware highlight rendering in ChatMessage across all
// four display styles, all 23 built-in themes (WCAG contrast for border and
// text), over-video surface tone, precedence rules, live OFF toggle, badge
// visibility gates, and zero flash/sound behavior.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: class {},
  getCurrentWebviewWindow: () => ({ label: 'main' }),
}));

import ChatMessage from './ChatMessage';
import { NameColorToneContext } from '../hooks/useNameColor';
import { useAppStore } from '../stores/AppStore';
import { useChatUserStore } from '../stores/chatUserStore';
import * as atmospheres from '../services/atmospheres';
import { MAJOR_COLOGNE_THEME_ID } from '../services/cologneEvent';
import { applyTheme, needsLightContentOn, themes } from '../themes';
import * as notificationSound from '../utils/notificationSound';
import {
  streamnookTierColor,
  streamnookTierWashAlphaHex,
  type StreamnookHighlightTier,
} from '../utils/streamnookTierHighlight';

function parseHex(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(parseHex(fgHex));
  const l2 = relativeLuminance(parseHex(bgHex));
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function compositeOver(fgHex: string, alphaHex: string, bgHex: string): string {
  const [fr, fg, fb] = parseHex(fgHex);
  const [br, bg, bb] = parseHex(bgHex);
  const a = parseInt(alphaHex, 16) / 255;
  const mix = (f: number, b: number) =>
    Math.round(f * a + b * (1 - a))
      .toString(16)
      .padStart(2, '0');
  return `#${mix(fr, br)}${mix(fg, bg)}${mix(fb, bb)}`;
}

function normalizeColor(value: string): string {
  const trimmed = value.trim().toLowerCase();
  const rgbMatch = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(trimmed);
  if (rgbMatch) {
    const toHex = (n: string) => Number(n).toString(16).padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return trimmed;
}

function makeTierMessage(
  tier: 'ethereal' | 'mythic',
  overrides: {
    tags?: Record<string, string>;
    metadata?: Record<string, unknown>;
    user_id?: string;
    username?: string;
  } = {},
) {
  return {
    id: `msg-${tier}-1`,
    user_id: overrides.user_id ?? '101',
    username: overrides.username ?? 'tiermember',
    display_name: 'TierMember',
    color: '#A78BFA',
    badges: [],
    timestamp: '1000',
    content: 'hello world',
    provider: 'twitch',
    channel: 'chan',
    tags: {
      'user-id': overrides.user_id ?? '101',
      id: `msg-${tier}-1`,
      'room-id': 'room-1',
      ...(overrides.tags ?? {}),
    },
    segments: [{ type: 'text', content: 'hello world' }],
    metadata: {
      is_action: false,
      is_mentioned: false,
      is_first_message: false,
      is_from_shared_chat: false,
      rules_evaluated: true,
      shown_name: 'TierMember',
      streamnook_tier: {
        tier,
        color: tier === 'ethereal' ? '#A78BFA' : '#FBBF24',
      },
      ...(overrides.metadata ?? {}),
    },
  };
}

function setHighlightSettings(patch: {
  streamnook_tier_highlights?: boolean;
  display_style?: 'standard' | 'solid' | 'minimal' | 'none';
  opacity?: number;
  show_own_streamnook_badge?: boolean;
  hidden_badge_providers?: string[];
}) {
  const prev = useAppStore.getState().settings;
  useAppStore.setState({
    settings: {
      ...prev,
      chat_design: {
        ...prev.chat_design!,
        link_previews: false,
        show_chat_atmospheres: true,
        show_own_streamnook_badge: patch.show_own_streamnook_badge ?? true,
        hidden_badge_providers: patch.hidden_badge_providers ?? [],
      },
      chat_highlights: {
        phrases: [],
        ...prev.chat_highlights,
        streamnook_tier_highlights: patch.streamnook_tier_highlights ?? true,
        appearance: {
          display_style: patch.display_style ?? 'standard',
          opacity: patch.opacity ?? 20,
        },
      },
    },
  });
}

describe('ChatMessage StreamNook tier highlights', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const darkTheme = themes.find((t) => needsLightContentOn(t.palette.background))!;
    applyTheme(darkTheme);
    useChatUserStore.setState({ users: new Map(), usernameToId: new Map() });
    setHighlightSettings({ streamnook_tier_highlights: true, display_style: 'standard', opacity: 20 });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useChatUserStore.setState({ users: new Map(), usernameToId: new Map() });
    vi.restoreAllMocks();
  });

  it('meets WCAG >= 4.16:1 border and >= 4.5:1 text contrast across all 23 built-in themes', () => {
    expect(themes.length).toBeGreaterThanOrEqual(23);
    const tiers: StreamnookHighlightTier[] = ['ethereal', 'mythic'];
    for (const theme of themes) {
      const isDark = needsLightContentOn(theme.palette.background);
      const surfaces = [theme.palette.background, theme.palette.backgroundSecondary];
      const alphaHex = streamnookTierWashAlphaHex(100, isDark)!;
      for (const surface of surfaces) {
        if (!surface.startsWith('#')) continue;
        for (const tier of tiers) {
          const borderHex = streamnookTierColor(tier, isDark);
          const borderRatio = contrastRatio(borderHex, surface);
          expect(
            borderRatio,
            `${theme.id} (${surface}) ${tier} border ${borderHex} ratio ${borderRatio.toFixed(2)}`,
          ).toBeGreaterThanOrEqual(4.16);

          const washedSurface = compositeOver(borderHex, alphaHex, surface);
          const textRatio = contrastRatio(theme.palette.textPrimary, washedSurface);
          expect(
            textRatio,
            `${theme.id} (${surface}) ${tier} text ${theme.palette.textPrimary} on ${washedSurface} ratio ${textRatio.toFixed(2)}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('renders all four display styles with 2px solid border, subtle hex-alpha wash, and zero flash or sound', () => {
    const soundSpy = vi.spyOn(notificationSound, 'playSound');
    const notifySoundSpy = vi.spyOn(notificationSound, 'playNotificationSound');
    const throttledSpy = vi.spyOn(notificationSound, 'playSoundThrottled');

    const msg = makeTierMessage('ethereal');

    act(() => {
      setHighlightSettings({ streamnook_tier_highlights: true, display_style: 'standard', opacity: 20 });
      root.render(<ChatMessage message={msg as never} />);
    });
    const row = container.firstElementChild as HTMLElement;
    expect(row.style.borderLeftWidth).toBe('2px');
    expect(row.style.borderLeftStyle).toBe('solid');
    expect(normalizeColor(row.style.borderLeftColor)).toBe('#a78bfa');
    expect(row.style.paddingLeft).toBe('10px');
    expect(row.style.backgroundImage).toContain('linear-gradient(90deg');
    expect(row.style.backgroundImage).toContain('transparent 85%');
    expect(row.className).not.toMatch(/animate-(mention|reply|phrase|highlight)/);

    act(() => {
      setHighlightSettings({ streamnook_tier_highlights: true, display_style: 'solid', opacity: 20 });
      root.render(<ChatMessage message={msg as never} />);
    });
    expect(row.style.borderLeftWidth).toBe('2px');
    expect(row.style.borderLeftStyle).toBe('solid');
    expect(row.style.backgroundImage).toContain('linear-gradient(90deg');
    expect(row.style.backgroundImage).not.toContain('transparent 85%');

    act(() => {
      setHighlightSettings({ streamnook_tier_highlights: true, display_style: 'minimal', opacity: 20 });
      root.render(<ChatMessage message={msg as never} />);
    });
    expect(row.style.borderLeftWidth).toBe('2px');
    expect(row.style.borderLeftStyle).toBe('solid');
    expect(row.style.backgroundImage).toBe('');

    act(() => {
      setHighlightSettings({ streamnook_tier_highlights: true, display_style: 'none', opacity: 20 });
      root.render(<ChatMessage message={msg as never} />);
    });
    expect(row.style.borderLeftWidth).toBe('');
    expect(row.style.borderLeftStyle).toBe('');
    expect(row.style.paddingLeft).toBe('12px');
    expect(row.style.backgroundImage).toBe('');

    expect(soundSpy).not.toHaveBeenCalled();
    expect(notifySoundSpy).not.toHaveBeenCalled();
    expect(throttledSpy).not.toHaveBeenCalled();
  });

  it('uses light surface colors on light themes and respects NameColorToneContext sourceDark over video', () => {
    const lightTheme = themes.find((t) => !needsLightContentOn(t.palette.background))!;
    applyTheme(lightTheme);

    const msg = makeTierMessage('mythic');
    act(() => root.render(<ChatMessage message={msg as never} />));
    const row = container.firstElementChild as HTMLElement;
    expect(normalizeColor(row.style.borderLeftColor)).toBe('#92400e');

    act(() =>
      root.render(
        <NameColorToneContext.Provider value={true}>
          <ChatMessage message={msg as never} />
        </NameColorToneContext.Provider>,
      ),
    );
    const overVideoRow = container.firstElementChild as HTMLElement;
    expect(normalizeColor(overVideoRow.style.borderLeftColor)).toBe('#fbbf24');
  });

  it('moves a name that cannot hold 4.5:1 on the washed ground, on every theme', () => {
    const nameOf = (): string => {
      const label = [...container.querySelectorAll('bdi')].find((node) => node.textContent === 'TierMember');
      return normalizeColor((label!.parentElement as HTMLElement).style.color);
    };
    for (const theme of themes) {
      const ground = theme.palette.background;
      if (!/^#[0-9a-f]{6}$/i.test(ground)) continue;
      applyTheme(theme);
      const isDark = needsLightContentOn(ground);
      for (const tier of ['ethereal', 'mythic'] as const) {
        const msg = makeTierMessage(tier);
        msg.color = '#C47A00';
        act(() => root.render(<ChatMessage message={msg as never} />));
        const alphaHex = streamnookTierWashAlphaHex(100, isDark)!;
        const washedGround = compositeOver(streamnookTierColor(tier, isDark), alphaHex, ground);
        expect(contrastRatio(nameOf(), washedGround), `${theme.id} ${tier} name ${nameOf()}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('clears tier highlight immediately on already-mounted rows when toggled OFF and obeys badge visibility gates', () => {
    const msg = makeTierMessage('ethereal');
    act(() => root.render(<ChatMessage message={msg as never} />));
    const row = container.firstElementChild as HTMLElement;
    expect(row.style.borderLeftWidth).toBe('2px');
    expect(row.style.borderLeftStyle).toBe('solid');

    act(() => {
      setHighlightSettings({ streamnook_tier_highlights: false, display_style: 'standard', opacity: 20 });
    });
    expect(row.style.borderLeftWidth).toBe('');
    expect(row.style.borderLeftStyle).toBe('');
    expect(row.style.backgroundImage).toBe('');

    act(() => {
      setHighlightSettings({
        streamnook_tier_highlights: true,
        display_style: 'standard',
        hidden_badge_providers: ['streamnook'],
      });
    });
    expect(row.style.borderLeftWidth).toBe('');
    expect(row.style.backgroundImage).toBe('');

    const ownMsg = makeTierMessage('ethereal', { metadata: { is_own: true } });
    act(() => {
      setHighlightSettings({
        streamnook_tier_highlights: true,
        display_style: 'standard',
        show_own_streamnook_badge: false,
      });
      root.render(<ChatMessage message={ownMsg as never} />);
    });
    const ownRow = container.firstElementChild as HTMLElement;
    expect(ownRow.style.borderLeftWidth).toBe('');
    expect(ownRow.style.backgroundImage).toBe('');
  });

  it('yields to mention, reply, phrase, isHighlighted, suspicious, redemption, shared chat, atmosphere wash, and cologne frame', async () => {
    const cases: Array<{ name: string; msg: ReturnType<typeof makeTierMessage>; isHighlighted?: boolean }> = [
      { name: 'mention', msg: makeTierMessage('ethereal', { metadata: { is_mentioned: true } }) },
      { name: 'reply', msg: makeTierMessage('ethereal', { metadata: { is_reply_to_me: true } }) },
      {
        name: 'phrase',
        msg: makeTierMessage('ethereal', {
          metadata: { highlight: { rule_id: 'r1', kind: 'phrase', color: '#22c55e', cooldown_ms: 0 } },
        }),
      },
      { name: 'isHighlighted prop', msg: makeTierMessage('ethereal'), isHighlighted: true },
      { name: 'suspicious', msg: makeTierMessage('ethereal', { metadata: { suspicious: 'monitored' } }) },
      { name: 'redemption', msg: makeTierMessage('ethereal', { tags: { 'custom-reward-id': 'rew-1' } }) },
      {
        name: 'shared chat',
        msg: makeTierMessage('ethereal', {
          tags: { 'source-room-id': 'other-room', 'room-id': 'room-1' },
          metadata: { is_from_shared_chat: true, source_room_id: 'other-room' },
        }),
      },
    ];

    for (const c of cases) {
      await act(async () => {
        root.render(<ChatMessage message={c.msg as never} isHighlighted={c.isHighlighted} />);
        await Promise.resolve();
      });
      const row = container.firstElementChild as HTMLElement;
      expect(row.style.borderLeftWidth, c.name).not.toBe('2px');
    }

    const mockAtmospheres: Record<string, atmospheres.Atmosphere> = {
      aurora: {
        id: 'aurora',
        name: 'Aurora',
        accent: '45, 212, 191',
        swatch: '#10b981',
        baseColor: '#04070c',
        imageProfilePortrait: false,
        motion: 'aurora',
        chatEdge: 'none',
        chatFrost: false,
        unlock: { kind: 'subscriber' },
      },
      [MAJOR_COLOGNE_THEME_ID]: {
        id: MAJOR_COLOGNE_THEME_ID,
        name: 'Cologne',
        accent: '214, 177, 92',
        swatch: '#0a1322',
        baseColor: '#0a1322',
        imageProfilePortrait: false,
        motion: 'drift',
        chatEdge: 'none',
        chatFrost: false,
        unlock: { kind: 'accolade', accoladeId: 'cs2_major_cologne_2026' },
        kind: 'cologne-chrome',
        chromeTexture: 'https://example.com/tex.png',
        chromeFrame: 'https://example.com/frame.png',
      },
    };
    vi.spyOn(atmospheres, 'getAtmosphere').mockImplementation((id) => (id ? (mockAtmospheres[id] ?? null) : null));

    const atmMsg = makeTierMessage('ethereal', { user_id: '101', username: 'atmuser' });
    act(() => {
      useChatUserStore.setState({
        users: new Map([
          [
            '101',
            {
              userId: '101',
              username: 'atmuser',
              displayName: 'AtmUser',
              color: '#fff',
              lastSeen: 1,
              atmosphereId: 'aurora',
              cologne: null,
            },
          ],
          [
            '202',
            {
              userId: '202',
              username: 'cologneuser',
              displayName: 'CologneUser',
              color: '#fff',
              lastSeen: 1,
              atmosphereId: null,
              cologne: { coin: false, frame: true },
            },
          ],
        ]),
        usernameToId: new Map([
          ['atmuser', '101'],
          ['cologneuser', '202'],
        ]),
      });
      root.render(<ChatMessage message={atmMsg as never} />);
    });
    const atmRow = container.firstElementChild as HTMLElement;
    expect(atmRow.style.borderLeftWidth).toBe('2px');
    expect(atmRow.style.backgroundImage).toBe('');

    const cologneMsg = makeTierMessage('mythic', { user_id: '202', username: 'cologneuser' });
    act(() => root.render(<ChatMessage message={cologneMsg as never} />));
    const cologneRow = container.firstElementChild as HTMLElement;
    expect(cologneRow.style.borderLeftWidth).toBe('');
    expect(cologneRow.style.backgroundImage).toBe('');
  });
});
