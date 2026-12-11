// Which unlisted 7TV emotes a viewer has uncovered in each chat, kept for the
// rest of the session so every copy of an emote follows one click.

import { create } from 'zustand';

interface UnlistedRevealState {
  revealed: ReadonlySet<string>;
  reveal: (ids: readonly string[]) => void;
  conceal: (ids: readonly string[]) => void;
}

export function unlistedRevealId(room: string, seg: { emoteId?: string; content: string }): string {
  return `${room}\0${seg.emoteId ?? seg.content}`;
}

export const useUnlistedRevealStore = create<UnlistedRevealState>((set) => ({
  revealed: new Set<string>(),
  reveal: (ids) =>
    set((state) => {
      const next = new Set(state.revealed);
      for (const id of ids) next.add(id);
      return { revealed: next };
    }),
  conceal: (ids) =>
    set((state) => {
      const next = new Set(state.revealed);
      for (const id of ids) next.delete(id);
      return { revealed: next };
    }),
}));
