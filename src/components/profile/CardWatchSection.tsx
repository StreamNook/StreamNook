// Desktop member card (and live preview) "How you watch" slot: last child
// of `profile-body`. Visitors invoke `watch_stats_public`; the Settings live
// preview invokes `watch_stats_own` and projects + filters locally so flips
// show at once without waiting on a save or edge cache.

import { useAppStore } from '../../stores/AppStore';
import { useFlat, useLowPower } from '../../utils/lowPower';
import type { MemberProfilePreview } from './memberProfile';
import { WatchSection } from './watch/WatchSection';
import { useWatchSection } from './watch/useWatchSection';
import { filterByHidden, toPublic } from './watch/watchStatsView';

export function CardWatchSection({
  isMemberCard,
  cardMemberId,
  profilePreview,
  displayName,
}: {
  isMemberCard: boolean;
  cardMemberId: string | null;
  profilePreview?: MemberProfilePreview | null;
  displayName: string;
}) {
  const currentUserId = useAppStore((s) => s.currentUser?.user_id ?? null);
  const flat = useFlat();
  const lowPower = useLowPower();
  const cheap = flat || lowPower;
  const isPreview = !!profilePreview;

  const { answer } = useWatchSection(
    isPreview
      ? { mode: 'owner', expectedId: currentUserId, active: isMemberCard && !!currentUserId }
      : { mode: 'public', userId: cardMemberId, active: isMemberCard && !!cardMemberId },
  );

  if (!isMemberCard || !answer) return null;
  const shown = isPreview ? filterByHidden(toPublic(answer), profilePreview.hiddenSections ?? []) : answer;
  if (shown.state !== 'shown') return null;

  return <WatchSection answer={shown} mode="public" name={displayName} skin="app" cheap={cheap} />;
}
