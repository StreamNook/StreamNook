// What a split pane lends the shared composer while its own composer is hidden:
// the armed Resub or Watch-streak share, the channel id the pane resolved,
// whether the viewer moderates there, and emote completion over the pane's own
// emote set.

export type ArmedShare = 'resub' | 'streak';

export interface PaneComposerBridge {
  armedShare: () => ArmedShare | null;
  submitShare: (text: string) => Promise<boolean>;
  cancelShare: () => void;
  completeEmoteWord: (word: string, step?: number) => Promise<string | null>;
  channelId: () => string;
  isModerator: () => boolean;
  setDraft?: (text: string) => void;
}
