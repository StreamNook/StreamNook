// @vitest-environment happy-dom
import { act, forwardRef, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  motion: {
    div: forwardRef<HTMLDivElement, { children?: ReactNode; className?: string; style?: CSSProperties }>(
      function MotionDiv({ children, className, style }, ref) {
        return (
          <div ref={ref} className={className} style={style}>
            {children}
          </div>
        );
      },
    ),
  },
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  convertFileSrc: (p: string) => p,
}));

vi.mock('./PinnedChatter', () => ({
  PinnedChatter: ({ name }: { name: string }) => <span>{name}</span>,
}));

import { useAppStore } from '../../stores/AppStore';
import { ReplyContextCard } from './ReplyContextCard';

function makeRow() {
  return {
    id: 'm1',
    user_id: '2',
    username: 'alice',
    display_name: 'Alice',
    color: '#ff69b4',
    badges: [],
    timestamp: '1000',
    content: 'Secret7tv Public7tv',
    provider: 'twitch' as const,
    channel: 'chan',
    tags: { 'user-id': '2', id: 'm1' },
    segments: [
      {
        type: 'emote' as const,
        content: 'Secret7tv',
        emote_id: 'u1',
        emote_url: 'https://cdn.7tv.app/emote/u1/2x.webp',
        is_unlisted: true,
      },
      { type: 'text' as const, content: ' ' },
      {
        type: 'emote' as const,
        content: 'Public7tv',
        emote_id: 'p1',
        emote_url: 'https://cdn.7tv.app/emote/p1/2x.webp',
        is_unlisted: false,
      },
    ],
  };
}

describe('ReplyContextCard unlisted 7TV blur', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const prev = useAppStore.getState().settings;
    useAppStore.setState({
      settings: {
        ...prev,
        chat_design: {
          ...prev.chat_design!,
          blur_unlisted_7tv_emotes: true,
        },
      },
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('blurs only unlisted 7TV emotes in quoted reply content when enabled', () => {
    act(() => {
      root.render(<ReplyContextCard username="alice" row={makeRow() as never} onCancel={() => {}} />);
    });

    const blurred = container.querySelectorAll('[data-unlisted-blurred="true"]');
    expect(blurred.length).toBe(1);
    const unlistedImg = blurred[0].querySelector('img[alt="Secret7tv"]') as HTMLImageElement | null;
    expect(unlistedImg).not.toBeNull();
    expect(unlistedImg!.style.filter).toContain('blur(5px)');

    const listedImg = container.querySelector('img[alt="Public7tv"]') as HTMLImageElement | null;
    expect(listedImg).not.toBeNull();
    expect(listedImg!.style.filter).toBe('');
  });

  it('leaves unlisted emotes unblurred when blur_unlisted_7tv_emotes is off', () => {
    const prev = useAppStore.getState().settings;
    useAppStore.setState({
      settings: {
        ...prev,
        chat_design: {
          ...prev.chat_design!,
          blur_unlisted_7tv_emotes: false,
        },
      },
    });

    act(() => {
      root.render(<ReplyContextCard username="alice" row={makeRow() as never} onCancel={() => {}} />);
    });

    expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
    const unlistedImg = container.querySelector('img[alt="Secret7tv"]') as HTMLImageElement | null;
    expect(unlistedImg).not.toBeNull();
    expect(unlistedImg!.style.filter).toBe('');
  });
});
