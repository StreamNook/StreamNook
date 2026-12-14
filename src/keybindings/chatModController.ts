// Chat moderation control bridge.
//
// The main-window ChatWidget registers an adapter here on mount and clears it on
// unmount. Moderation keybindings call through it so the keybinding engine never
// reaches into chat internals.

export interface ChatModController {
  isModerator(): boolean;
  hasFocus(): boolean;
  /** Move focus toward newer messages (down). Focuses the newest if none yet. */
  focusNewer(): void;
  /** Move focus toward older messages (up). Focuses the newest if none yet. */
  focusOlder(): void;
  clearFocus(): void;
  openUserCard(): void;
  deleteFocused(): void;
  timeoutFocused(seconds: number): void;
  banFocused(): void;
  unbanFocused(): void;
}

let current: ChatModController | null = null;

export function registerChatModController(controller: ChatModController | null): void {
  current = controller;
}

export function getChatModController(): ChatModController | null {
  return current;
}
