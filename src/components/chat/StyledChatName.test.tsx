// @vitest-environment node
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StyledChatName } from './StyledChatName';

describe('StyledChatName baseline alignment (WebKit + Chromium)', () => {
  it('keeps overflow visible on the outer inline-flex box so macOS WebKit does not shift the baseline to the bottom edge', () => {
    const html = renderToStaticMarkup(
      createElement(StyledChatName, {
        name: 'xQcOW',
        nameTextStyle: { color: '#ff6b6b' },
        nameStyle: 'plain',
        separator: 'colon',
        accentColor: '#ff6b6b',
        interactive: true,
      }),
    );

    const outerMatch = html.match(/<span[^>]*data-no-drag="true"[^>]*>/);
    expect(outerMatch).not.toBeNull();
    const outerTag = outerMatch![0];

    // Outer box must be inline-flex + items-baseline + align-baseline with NO
    // overflow:clip / overflow-hidden (WebKit shifts inline-block + overflow:clip
    // ~6px above the baseline of badges, colons, and message text).
    expect(outerTag).toContain('inline-flex');
    expect(outerTag).toContain('items-baseline');
    expect(outerTag).toContain('align-baseline');
    expect(outerTag).not.toContain('overflow:clip');
    expect(outerTag).not.toContain('overflow-hidden');

    // Inner text span carries the ellipsis clipping and stays inside <bdi>.
    expect(html).toContain('[overflow:clip] text-ellipsis');
    expect(html).toContain('<bdi>xQcOW</bdi>');
  });

  it('puts chip chrome on the outer box and gradient paint on the inner text span', () => {
    const html = renderToStaticMarkup(
      createElement(StyledChatName, {
        name: 'FlasH_Sr',
        nameTextStyle: {
          backgroundImage: 'linear-gradient(90deg, red, blue)',
          backgroundClip: 'text',
          color: 'transparent',
        },
        nameStyle: 'chip',
        separator: 'colon',
        accentColor: '#9146ff',
      }),
    );

    const outerMatch = html.match(/<span[^>]*data-no-drag="true"[^>]*>/);
    expect(outerMatch).not.toBeNull();
    expect(outerMatch![0]).toContain('border-radius:0.5em');
    expect(outerMatch![0]).not.toContain('background-clip:text');
    expect(html).toContain('background-clip:text');
    expect(html).toContain('<bdi>FlasH_Sr</bdi>');
  });
});
