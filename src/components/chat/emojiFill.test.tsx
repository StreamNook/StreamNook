// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EmoteProviderLogo from './EmoteProviderLogo';
import EmoteSearchList from './EmoteSearchList';
import EmoteThumb from './EmoteThumb';
import { MobileEmoteCarousel } from '../../mobile/chat/MobileEmoteCarousel';
import type { EmoteMatchRow } from '../../services/emoteMatch';
import { useAppStore } from '../../stores/AppStore';
import type { EmoteTabCandidate } from '../../utils/chatInputWord';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

let host: HTMLDivElement;
let root: Root;
let originalSettings: ReturnType<typeof useAppStore.getState>['settings'];

function setEmojiStyle(emojiStyle: 'system' | 'apple' | 'google' | 'twitter' | 'facebook') {
  const prev = useAppStore.getState().settings;
  useAppStore.setState({
    settings: {
      ...prev,
      chat_design: {
        ...(prev.chat_design as NonNullable<typeof prev.chat_design>),
        emoji_style: emojiStyle,
      },
    },
  });
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  originalSettings = useAppStore.getState().settings;
  setEmojiStyle('apple');
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAppStore.setState({ settings: originalSettings });
  vi.restoreAllMocks();
});

describe('EmoteProviderLogo emoji support', () => {
  it('uses theme-aware amber Tailwind classes without inline color when tinted', () => {
    act(() => {
      root.render(<EmoteProviderLogo provider="emoji" tinted className="w-3 h-3" />);
    });
    const svg = host.querySelector('svg')!;
    const cls = svg.getAttribute('class') ?? '';
    expect(cls).toContain('text-[#f59e0b]');
    expect(cls).toContain('[html[data-theme-tone=light]_&]:text-[#92400e]');
    expect(cls).toContain('w-3 h-3');
    expect(svg.style.color).toBe('');
  });

  it('omits amber tint classes when untinted and keeps inline brand color on other providers', () => {
    act(() => {
      root.render(
        <div>
          <EmoteProviderLogo provider="emoji" className="w-3 h-3" />
          <EmoteProviderLogo provider="twitch" tinted className="w-3 h-3" />
        </div>,
      );
    });
    const [emojiSvg, twitchSvg] = host.querySelectorAll('svg');
    expect(emojiSvg.getAttribute('class') ?? '').not.toContain('text-[#f59e0b]');
    expect(emojiSvg.style.color).toBe('');
    expect(twitchSvg.style.color).toBeTruthy();
  });
});

describe('EmoteThumb Unicode emoji rendering', () => {
  it('retries toggled -fe0f.png on error then falls back to native glyph and resets on prop change', () => {
    const heart = {
      id: 'emoji:2764',
      name: ':heart:',
      url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/2764-fe0f.png',
      provider: 'emoji' as const,
      insertText: '\u2764\uFE0F',
    };
    const fire = {
      id: 'emoji:1f525',
      name: ':fire:',
      url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/1f525.png',
      provider: 'emoji' as const,
      insertText: '\u{1F525}',
    };

    act(() => {
      root.render(<EmoteThumb emote={heart} size={26} />);
    });
    const img1 = host.querySelector('img')!;
    expect(img1.src).toContain('/2764-fe0f.png');

    act(() => {
      img1.dispatchEvent(new Event('error'));
    });
    const img2 = host.querySelector('img')!;
    expect(img2.src).toContain('/2764.png');

    act(() => {
      img2.dispatchEvent(new Event('error'));
    });
    expect(host.querySelector('img')).toBeNull();
    const glyph = host.querySelector('span[role="img"]')!;
    expect(glyph.textContent).toBe('\u2764\uFE0F');
    expect(glyph.getAttribute('aria-label')).toBe(':heart:');

    act(() => {
      root.render(<EmoteThumb emote={fire} size={26} />);
    });
    const fireImg = host.querySelector('img')!;
    expect(fireImg.src).toContain('/1f525.png');

    act(() => {
      fireImg.dispatchEvent(new Event('error'));
    });
    expect(host.querySelector('img')!.src).toContain('/1f525-fe0f.png');
  });

  it('renders native glyph directly when emoji_style is system', () => {
    setEmojiStyle('system');
    act(() => {
      root.render(
        <EmoteThumb
          emote={{
            id: 'emoji:1f525',
            name: ':fire:',
            url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/1f525.png',
            provider: 'emoji',
            insertText: '\u{1F525}',
          }}
          size={26}
        />,
      );
    });
    expect(host.querySelector('img')).toBeNull();
    const glyph = host.querySelector('span[role="img"]')!;
    expect(glyph.textContent).toBe('\u{1F525}');
  });

  it('uses Twemoji SVG when emoji_style is twitter and falls straight to glyph on error', () => {
    setEmojiStyle('twitter');
    act(() => {
      root.render(
        <EmoteThumb
          emote={{
            id: 'emoji:2764-200d-1f525',
            name: ':heart_on_fire:',
            url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/2764-fe0f-200d-1f525.png',
            provider: 'emoji',
            insertText: '\u2764\uFE0F\u200D\u{1F525}',
          }}
          size={26}
        />,
      );
    });
    const img = host.querySelector('img')!;
    expect(img.src).toContain('/2764-fe0f-200d-1f525.svg');

    act(() => {
      img.dispatchEvent(new Event('error'));
    });
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('span[role="img"]')!.textContent).toBe('\u2764\uFE0F\u200D\u{1F525}');
  });
});

