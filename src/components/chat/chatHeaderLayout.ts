// What the bar above chat shows and in what order. Nothing saved means the bar StreamNook
// ships with. "More" always closes the bar and is not a choice.
export const CHAT_HEADER_WIDGETS = {
  platforms: {
    name: 'Linked chats',
    about: 'Chats from other platforms',
    nameKey: 'chat-header-layout-platforms-name',
    aboutKey: 'chat-header-layout-platforms-about',
  },
  viewers: {
    name: 'Viewers',
    about: 'How many are watching, and who',
    nameKey: 'chat-header-layout-viewers-name',
    aboutKey: 'chat-header-layout-viewers-about',
  },
  look: {
    name: 'Look and filter',
    about: 'Your closet, chat profile and filters',
    nameKey: 'chat-header-layout-look-name',
    aboutKey: 'chat-header-layout-look-about',
  },
  profile: {
    name: 'Chat profile',
    about: 'Switch how chat looks in one press',
    nameKey: 'chat-header-layout-profile-name',
    aboutKey: 'chat-header-layout-profile-about',
  },
  closet: {
    name: 'Closet',
    about: 'Switch badges, paint and name color',
    nameKey: 'chat-header-layout-closet-name',
    aboutKey: 'chat-header-layout-closet-about',
  },
  pinned: {
    name: 'Pinned message',
    about: 'Only there while a message is pinned',
    nameKey: 'chat-header-layout-pinned-name',
    aboutKey: 'chat-header-layout-pinned-about',
  },
  translate: {
    name: 'Translate',
    about: 'Read this chat in your language',
    nameKey: 'chat-header-layout-translate-name',
    aboutKey: 'chat-header-layout-translate-about',
  },
  search: {
    name: 'Search',
    about: 'Find a message or a person',
    nameKey: 'chat-header-layout-search-name',
    aboutKey: 'chat-header-layout-search-about',
  },
  popout: {
    name: 'Pop out',
    about: 'Open this chat in its own window',
    nameKey: 'chat-header-layout-popout-name',
    aboutKey: 'chat-header-layout-popout-about',
  },
} as const;

export type ChatHeaderWidget = keyof typeof CHAT_HEADER_WIDGETS;

/** Everything the bar can draw: the choices, "More", and the live time beside the viewers. */
export type ChatHeaderPart = ChatHeaderWidget | 'uptime' | 'menu';

const EVERY_WIDGET = Object.keys(CHAT_HEADER_WIDGETS) as ChatHeaderWidget[];
const HIDDEN_BAR = 'hidden';

export const DEFAULT_CHAT_HEADER: readonly ChatHeaderWidget[] = ['platforms', 'viewers', 'look', 'pinned'];

const isWidget = (id: string): id is ChatHeaderWidget => Object.hasOwn(CHAT_HEADER_WIDGETS, id);

type Saved = readonly string[] | null | undefined;

export const chatHeaderHidden = (saved: Saved): boolean => !!saved && (saved.length === 0 || saved.includes(HIDDEN_BAR));

/** What was picked, in order, whether or not the bar is hidden. */
export function pickedChatHeader(saved: Saved): readonly ChatHeaderWidget[] {
  return saved?.length ? [...new Set(saved)].filter(isWidget) : DEFAULT_CHAT_HEADER;
}

/** What to save. The usual bar saves as nothing, and a hidden one keeps what was picked. */
export function savedChatHeader(picked: readonly ChatHeaderWidget[], hidden = false): string[] | null {
  if (hidden) return [HIDDEN_BAR, ...picked];
  return picked.join() === DEFAULT_CHAT_HEADER.join() ? null : [...picked, 'menu'];
}

/** Every widget for the list that edits the bar: the shown ones in their order, and each of
 *  the others after the one it normally follows. */
export function chatHeaderRows(picked: readonly ChatHeaderWidget[]): ChatHeaderWidget[] {
  const rows = [...picked];
  EVERY_WIDGET.forEach((id, i) => {
    if (!rows.includes(id)) rows.splice(i === 0 ? 0 : rows.indexOf(EVERY_WIDGET[i - 1]) + 1, 0, id);
  });
  return rows;
}

/** Widgets of one kind that stand beside each other share a capsule. */
type Kind = 'buttons' | 'numbers' | 'own';
const KIND: Record<ChatHeaderPart, Kind> = {
  platforms: 'own',
  look: 'buttons',
  profile: 'buttons',
  closet: 'buttons',
  viewers: 'numbers',
  uptime: 'numbers',
  pinned: 'buttons',
  translate: 'buttons',
  search: 'buttons',
  popout: 'buttons',
  menu: 'buttons',
};

export interface ChatHeaderGroup {
  /** Steady while widgets come and go, so a menu open in the group stays open. */
  key: string;
  kind: Kind;
  widgets: ChatHeaderPart[];
}

/** The capsules for the parts that have something to show right now. Without a count, the
 *  viewers are a button like the others. */
export function chatHeaderGroups(parts: readonly ChatHeaderPart[], viewersCounted = true): ChatHeaderGroup[] {
  const kindOf = (id: ChatHeaderPart) => (id === 'viewers' && !viewersCounted ? 'buttons' : KIND[id]);
  const groups: ChatHeaderGroup[] = [];
  for (const id of parts) {
    const last = groups[groups.length - 1];
    if (last && last.kind === kindOf(id) && last.kind !== 'own') last.widgets.push(id);
    else {
      const kind = kindOf(id);
      const key = kind === 'own' ? id : `${kind}-${groups.filter((group) => group.kind === kind).length}`;
      groups.push({ key, kind, widgets: [id] });
    }
  }
  return groups;
}
