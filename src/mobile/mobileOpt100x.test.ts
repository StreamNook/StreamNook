// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readInsets } from './nativeInsets';
import {
  forwardWhisperDraft,
  getWhisperDraft,
  latestDraftKey,
  resetWhisperDrafts,
  setWhisperDraft,
  whisperDraftKey,
} from './whispers/whisperModel';

function mobileSrc(rel: string): string {
  return fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
}

describe('Mobile 100x optimization guardrails', () => {
  afterEach(() => {
    resetWhisperDrafts();
    vi.restoreAllMocks();
  });

  it('readInsets reads computed styles in a single getComputedStyle pass', () => {
    const vars: Record<string, string> = {
      '--sn-inset-t': '36px',
      '--sn-inset-r': '0px',
      '--sn-inset-b': '24px',
      '--sn-inset-l': '0px',
      '--sn-gesture-l': '18px',
      '--sn-gesture-r': '18px',
      '--sn-gesture-t': '36px',
      '--sn-gesture-b': '32px',
    };
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () => ({ getPropertyValue: (name: string) => vars[name] ?? '' }) as unknown as CSSStyleDeclaration,
    );

    const ins = readInsets();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(ins).toEqual({
      top: 36,
      right: 0,
      bottom: 24,
      left: 0,
      gestureLeft: 18,
      gestureRight: 18,
      gestureTop: 36,
      gestureBottom: 32,
    });
  });

  it('bounds whisper drafts and forward chains to hard caps with LRU retention', () => {
    for (let i = 0; i < 120; i++) {
      setWhisperDraft(whisperDraftKey('100', `conv-${i}`), `draft-${i}`);
    }
    // Oldest entries past the 64-entry cap are evicted; recent 64 remain intact.
    expect(getWhisperDraft(whisperDraftKey('100', 'conv-0'))).toBe('');
    expect(getWhisperDraft(whisperDraftKey('100', 'conv-55'))).toBe('');
    expect(getWhisperDraft(whisperDraftKey('100', 'conv-56'))).toBe('draft-56');
    expect(getWhisperDraft(whisperDraftKey('100', 'conv-119'))).toBe('draft-119');

    for (let i = 0; i < 180; i++) {
      forwardWhisperDraft(`old-${i}`, `new-${i}`);
    }
    expect(latestDraftKey('old-0')).toBe('old-0');
    expect(latestDraftKey('old-179')).toBe('new-179');
  });

  it('locks zero-rerender gesture paths, listener stability, and mobile caps in source', () => {
    const pull = mobileSrc('ui/PullToRefresh.tsx');
    expect(pull).not.toContain('setPull(');
    expect(pull).toContain('applyPullStyles');

    const sheet = mobileSrc('ui/MobileSheet.tsx');
    expect(sheet).not.toContain('setDragY(');
    expect(sheet).toContain('dragWrapRef');

    const swipe = mobileSrc('chat/SwipeModerator.tsx');
    expect(swipe).toContain('slideUpdaterRef');
    expect(swipe).toContain('lastViewKey');

    const clipEditor = mobileSrc('watch/MobileClipEditor.tsx');
    expect(clipEditor).toContain('trackWidth');
    expect(clipEditor).not.toContain('track.getBoundingClientRect().width) * window_');

    const inbox = mobileSrc('mentions/InboxPanel.tsx');
    expect(inbox).toContain('loadMoreRef');
    expect(inbox).not.toContain('[loadMore, variant]');

    const pane = mobileSrc('chat/MobileChatPane.tsx');
    expect(pane).toContain('messagesRef');
    expect(pane).toContain('[isTwitchRoom, activeChannel, getMessageId, paneSource]');

    const draftsHelper = mobileSrc('chat/chatDrafts.ts');
    expect(draftsHelper).toContain('MAX_ROOM_DRAFTS');
    expect(draftsHelper).toContain('capRoomDrafts');
    const input = mobileSrc('chat/MobileChatInput.tsx');
    expect(input).toContain('capRoomDrafts');

    const css = mobileSrc('mobile.css');
    expect(css).not.toContain('body:has(.sn-mobile)');
    expect(css).toContain("body[data-sn-mobile='true']");

    const app = mobileSrc('MobileApp.tsx');
    expect(app).toContain('[chatsRise, chatsShown, shellHidden]');
    expect(app).toContain('dataset.snMobile');

    const boot = mobileSrc('boot/useMobileBoot.ts');
    expect(boot).toContain('await Promise.all([');

    const hls = mobileSrc('player/useMobileHlsEngine.ts');
    expect(hls).toContain('document.hidden || !live()');
    expect(hls).toContain('30 * 1000 * 1000');

    const watch = mobileSrc('screens/WatchScreen.tsx');
    expect(watch).toContain('WatchHudOverlay');
    expect(watch).not.toContain('useState<DialReading | null>');
    expect(watch).toContain('g.insets ?? tallInsets, BOTTOM_GAP');
  });
});
