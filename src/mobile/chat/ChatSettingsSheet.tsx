// "Chat settings" from the chat menu: the real Chat settings page in a sheet over
// the watch screen, so a change shows in the chat and in the landscape overlay
// while the stream keeps playing, with no trip out to Settings.
//
// It is the same component the Settings > Chat page loads, not a copy, so no row
// can drift. On the phone that page already opens with Landscape Chat (Chat
// Placement and Full Screen Chat are desktop-only), which is the overlay.
import React, { Suspense, lazy } from 'react';
import { MobileSheet } from '../ui/MobileSheet';

// Loaded on first open, the way Settings loads it: the page is large and most
// watch sessions never open it.
const ChatSettings = lazy(() => import('../../components/settings/ChatSettings'));

export const ChatSettingsSheet: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  // Tall enough to work in, short enough that the video stays in view above it.
  <MobileSheet open={open} onClose={onClose} title="Chat settings" maxHeightFraction={0.72} fill>
    <div className="pt-2">
      <Suspense fallback={<div className="py-10 text-center text-sm text-textMuted">Loading…</div>}>
        <ChatSettings />
      </Suspense>
    </div>
  </MobileSheet>
);
