// Desktop own Settings > Profile > Overview "How you watch" slot, placed
// after LinkedAccountsSection. Holds its box height across an in-place account
// switch so the page does not jump while the new account settles.

import { isStatHidden } from '../../services/profileVisibility';
import { useFlat, useLowPower } from '../../utils/lowPower';
import { WatchSection } from './watch/WatchSection';
import { useWatchSection } from './watch/useWatchSection';

export function OwnWatchSection({
  expectedId,
  hiddenSections,
}: {
  expectedId: string | null | undefined;
  hiddenSections: readonly string[];
}) {
  const flat = useFlat();
  const lowPower = useLowPower();
  const cheap = flat || lowPower;
  const { answer, heldHeight, boxRef } = useWatchSection({
    mode: 'owner',
    expectedId,
  });

  if (heldHeight !== null) {
    return <div data-watch-held="true" style={{ height: heldHeight }} aria-hidden="true" />;
  }
  if (!answer || answer.state !== 'shown') return null;

  return (
    <div ref={boxRef}>
      <WatchSection
        answer={answer}
        mode="owner"
        skin="app"
        cheap={cheap}
        hoursPublic={!isStatHidden(hiddenSections, 'hours')}
      />
    </div>
  );
}
