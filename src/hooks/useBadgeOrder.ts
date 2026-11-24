// The viewer's badge order (SN-296) as one rank object, for the surfaces that
// are not chat rows: the activity feed, the pinned chatter, the user card, the
// member hero and the settings previews. One call per list component, never
// per item. Chat rows build theirs from ChatMessage's own `chat_design` read
// (`rankForStored`), so a row adds no store subscription for it.
import { useAppStore } from '../stores/AppStore';
import { rankForStored, type BadgeOrderRank } from '../utils/badgeOrder';

type AppStoreState = ReturnType<typeof useAppStore.getState>;

/** One shared empty list for "no order saved", so the selector never builds one. */
const EMPTY: readonly string[] = [];

/** The stored order's rank object. A settings reread with the same order gives
 *  the same object (`rankForStored`), so no subscriber re-renders for it. */
export const selectBadgeOrderRank = (s: AppStoreState): BadgeOrderRank =>
  rankForStored(s.settings?.chat_design?.badge_order ?? EMPTY);

/** The viewer's badge order, re-rendering only when the resolved order changes. */
export function useBadgeOrder(): BadgeOrderRank {
  return useAppStore(selectBadgeOrderRank);
}
