import { create } from 'zustand';

// Shared pinned-chat state: any component can READ which messages are pinned and
// REQUEST an immediate refetch after a pin/unpin instead of waiting for the 30s poll.
// ChatWidget owns the fetch (`get_pinned_chat_messages`), pushes the ids here and
// re-runs it whenever `refreshNonce` changes.
interface PinState {
  pinnedIds: string[];
  refreshNonce: number;
  setPinnedIds: (ids: string[]) => void;
  requestRefresh: () => void;
}

export const usePinStore = create<PinState>((set) => ({
  pinnedIds: [],
  refreshNonce: 0,
  setPinnedIds: (ids) => set({ pinnedIds: ids }),
  requestRefresh: () => set((s) => ({ refreshNonce: s.refreshNonce + 1 })),
}));
