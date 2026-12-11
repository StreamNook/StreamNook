// Keybinding system shared types: one registry of bindable commands feeds the
// key dispatcher, the Ctrl+K command palette and the Keybindings settings tab.

export type KeybindContext =
  | 'global' // anywhere in the app, when not typing and no modal is open
  | 'player' // only while a stream/VOD is playing
  | 'chatInput' // the chat compose field (owned by ChatWidget)
  | 'chatPane' // the chat message list
  | 'multiView' // MultiChat / MultiNook (owned by those windows)
  | 'popup'; // command palette / modal dialogs

export type KeybindCategory =
  | 'Application'
  | 'Navigation'
  | 'Player'
  | 'Chat'
  | 'Moderation'
  | 'Multi-view';

export interface BindableCommand {
  /** Stable id. Where it matches a command-palette item id (e.g. 'qa.openDrops',
   *  'cs.toggleTheatre', 'player.mute'), the palette row inherits this command's
   *  shortcut hint automatically. */
  id: string;
  label: string;
  description?: string;
  category: KeybindCategory;
  context: KeybindContext;
  /** Canonical default chord strings, e.g. ['Ctrl+,'] or ['Space', 'K'].
   *  Empty means unbound by default. */
  defaultBindings: string[];
  keywords?: string;
  /** When true the binding is shown for discoverability but is owned by a
   *  component or the OS: it cannot be rebound or cleared, and the engine never
   *  dispatches it (the owning code already handles the key). */
  reserved?: boolean;
  run?: () => void | Promise<void>;
  isAvailable?: () => boolean;
  /** When true, holding the key auto-repeats the action (volume, seek). When
   *  false/omitted, key auto-repeat is swallowed so a held key fires once —
   *  important for toggles like mute/play-pause/theatre. */
  repeatable?: boolean;
  /** For a key the page answers too (Esc closes whatever is open): the
   *  command runs only after the page has had the key, and only when nothing on
   *  the way marked it handled (preventDefault or stopPropagation). The key is
   *  never swallowed for it. */
  deferred?: boolean;
}
