import type { RestrictionNotice } from '../../hooks/useChatRestriction';

const lineStyle = 'block whitespace-pre-wrap text-textSecondary [overflow-wrap:anywhere]';

/** Twitch can disclose either detail independently for the affected viewer. */
export function TimeoutDetails({ notice }: { notice: RestrictionNotice }) {
  return (
    <>
      {notice.reason && (
        <span className={lineStyle}>Reason: <bdi>{notice.reason}</bdi></span>
      )}
      {notice.timedOutBy && (
        <span className={lineStyle}>Timed out by <bdi>{notice.timedOutBy}</bdi></span>
      )}
    </>
  );
}
