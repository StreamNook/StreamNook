// @vitest-environment node
// SN-664: a message a moderator deleted, or that belongs to a timed-out or banned
// chatter, fades off the overlay on every provider (YouTube included) and is gone
// after the fade.

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import { OverlayChat } from './OverlayChat';
import { moderatedIds } from './liveOverlayRows';
import { SAMPLE_MESSAGES, type OverlayMessage } from './sampleMessages';
import { DEFAULT_OVERLAY_STYLE } from './overlayConfig';

const BASE = SAMPLE_MESSAGES.find((m) => (m.provider ?? 'twitch') === 'twitch' && !m.metadata?.system_message && !m.tags?.['system-msg'])!;
const row = (id: string, retracted = false): OverlayMessage => ({
  ...BASE,
  id,
  provider: 'youtube',
  content: `hello ${id}`,
  segments: [{ type: 'text', content: `hello ${id}` }],
  ...(retracted ? { retracted: true } : {}),
});

describe('moderatedIds', () => {
  it('collects single deletions and every row of a cleared chatter', () => {
    const ids = moderatedIds({
      deletedMessageIds: new Set(['a']),
      clearedUserContexts: new Map([
        ['u1', { affectedMessageIds: new Set(['b', 'c']) }],
        ['u2', { affectedMessageIds: new Set(['d']) }],
      ]),
    });
    expect([...ids].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('is empty for a channel nobody moderated', () => {
    expect(moderatedIds({}).size).toBe(0);
  });
});

describe('a retracted row', () => {
  const render = (messages: OverlayMessage[]) =>
    renderToStaticMarkup(<OverlayChat messages={messages} style={{ ...DEFAULT_OVERLAY_STYLE }} />);
  const rowTags = (html: string) => html.match(/<div class="sn-ov-row[^>]*>/g) ?? [];

  it('fades while the others stay as they are', () => {
    const tags = rowTags(render([row('keep'), row('gone', true)]));
    expect(tags).toHaveLength(2);
    expect(tags[0]).not.toContain('sn-ov-out');
    expect(tags[1]).toContain('sn-ov-out');
  });
});
