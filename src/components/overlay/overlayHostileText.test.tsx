// @vitest-environment node
// SN-179: chat text is hostile input. Whatever a chatter puts in their name, message, emote
// names and urls, link text, reply quote or reward text reaches the overlay as inert text
// or an attribute value, never as markup, an anchor, a script or an event handler.

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import { OverlayChat } from './OverlayChat';
import { SAMPLE_MESSAGES, type OverlayMessage } from './sampleMessages';
import { DEFAULT_OVERLAY_STYLE } from './overlayConfig';

type Segment = NonNullable<OverlayMessage['segments']>[number];

const HOSTILE = [
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  "'><svg/onload=alert(1)>",
  '</style><script>alert(1)</script>',
  'javascript:alert(1)',
  '<iframe src="javascript:alert(1)"></iframe>',
];

const BASE = SAMPLE_MESSAGES.find(
  (m) => (m.provider ?? 'twitch') === 'twitch' && !m.metadata?.system_message && !m.tags?.['system-msg'],
)!;

const hostileRow = (payload: string): OverlayMessage => {
  const segments = [
    { type: 'text', content: payload },
    { type: 'link', content: payload, url: payload },
    { type: 'emote', content: payload, emote_id: '1', emote_url: payload },
    { type: 'mention', content: payload, login: payload },
  ] as unknown as Segment[];
  return {
    ...BASE,
    id: `hostile-${payload.length}`,
    username: payload,
    display_name: payload,
    content: payload,
    segments,
    badges: [{ name: payload, version: payload, info: { title: payload } }] as unknown as OverlayMessage['badges'],
  };
};

const render = (messages: OverlayMessage[]) =>
  renderToStaticMarkup(<OverlayChat messages={messages} style={{ ...DEFAULT_OVERLAY_STYLE }} />);

const withoutOwnStyleBlock = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/, '');

const TAG = /<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>/g;
const ATTR = /\s+([^\s=>/]+)(?:="[^"]*")?/g;
const SAFE_TAGS = new Set(['div', 'span', 'img', 'bdi', 'link', 'svg', 'path', 'g', 'circle', 'rect']);

const parseTags = (html: string) =>
  Array.from(html.matchAll(TAG), (m) => ({ tag: m[1].toLowerCase(), attrs: Array.from(m[2].matchAll(ATTR), (a) => a[1].toLowerCase()) }));

const expectInert = (html: string) => {
  const tags = parseTags(html);
  expect(tags.length).toBeGreaterThan(0);
  for (const { tag, attrs } of tags) {
    expect(SAFE_TAGS.has(tag), tag).toBe(true);
    expect(tag).not.toBe('script');
    expect(tag).not.toBe('iframe');
    expect(tag).not.toBe('a');
    for (const attr of attrs) {
      expect(attr.startsWith('on'), attr).toBe(false);
      if (attr === 'href') expect(tag).toBe('link');
    }
  }
  expect(html).not.toMatch(/<script/i);
  expect(html).not.toMatch(/<iframe/i);
};

describe('hostile chat text reaches the overlay inert', () => {
  for (const payload of HOSTILE) {
    it(`escapes ${JSON.stringify(payload.slice(0, 28))} in names, messages, links, emotes and badges`, () => {
      const html = withoutOwnStyleBlock(render([hostileRow(payload)]));
      expectInert(html);
      expect(parseTags(html).filter((t) => t.tag === 'a')).toHaveLength(0);
    });
  }

  it('the overlay never builds an anchor or a javascript: target for a link segment', () => {
    const html = withoutOwnStyleBlock(render([hostileRow('javascript:alert(1)')]));
    expect(parseTags(html).filter((t) => t.tag === 'a')).toHaveLength(0);
    expect(html).not.toMatch(/<[^>"]*href="javascript:/i);
  });

  it('a hostile reply quote and event text stay text', () => {
    const payload = '<script>alert(1)</script>';
    const reply: OverlayMessage = {
      ...hostileRow(payload),
      id: 'reply-1',
      metadata: {
        ...BASE.metadata!,
        reply_info: {
          parent_msg_id: 'p',
          parent_display_name: payload,
          parent_msg_body: `${payload} [emote:12:"><img src=x onerror=alert(1)>]`,
          parent_user_id: '1',
          parent_user_login: payload,
        },
      },
    };
    const html = withoutOwnStyleBlock(render([reply]));
    expectInert(html);
  });

  it('the overlay stylesheet carries no chat text', () => {
    const styleBlock = render([hostileRow('</style><script>alert(1)</script>')]).match(/<style>([\s\S]*?)<\/style>/)![1];
    expect(styleBlock).not.toContain('alert(1)');
    expect(styleBlock).not.toMatch(/<script/i);
  });
});
