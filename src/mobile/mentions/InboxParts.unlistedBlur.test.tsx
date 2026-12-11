// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { useAppStore } from '../../stores/AppStore';
import type { MentionPart } from '../../types';
import { InboxParts } from './InboxParts';

const sampleParts: MentionPart[] = [
  { type: 'text', text: 'yo ' },
  { type: 'emote', name: 'SecretInbox', url: 'https://cdn.7tv.app/emote/u1/2x.webp', is_unlisted: true },
  { type: 'text', text: ' ' },
  { type: 'emote', name: 'PublicInbox', url: 'https://cdn.7tv.app/emote/p1/2x.webp', is_unlisted: false },
];

describe('InboxParts unlisted 7TV blur', () => {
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

  it('blurs unlisted emotes, reveals on tap without bubbling, and renders no native title attributes', () => {
    const onParentClick = vi.fn();
    act(() => {
      root.render(
        <div onClick={onParentClick}>
          <InboxParts parts={sampleParts} text="yo SecretInbox PublicInbox" emote={21} />
        </div>,
      );
    });

    expect(container.querySelector('[title]')).toBeNull();
    const blurred = container.querySelector('[data-unlisted-blurred="true"]') as HTMLElement | null;
    expect(blurred).not.toBeNull();
    const unlistedImg = blurred!.querySelector('img[alt="SecretInbox"]') as HTMLImageElement | null;
    expect(unlistedImg).not.toBeNull();
    expect(unlistedImg!.style.filter).toContain('blur(5px)');

    const listedImg = container.querySelector('img[alt="PublicInbox"]') as HTMLImageElement | null;
    expect(listedImg).not.toBeNull();
    expect(listedImg!.style.filter).toBe('');
    expect(listedImg!.getAttribute('title')).toBeNull();

    act(() => {
      blurred!.click();
    });

    expect(onParentClick).not.toHaveBeenCalled();
    expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
    const revealedImg = container.querySelector('img[alt="SecretInbox"]') as HTMLImageElement | null;
    expect(revealedImg).not.toBeNull();
    expect(revealedImg!.style.filter).toBe('');
    expect(revealedImg!.getAttribute('title')).toBeNull();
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
      root.render(<InboxParts parts={sampleParts} text="yo SecretInbox PublicInbox" emote={21} />);
    });

    expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
    expect(container.querySelector('[title]')).toBeNull();
  });
});
