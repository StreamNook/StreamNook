// The Badge order editor's view of this window's state (SN-296): the order
// the list draws, the hidden services, and the two reset arrows. The state
// itself is badgeOrderSync.ts, one instance per window.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAppStore } from '../../stores/AppStore';
import { BADGE_TIER_DEFAULT_ORDER, resolveBadgeOrder } from '../../utils/badgeOrder';
import { BADGE_PROVIDERS } from './badgeProviders';
import type { BadgeOrderSnapshot, BadgeOrderSync } from './badgeOrderSync';
import { getBadgeOrderSync } from './badgeOrderSyncWindow';

const EMPTY: readonly string[] = [];
const DEFAULT_KEY = BADGE_TIER_DEFAULT_ORDER.join(',');
const LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['platform', 'Platform badges'],
  ...BADGE_PROVIDERS.map((p): [string, string] => [p.id, p.label]),
]);

/** A tier's name in the list: "Platform badges", else the service's label. */
export const badgeTierLabel = (id: string): string => LABELS.get(id) ?? id;

export interface BadgeOrderEditor {
  snap: BadgeOrderSnapshot;
  /** The order the list draws: the editor's, else the store's until the editor has one. */
  order: readonly string[];
  storedHidden: readonly string[];
  sync: BadgeOrderSync;
}

export function useBadgeOrderEditor(): BadgeOrderEditor {
  const sync = getBadgeOrderSync();
  const snap = useSyncExternalStore(sync.subscribe, sync.getSnapshot);
  const stored = useAppStore((s) => s.settings.chat_design?.badge_order);
  const storedHidden = useAppStore((s) => s.settings.chat_design?.hidden_badge_providers ?? EMPTY);
  const storeOrder = useMemo(() => resolveBadgeOrder(stored), [stored]);
  useEffect(() => {
    sync.noteStore(storeOrder);
  }, [sync, storeOrder]);
  const order = snap.canonical.order.length > 0 ? snap.display : storeOrder;
  return { snap, order, storedHidden, sync };
}

/** The Badge order row's reset arrow: shown while the order is not the default; resets the order only. */
export function useBadgeOrderResetArrow(): (() => void) | undefined {
  const { order, sync } = useBadgeOrderEditor();
  if (order.join(',') === DEFAULT_KEY) return undefined;
  return () => {
    sync.push({ kind: 'reset' });
    sync.say('Badge order reset.');
  };
}

/** The Add-on badges row's reset arrow: the master switch, then every badge service. */
export function resetBadgeVisibility(resetMaster: (() => unknown) | undefined): void {
  resetMaster?.();
  getBadgeOrderSync().resetHidden();
}
