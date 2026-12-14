import { usemultiNookStore } from '../../stores/multiNookStore';
import type { MultiNookSlot } from '../../types';

const NO_SLOTS: MultiNookSlot[] = [];

/**
 * The grid's active chat and its slots, for a chat that follows the grid.
 * A chat pinned to its own channel (`pinned`: a Sliced slice, a MultiChat pane,
 * a popout) never reads them, so it does not subscribe and is not re-rendered
 * when the viewer moves between slices.
 */
export function useMultiNookChatFocus(pinned: boolean): {
  activeChatChannelId: string | null;
  slots: MultiNookSlot[];
} {
  const activeChatChannelId = usemultiNookStore((s) => (pinned ? null : s.activeChatChannelId));
  const slots = usemultiNookStore((s) => (pinned ? NO_SLOTS : s.slots));
  return { activeChatChannelId, slots };
}
