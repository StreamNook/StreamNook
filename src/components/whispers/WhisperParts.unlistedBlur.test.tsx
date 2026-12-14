// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { useAppStore } from '../../stores/AppStore';
import type { MentionPart } from '../../types';
import { WhisperParts } from './WhisperParts';

const sampleParts: MentionPart[] = [
  { type: 'text', text: 'hi ' },
  { type: 'emote', name: 'SecretWhisper', url: 'https://cdn.7tv.app/emote/u1/2x.webp', is_unlisted: true },
  { type: 'text', text: ' ' },
  { type: 'emote', name: 'PublicWhisper', url: 'https://cdn.7tv.app/emote/p1/2x.webp', is_unlisted: false },
];

describe('WhisperParts unlisted 7TV blur', () => {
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

  it('blurs unlisted emotes, reveals on click without bubbling, and leaves listed ones sharp', () => {
    const onParentClick = vi.fn();
    act(() => {
      root.render(
        <div onClick={onParentClick}>
          <WhisperParts parts={sampleParts} text="hi SecretWhisper PublicWhisper" />
        </div>,
      );
    });

    const blurred = container.querySelector('[data-unlisted-blurred="true"]') as HTMLElement | null;
    expect(blurred).not.toBeNull();
    const unlistedImg = blurred!.querySelector('img[alt="SecretWhisper"]') as HTMLImageElement | null;
    expect(unlistedImg).not.toBeNull();
    expect(unlistedImg!.style.filter).toContain('blur(5px)');

    const listedImg = container.querySelector('img[alt="PublicWhisper"]') as HTMLImageElement | null;
    expect(listedImg).not.toBeNull();
    expect(listedImg!.style.filter).toBe('');

    act(() => {
      blurred!.click();
    });

    expect(onParentClick).not.toHaveBeenCalled();
    expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
    const revealedImg = container.querySelector('img[alt="SecretWhisper"]') as HTMLImageElement | null;
    expect(revealedImg).not.toBeNull();
    expect(revealedImg!.style.filter).toBe('');
  });

  it('reveals unlisted emotes via keyboard Enter without bubbling', () => {
    const onParentKeyDown = vi.fn();
    act(() => {
      root.render(
        <div onKeyDown={onParentKeyDown}>
          <WhisperParts parts={sampleParts} text="hi SecretWhisper PublicWhisper" />
        </div>,
      );
    });

    const blurred = container.querySelector('[data-unlisted-blurred="true"]') as HTMLElement | null;
    expect(blurred).not.toBeNull();

    act(() => {
      blurred!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });

    expect(onParentKeyDown).not.toHaveBeenCalled();
    expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
  });

  it('does not blur when blur_unlisted_7tv_emotes is off', () => {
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
      root.render(<WhisperParts parts={sampleParts} text="hi SecretWhisper PublicWhisper" />);
    });

    expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
    const img = container.querySelector('img[alt="SecretWhisper"]') as HTMLImageElement | null;
    expect(img!.style.filter).toBe('');
  });
});
