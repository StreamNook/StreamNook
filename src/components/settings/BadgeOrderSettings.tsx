// Settings > Chat > Names & Badges > Badge order (SN-296): the live preview
// line, then the fifteen badge tiers as a reorderable list whose rows carry
// each service's show switch. The order and the hidden services are Rust's
// (badgeOrderSync.ts writes them); this file only draws them.
import { useState, type ReactNode } from 'react';
import { useInstant } from '../chat/managerKit';
import { useT } from '../../i18n';
import { Toggle } from '../ui/Toggle';
import moderatorArt from '../../assets/badge-preview/moderator.png';
import { drawnShown } from './badgeOrderSync';
import { badgeTierLabel, useBadgeOrderEditor } from './badgeOrderEditor';
import { BadgeOrderPreview } from './ChatPreview';
import { ReorderList } from './ReorderList';

interface BadgeOrderSettingsProps {
  showBadges: boolean;
  showAddons: boolean;
  /** "Badges before +N" as a limit (`badgeFoldLimit`). */
  foldLimit: number;
  serviceMark: (id: string) => ReactNode;
}

export function BadgeOrderSettings({ showBadges, showAddons, foldLimit, serviceMark }: BadgeOrderSettingsProps) {
  const t = useT();
  const { snap, order, storedHidden, sync } = useBadgeOrderEditor();
  const instant = useInstant();
  const [liveOrder, setLiveOrder] = useState<readonly string[] | null>(null);
  const isOn = (id: string) => drawnShown(snap, storedHidden, id);
  const tierShown = (tier: string) => (tier === 'platform' ? showBadges : showAddons && isOn(tier));
  return (
    <div className="space-y-3">
      <BadgeOrderPreview order={liveOrder ?? order} isShown={tierShown} foldLimit={foldLimit} instant={instant} />
      <ReorderList
        order={order}
        labelOf={(id) => badgeTierLabel(id, t)}
        ariaLabel={t('badge-order-settings-aria')}
        instant={instant}
        renderMark={(id) =>
          id === 'platform' ? (
            <img src={moderatorArt} alt="" draggable={false} className="h-[14px] w-[14px] shrink-0 object-contain" />
          ) : (
            serviceMark(id)
          )
        }
        renderTrailing={(id) =>
          id === 'platform' ? null : (
            <Toggle
              enabled={isOn(id)}
              onChange={() => sync.setShown(id, !isOn(id))}
              ariaLabel={badgeTierLabel(id, t)}
              disabled={!showAddons}
            />
          )
        }
        dimmed={(id) => (id === 'platform' ? !showBadges : !showAddons || !isOn(id))}
        onIntent={(intent) => sync.push(intent)}
        onLiveOrder={setLiveOrder}
      />
      <span className="sr-only" aria-live="polite">
        {snap.announce ? <span key={snap.announceSeq}>{snap.announce}</span> : null}
      </span>
    </div>
  );
}
