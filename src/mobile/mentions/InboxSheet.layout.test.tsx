// @vitest-environment happy-dom
// The phone Inbox sheet puts Mark all read and Notification settings in the
// sheet title row so the 4-chip SegmentedControl gets the full sheet width and
// unread capsules can never spill onto the action icons.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() =>
  vi.fn(async (cmd: string) => {
    if (cmd === 'get_inbox_view') {
      return {
        rows: [],
        has_more: false,
        cursor: null,
        unread_total: 2,
        chips: [
          { id: 'all', unread: 2 },
          { id: 'mentions', unread: 2 },
          { id: 'highlights', unread: 0 },
          { id: 'whispers', unread: 0 },
        ],
        counts_rev: 1,
        island_unread: 2,
        counts: { unread_total: 2, mentions: 2, whispers: 0, island: 2, rev: 1 },
      };
    }
    return null;
  }),
);

vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock, convertFileSrc: (p: string) => p }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: true,
  IS_ANDROID: true,
}));

import { InboxSheet } from './InboxSheet';
import { useMentionsStore } from './mentionInbox';
import { useMobileNavStore } from '../navStore';

const navInitial = useMobileNavStore.getState();
const mentionsInitial = useMentionsStore.getState();

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  invokeMock.mockClear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  useMentionsStore.setState({ ...mentionsInitial, sheetIn: 'watch', unreadTotal: 2, countsRev: 1 }, true);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useMobileNavStore.setState(navInitial, true);
  useMentionsStore.setState(mentionsInitial, true);
});

describe('InboxSheet header and segment bar layout', () => {
  it('places Mark all read and Settings in the title row above a full-width overflow-safe SegmentedControl', async () => {
    await act(async () => {
      root.render(<InboxSheet surface="watch" />);
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();

    const radioGroup = dialog!.querySelector('[role="radiogroup"]');
    expect(radioGroup).not.toBeNull();
    const trackClasses = radioGroup!.className.split(/\s+/);
    expect(trackClasses).toContain('overflow-hidden');
    expect(trackClasses).toContain('max-w-full');
    expect(trackClasses).toContain('w-full');

    const markAllBtn = dialog!.querySelector('button[aria-label^="Mark all read"]');
    const settingsBtn = dialog!.querySelector('button[aria-label="Notification settings"]');
    expect(markAllBtn).not.toBeNull();
    expect(settingsBtn).not.toBeNull();

    // Neither action button shares the segmented control's wrapper row.
    const segmentRow = radioGroup!.parentElement!;
    expect(segmentRow.contains(markAllBtn)).toBe(false);
    expect(segmentRow.contains(settingsBtn)).toBe(false);

    // Every segment allows shrinking inside the track.
    const radios = Array.from(radioGroup!.querySelectorAll('[role="radio"]'));
    expect(radios).toHaveLength(4);
    for (const r of radios) {
      expect(r.className.split(/\s+/)).toContain('min-w-0');
    }

    // Tapping Mark all read invokes mark_mentions_read cleanly without hitting Whispers.
    await act(async () => {
      (markAllBtn as HTMLButtonElement).click();
    });
    expect(invokeMock).toHaveBeenCalledWith('mark_mentions_read', {});
    expect(invokeMock).toHaveBeenCalledWith('whisper_mark_all_read', undefined);
  });
});
