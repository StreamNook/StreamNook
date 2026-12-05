import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GIFT_RECIPIENT_CAP,
  isSelfGiftRecipient,
  selectVisibleGiftRecipients,
  type GiftRecipient,
} from './giftBombStore';

function makeRecipients(count: number): GiftRecipient[] {
  return Array.from({ length: count }, (_, idx) => ({
    userId: String(1000 + idx),
    userName: `viewer_${idx}`,
    displayName: `Viewer_${idx}`,
  }));
}

describe('giftBombStore recipient selection and self highlight', () => {
  it('matches the signed-in viewer by user_id or case-insensitive username', () => {
    const r: GiftRecipient = { userId: '42', userName: 'RainyDay', displayName: 'RainyDay' };
    expect(isSelfGiftRecipient(r, { user_id: '42', username: 'other' })).toBe(true);
    expect(isSelfGiftRecipient(r, { user_id: '999', username: 'rainyday' })).toBe(true);
    expect(isSelfGiftRecipient(r, { user_id: '999', username: 'someone_else' })).toBe(false);
    expect(isSelfGiftRecipient(r, null)).toBe(false);
  });

  it('returns all recipients when showAll is true (default)', () => {
    const list = makeRecipients(20);
    const out = selectVisibleGiftRecipients(list, {
      showAll: true,
      viewer: { user_id: '1015', username: 'viewer_15' },
    });
    expect(out.visible).toHaveLength(20);
    expect(out.hiddenCount).toBe(0);
    expect(out.selfReceived).toBe(true);
  });

  it('caps at 8 when showAll is false and keeps the signed-in viewer visible even past index 7', () => {
    const list = makeRecipients(20);
    const out = selectVisibleGiftRecipients(list, {
      showAll: false,
      viewer: { user_id: '1015', username: 'viewer_15' },
    });
    expect(out.visible).toHaveLength(DEFAULT_GIFT_RECIPIENT_CAP);
    expect(out.hiddenCount).toBe(12);
    expect(out.selfReceived).toBe(true);
    expect(out.visible.some((r) => r.userId === '1015')).toBe(true);
  });

  it('caps cleanly at 8 when showAll is false and the viewer is not a recipient', () => {
    const list = makeRecipients(12);
    const out = selectVisibleGiftRecipients(list, {
      showAll: false,
      viewer: { user_id: '9999', username: 'not_gifted' },
    });
    expect(out.visible.map((r) => r.userId)).toEqual(list.slice(0, 8).map((r) => r.userId));
    expect(out.hiddenCount).toBe(4);
    expect(out.selfReceived).toBe(false);
  });
});
