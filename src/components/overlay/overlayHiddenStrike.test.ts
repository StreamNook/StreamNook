import { describe, expect, it } from 'vitest';
import { moderatedIds } from './liveOverlayRows';
import { rememberOverlayRemoval } from '../../stores/chatConnectionStore';

describe('Hide strikethrough leaves the stream overlay clean', () => {
  it('still takes moderated rows off the overlay when the chat keeps showing them', () => {
    const slice: { overlayRemovedIds?: Set<string>; deletedMessageIds: Set<string> } = { deletedMessageIds: new Set() };
    rememberOverlayRemoval(slice, ['deleted-1']);
    rememberOverlayRemoval(slice, ['timed-out-a', 'timed-out-b']);
    expect([...moderatedIds(slice)].sort()).toEqual(['deleted-1', 'timed-out-a', 'timed-out-b']);
    expect(slice.deletedMessageIds.size).toBe(0);
  });

  it('keeps only the newest removals so the set stays small', () => {
    const slice: { overlayRemovedIds?: Set<string> } = {};
    rememberOverlayRemoval(slice, Array.from({ length: 600 }, (_, i) => `m${i}`));
    expect(slice.overlayRemovedIds?.size).toBe(500);
    expect(slice.overlayRemovedIds?.has('m599')).toBe(true);
    expect(slice.overlayRemovedIds?.has('m0')).toBe(false);
  });
});