describe('EmoteSearchList Unicode emoji row', () => {
  it('renders emoji row with theme-aware source badge and selects insertText on mousedown', () => {
    const onSelect = vi.fn();
    const row: EmoteMatchRow = {
      id: 'emoji:1f525',
      name: ':fire:',
      insertText: '\u{1F525}',
      url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/1f525.png',
      provider: 'emoji',
      sourceLabel: 'Emoji',
      sourceDetail: 'Emoji',
      matchAt: 1,
      matchLen: 4,
    };
    act(() => {
      root.render(
        <EmoteSearchList
          id="emote-list"
          query=":fire"
          rows={[row]}
          total={1}
          ready
          selectedIndex={0}
          onSelect={onSelect}
          onSelectedIndexChange={() => {}}
        />,
      );
    });
    const option = host.querySelector('[role="option"]')!;
    const badge = option.querySelector('span.bg-textPrimary\\/\\[0\\.06\\]');
    expect(badge).not.toBeNull();
    expect(badge!.className).toContain('text-textMuted');
    expect(badge!.textContent).toContain('Emoji');
    const logo = badge!.querySelector('svg')!;
    expect(logo.getAttribute('class') ?? '').toContain('text-[#f59e0b]');

    act(() => {
      option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].insertText).toBe('\u{1F525}');
  });
});

describe('MobileEmoteCarousel Unicode emoji and non-emoji tiles', () => {
  it('sizes emoji tiles at 36px, preserves full 52px sizing on non-emoji emotes, and selects insertText', () => {
    const onSelect = vi.fn();
    const candidates: EmoteTabCandidate[] = [
      {
        name: ':fire:',
        insertText: '\u{1F525}',
        sourceLabel: 'Emoji',
        sourceDetail: 'Emoji',
        priority: 0,
        emote: {
          id: 'emoji:1f525',
          name: ':fire:',
          url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/1f525.png',
          provider: 'emoji',
        },
      },
      {
        name: 'Clap',
        sourceLabel: '7TV',
        sourceDetail: 'Channel',
        priority: 1,
        emote: {
          id: 's-clap',
          name: 'Clap',
          url: 'https://cdn.7tv.app/emote/s-clap/2x.webp',
          provider: '7tv',
        },
      },
    ];

    act(() => {
      root.render(<MobileEmoteCarousel candidates={candidates} onSelect={onSelect} />);
    });

    const buttons = host.querySelectorAll<HTMLButtonElement>('button');
    expect(buttons).toHaveLength(2);

    const emojiImg = buttons[0].querySelector('img')!;
    expect(emojiImg.style.maxWidth).toBe('36px');
    expect(emojiImg.style.maxHeight).toBe('36px');

    const nonEmojiImg = buttons[1].querySelector('img')!;
    expect(nonEmojiImg.className).toContain('max-w-full');
    expect(nonEmojiImg.className).toContain('max-h-full');
    expect(nonEmojiImg.style.maxWidth).toBe('');

    const footerLogo = host.querySelector('svg')!;
    expect(footerLogo.getAttribute('class') ?? '').toContain('text-[#f59e0b]');

    act(() => {
      buttons[0].click();
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].insertText).toBe('\u{1F525}');
  });
});
