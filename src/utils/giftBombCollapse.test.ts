import { describe, expect, it } from 'vitest';
import { effectiveMsgType, isGiftBombAnnouncement, isGiftBombChild, isGiftToViewer } from './giftBombCollapse';

describe('gift bomb collapse', () => {
  it('keeps the gift to the viewer out of the fold', () => {
    // Rust stamps the viewer's own gift a mention; everyone else's is not.
    const mine = { metadata: { msg_type: 'subgift', is_mentioned: true } };
    const theirs = { metadata: { msg_type: 'subgift', is_mentioned: false } };
    expect(isGiftBombChild(mine.metadata.msg_type) && isGiftToViewer(mine)).toBe(true);
    expect(isGiftToViewer(theirs)).toBe(false);
    expect(isGiftToViewer({ metadata: null })).toBe(false);
    expect(isGiftToViewer(undefined)).toBe(false);
  });

  it('unwraps sharedchatnotice via source-msg-id so shared-chat gift bombs collapse (SN-530)', () => {
    const sharedAnn = {
      metadata: { msg_type: 'sharedchatnotice' },
      tags: { 'msg-id': 'sharedchatnotice', 'source-msg-id': 'submysterygift' },
    };
    const sharedChild = {
      metadata: { msg_type: 'sharedchatnotice' },
      tags: { 'msg-id': 'sharedchatnotice', 'source-msg-id': 'subgift' },
    };
    expect(isGiftBombAnnouncement(effectiveMsgType(sharedAnn))).toBe(true);
    expect(isGiftBombChild(effectiveMsgType(sharedChild))).toBe(true);
  });
});
