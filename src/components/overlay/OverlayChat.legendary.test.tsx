// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { OverlayChat } from './OverlayChat';
import { SAMPLE_MESSAGES, type OverlayMessage } from './sampleMessages';
import { DEFAULT_OVERLAY_STYLE, type OverlayStyle } from './overlayConfig';

const base = SAMPLE_MESSAGES[0];

const shareRow = (): OverlayMessage => ({
  ...base,
  id: 'legendary-ov',
  content: '',
  segments: [],
  tags: { ...base.tags, 'msg-id': 'emotelevelingchestshare', 'system-msg': 'Opened a chest and got 2 emote(s)!' },
  metadata: {
    ...base.metadata!,
    msg_type: 'emotelevelingchestshare',
    system_message: 'Opened a chest and got 2 emote(s)!',
    legendary_pulls: [
      { id: 'emotesv2_ee8bbd6cde674bb7add3a7cd1366419b', token: 'LULEpic', tier: 'epic' },
      { id: 'emotesv2_32664d3b16e543d8a2c8fe2cb7011503', token: 'LULDivine', tier: 'divine' },
    ],
  },
});

const render = (style: Partial<OverlayStyle> = {}) =>
  renderToStaticMarkup(<OverlayChat messages={[shareRow()]} style={{ ...DEFAULT_OVERLAY_STYLE, entrance: 'none', ...style }} />);

describe('OverlayChat Emote Chest share', () => {
  it('draws the share as a card with the pulls rarest first and their rarity words', () => {
    const html = render();
    expect(html).toContain('opened an Emote Chest');
    expect([...html.matchAll(/alt="(LUL(?:Divine|Epic))"/g)].map((m) => m[1])).toEqual(['LULDivine', 'LULEpic']);
    expect(html).toContain('/emotesv2_32664d3b16e543d8a2c8fe2cb7011503/default/dark/3.0');
    expect(html.indexOf('>Divine<')).toBeGreaterThan(-1);
    expect(html.indexOf('>Divine<')).toBeLessThan(html.indexOf('>Epic<'));
  });

  it("fills {emotes} in the streamer's own wording", () => {
    const html = render({ eventTemplates: { legendary: '{username} pulled {emotes}' } });
    expect(html).toContain('pulled LULDivine LULEpic');
  });
});
