// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(null)),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(() => Promise.resolve(() => {})), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({ WebviewWindow: class {}, getCurrentWebviewWindow: () => ({ label: 'main' }) }));

import ChatMessage from './ChatMessage';
import { useAppStore } from '../stores/AppStore';
import { useTooltipStore } from '../stores/TooltipStore';

const LONG_PARENT_BODY =
  'This is a much longer parent message that overflows the single-line chat reply quote bar and needs the hover tooltip to show every last word clearly.';

function makeReplyMessage(overrides: Record<string, unknown> = {}) {
  return {
    id: 'reply-msg-1',
    user_id: '22',
    username: 'replier',
    display_name: 'Replier',
    color: '#7FE7FF',
    badges: [],
    timestamp: '2000',
    content: 'totally agree with that',
    provider: 'twitch',
    channel: 'chan',
    tags: {
      'user-id': '22',
      id: 'reply-msg-1',
      'reply-parent-msg-id': 'parent-1',
      'reply-parent-user-login': 'originalposter',
      'reply-parent-display-name': 'OriginalPoster',
      'reply-parent-msg-body': LONG_PARENT_BODY,
    },
    segments: [{ type: 'text', content: 'totally agree with that' }],
    metadata: {
      is_action: false,
      is_mentioned: false,
      is_first_message: false,
      is_from_shared_chat: false,
      shown_name: 'Replier',
      reply_info: {
        parent_msg_id: 'parent-1',
        parent_user_id: '11',
        parent_user_login: 'originalposter',
        parent_display_name: 'OriginalPoster',
        parent_msg_body: LONG_PARENT_BODY,
        parent_color: '#FF9E64',
        parent_segments: [
          { type: 'text', content: `${LONG_PARENT_BODY} ` },
          {
            type: 'emote',
            content: 'FeelsGoodMan',
            emote_id: '1',
            emote_url: 'https://example.test/fgm.webp',
          },
        ],
      },
    },
    ...overrides,
  };
}

describe('SN-897: reply hover tooltip shows full parent message', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useTooltipStore.getState().hideTooltip();
    const s = useAppStore.getState();
    useAppStore.setState({
      settings: {
        ...s.settings,
        chat_design: {
          ...s.settings.chat_design,
          reply_style: 'full',
          link_previews: false,
        } as typeof s.settings.chat_design,
      },
    });
  });

  afterEach(() => {
    useTooltipStore.getState().hideTooltip();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('shows the full parent message and author on hover over the reply quote bar', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(createElement(ChatMessage, { message: makeReplyMessage() as never }));
    });

    const quote = host.querySelector<HTMLElement>('.sn-reply-quote');
    expect(quote).toBeTruthy();

    await act(async () => {
      quote!.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      vi.advanceTimersByTime(300);
    });

    const card = useTooltipStore.getState().card;
    expect(card.isVisible).toBe(true);
    const markup = renderToStaticMarkup(createElement('div', null, card.content));
    expect(markup).toContain('OriginalPoster');
    expect(markup).toContain(LONG_PARENT_BODY);
    expect(markup).toContain('alt="FeelsGoodMan"');

    await act(async () => {
      quote!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(useTooltipStore.getState().card.isVisible).toBe(false);

    // Keyboard activation (Enter) also dismisses the hover tooltip cleanly.
    await act(async () => {
      vi.advanceTimersByTime(50);
      quote!.focus();
    });
    expect(useTooltipStore.getState().card.isVisible).toBe(true);
    await act(async () => {
      quote!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(useTooltipStore.getState().card.isVisible).toBe(false);

    await act(async () => {
      root.unmount();
    });
  });

  it('does not leak removed parent text in the hover tooltip for non-moderators, and strikes it for moderators', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        createElement(ChatMessage, {
          message: makeReplyMessage() as never,
          thread: { down: false, joinsAbove: false, parentGone: true },
          isModerator: false,
        }),
      );
    });

    const quote = host.querySelector<HTMLElement>('.sn-reply-quote');
    await act(async () => {
      quote!.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      vi.advanceTimersByTime(300);
    });

    const nonModMarkup = renderToStaticMarkup(createElement('div', null, useTooltipStore.getState().card.content));
    expect(nonModMarkup).not.toContain(LONG_PARENT_BODY);
    expect(nonModMarkup).toContain('Message removed');

    useTooltipStore.getState().hideTooltip();
    await act(async () => {
      root.render(
        createElement(ChatMessage, {
          message: makeReplyMessage() as never,
          thread: { down: false, joinsAbove: false, parentGone: true },
          isModerator: true,
        }),
      );
    });

    const modQuote = host.querySelector<HTMLElement>('.sn-reply-quote');
    await act(async () => {
      modQuote!.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      vi.advanceTimersByTime(300);
    });

    const modMarkup = renderToStaticMarkup(createElement('div', null, useTooltipStore.getState().card.content));
    expect(modMarkup).toContain(LONG_PARENT_BODY);
    expect(modMarkup).toContain('line-through');

    await act(async () => {
      root.unmount();
    });
  });
});
