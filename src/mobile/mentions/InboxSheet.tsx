// The inbox in the bottom sheet the chat menu uses (MobileSheet), so the phone's
// sheets all behave alike: its grabber and slide down, a tap on the dimmed
// chat above it, or back closes it. The content is the inbox panel; a whisper
// turns the same sheet into its conversation, and back (the arrow or Android's
// Back) returns to the list.
import React, { useCallback } from 'react';
import { CheckCheck, Settings } from 'lucide-react';
import { useT } from '../../i18n';
import { MobileSheet } from '../ui/MobileSheet';
import { useMobileNavStore } from '../navStore';
import { WhisperThread } from '../whispers/WhisperThread';
import { closeInboxSheet, markAllInboxRead, useMentionsStore, type InboxSurface } from './mentionInbox';
import { InboxPanel } from './InboxPanel';

export const InboxSheet: React.FC<{ surface: InboxSurface }> = ({ surface }) => {
  const t = useT();
  const open = useMentionsStore((s) => s.sheetIn === surface);
  const unread = useMentionsStore((s) => s.unreadTotal);
  const thread = useMobileNavStore((s) => (open ? s.whisperKey : null));
  const closeWhisper = useMobileNavStore((s) => s.closeWhisper);
  const close = useCallback(() => closeInboxSheet(), []);

  // Sheet title-row actions sit beside "Inbox" (matching iOS and You > Inbox),
  // leaving the segmented control below full width so count capsules never
  // collide with mark-all-read or overflow the track.
  const titleRight = thread ? undefined : (
    <>
      {unread > 0 && (
        <button
          type="button"
          onClick={() => void markAllInboxRead()}
          className="shrink-0 w-9 h-9 flex items-center justify-center text-textMuted active:text-textPrimary"
          aria-label={t('m-inbox-sheet-mark-all-read', { count: unread })}
        >
          <CheckCheck size={18} strokeWidth={2.1} />
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          closeInboxSheet();
          const nav = useMobileNavStore.getState();
          nav.setMentionsOpen(false);
          nav.openSettings('Notifications');
        }}
        className="shrink-0 w-9 h-9 flex items-center justify-center text-textMuted active:text-textPrimary"
        aria-label={t('m-inbox-sheet-notification-settings')}
      >
        <Settings size={18} strokeWidth={2.1} />
      </button>
    </>
  );

  return (
    // `fill`: the rows arrive after it opens, so it never grows under the finger.
    // `flush`: the panel (or the thread) is the scroller, so the list scrolls and pages.
    <MobileSheet
      open={open}
      onClose={close}
      onBack={thread ? closeWhisper : undefined}
      title={thread ? undefined : t('m-inbox-sheet-title')}
      titleRight={titleRight}
      fill
      flush
    >
      {thread ? (
        <WhisperThread key={thread} conversationKey={thread} onBack={closeWhisper} />
      ) : (
        <InboxPanel variant="sheet" onClose={close} />
      )}
    </MobileSheet>
  );
};
