// A live preview of your own profile while you edit it in Settings: the same member card
// anyone sees when they click your name in chat (UserProfileCard), fed the edits in progress.
// It sits above Settings so you can keep editing while it is open.

import { useEffect, useMemo, useState } from 'react';
import UserProfileCard from '../UserProfileCard';
import { useAppStore } from '../../stores/AppStore';

/** Must match UserProfileCard's MEMBER_CARD_WIDTH, to center the card. */
const MEMBER_CARD_WIDTH = 760;

const OwnProfilePreview = () => {
  const userId = useAppStore((s) => s.profileViewerUserId);
  const preview = useAppStore((s) => s.profileViewerPreview);
  const close = useAppStore((s) => s.closeProfileViewer);
  const me = useAppStore((s) => s.currentUser);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // The card anchors to the LEFT of `position`; memoized so live preview edits
  // never pass a fresh position object and re-trigger card layout effects.
  const position = useMemo(
    () => ({ x: Math.round((viewportWidth + MEMBER_CARD_WIDTH) / 2) + 10, y: 48 }),
    [viewportWidth],
  );

  if (!userId || !me || me.user_id !== userId) return null;
  return (
    <div className="relative z-[60]">
      <UserProfileCard
        userId={me.user_id}
        username={me.login ?? me.username}
        displayName={me.display_name ?? me.login ?? me.username}
        color="#9146FF"
        badges={[]}
        messageHistory={[]}
        onClose={close}
        position={position}
        profilePreview={preview}
      />
    </div>
  );
};

export default OwnProfilePreview;
