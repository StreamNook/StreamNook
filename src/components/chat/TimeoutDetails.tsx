import type { RestrictionNotice } from '../../hooks/useChatRestriction';
import { Rich } from '../../i18n/Rich';

const lineStyle = 'block whitespace-pre-wrap text-textSecondary [overflow-wrap:anywhere]';
const bdiTags = { bdi: (c: React.ReactNode) => <bdi>{c}</bdi> };

/** Twitch can disclose either detail independently for the affected viewer. */
export function TimeoutDetails({ notice }: { notice: RestrictionNotice }) {
  return (
    <>
      {notice.reason && (
        <span className={lineStyle}>
          <Rich id="timeout-details-reason" args={{ reason: notice.reason }} tags={bdiTags} />
        </span>
      )}
      {notice.timedOutBy && (
        <span className={lineStyle}>
          <Rich id="timeout-details-by" args={{ name: notice.timedOutBy }} tags={bdiTags} />
        </span>
      )}
    </>
  );
}
