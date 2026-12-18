import { describe, expect, it } from 'vitest';
import type { Collaboration, SharedChat } from '../types';
import { combinedViewerNote, displayedViewerCount } from './sharedViewers';

const makeTogether = (shared_viewers: number, selfViewers: number): Collaboration => ({
  shared_viewers,
  label: 'Streaming together with Bob',
  members: [
    { user_id: '1', login: 'alice', display_name: 'Alice', avatar_url: '', viewer_count: selfViewers, is_self: true, is_leader: true },
    { user_id: '2', login: 'bob', display_name: 'Bob', avatar_url: '', viewer_count: shared_viewers - selfViewers, is_self: false, is_leader: false },
  ],
});

const makeSharedChat = (): SharedChat => ({
  label: 'Sharing chat with Bob',
  members: [
    { user_id: '1', login: 'alice', display_name: 'Alice', avatar_url: '', viewer_count: 1400, is_self: true, is_leader: true },
    { user_id: '2', login: 'bob', display_name: 'Bob', avatar_url: '', viewer_count: 500, is_self: false, is_leader: false },
  ],
});

describe('sharedViewers (SN-912)', () => {
  it('prefers shared_viewers when a Stream Together collaboration is active', () => {
    expect(displayedViewerCount(1400, makeTogether(8200, 1400))).toBe(8200);
  });

  it('falls back to the channel count for Shared Chat without shared_viewers or no group', () => {
    expect(displayedViewerCount(1400, makeSharedChat())).toBe(1400);
    expect(displayedViewerCount(1400, undefined)).toBe(1400);
    expect(displayedViewerCount(null, undefined)).toBeNull();
  });

  it('falls back to channel count if shared_viewers is zero', () => {
    expect(displayedViewerCount(500, makeTogether(0, 500))).toBe(500);
  });

  it('formats a combined + local viewer breakdown note when together count exceeds local', () => {
    expect(combinedViewerNote(1400, makeTogether(8200, 1400))).toBe(
      '8,200 watching together (1,400 here)',
    );
  });

  it('omits local breakdown when self count matches or is missing, and returns null outside together', () => {
    expect(combinedViewerNote(8200, makeTogether(8200, 8200))).toBe('8,200 watching together');
    expect(combinedViewerNote(1400, makeSharedChat())).toBeNull();
    expect(combinedViewerNote(1400, undefined)).toBeNull();
  });
});
