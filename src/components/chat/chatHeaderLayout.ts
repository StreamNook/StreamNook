// What the chat header shows and in what order. The saved list is the whole truth: an empty
// list is an empty header. Nothing saved means the header StreamNook ships with.
export const CHAT_HEADER_WIDGETS = {
  platforms: 'Linked chats',
  look: 'Look and filter',
  identity: 'Name and badges',
  profiles: 'Chat profile',
  filter: 'Filter',
  viewers: 'Viewers',
  uptime: 'Live time',
  speed: 'Chat speed',
  drops: 'Drops',
  pinned: 'Pinned message',
  translate: 'Translate',
  search: 'Search',
  textsize: 'Text size',
  dock: 'Dock',
  popout: 'Pop out',
  float: 'Float over desktop',
  menu: 'More',
} as const;

export type ChatHeaderWidget = keyof typeof CHAT_HEADER_WIDGETS;

export const DEFAULT_CHAT_HEADER: readonly ChatHeaderWidget[] = [
  'platforms',
  'look',
  'viewers',
  'pinned',
  'menu',
];

/** What "Look and filter" holds, less any that stands on the bar by itself. */
const LOOK_WIDGETS: readonly ChatHeaderWidget[] = ['identity', 'profiles', 'filter'];

export const lookWidgets = (layout: readonly ChatHeaderWidget[]): ChatHeaderWidget[] =>
  LOOK_WIDGETS.filter((id) => !layout.includes(id));

/** Widgets of one kind that stand beside each other share a capsule. */
type Kind = 'buttons' | 'numbers' | 'own';
const KIND: Record<ChatHeaderWidget, Kind> = {
  platforms: 'own',
  look: 'buttons',
  identity: 'buttons',
  profiles: 'buttons',
  filter: 'buttons',
  viewers: 'numbers',
  uptime: 'numbers',
  speed: 'numbers',
  drops: 'buttons',
  pinned: 'buttons',
  translate: 'buttons',
  search: 'buttons',
  textsize: 'buttons',
  dock: 'buttons',
  popout: 'buttons',
  float: 'buttons',
  menu: 'buttons',
};

const isWidget = (id: string): id is ChatHeaderWidget => Object.hasOwn(CHAT_HEADER_WIDGETS, id);

export function chatHeaderLayout(saved: readonly string[] | null | undefined): readonly ChatHeaderWidget[] {
  return saved ? [...new Set(saved)].filter(isWidget) : DEFAULT_CHAT_HEADER;
}

export function hiddenChatHeaderWidgets(layout: readonly ChatHeaderWidget[]): ChatHeaderWidget[] {
  return (Object.keys(CHAT_HEADER_WIDGETS) as ChatHeaderWidget[]).filter((id) => !layout.includes(id));
}

export interface ChatHeaderGroup {
  /** Steady while widgets come and go, so a menu open in the group stays open. */
  key: string;
  kind: Kind;
  widgets: ChatHeaderWidget[];
}

/** The capsules for the widgets that have something to show right now. Without a count, the
 *  viewers are a button like the others. */
export function chatHeaderGroups(widgets: readonly ChatHeaderWidget[], viewersCounted = true): ChatHeaderGroup[] {
  const kindOf = (id: ChatHeaderWidget) => (id === 'viewers' && !viewersCounted ? 'buttons' : KIND[id]);
  const groups: ChatHeaderGroup[] = [];
  for (const id of widgets) {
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

/** `widgets` with `id` put where it fits best: after the last of its kind, and never past a
 *  closing "More". */
export function addChatHeaderWidget(widgets: readonly ChatHeaderWidget[], id: ChatHeaderWidget): ChatHeaderWidget[] {
  const end = widgets[widgets.length - 1] === 'menu' && id !== 'menu' ? widgets.length - 1 : widgets.length;
  const alike = widgets.slice(0, end).map((held) => KIND[held]).lastIndexOf(KIND[id]);
  return placeChatHeaderWidget(widgets, id, alike === -1 ? end : alike + 1);
}

/** `widgets` with `id` moved to `at`, or taken out when `at` is null. */
export function placeChatHeaderWidget(
  widgets: readonly ChatHeaderWidget[],
  id: ChatHeaderWidget,
  at: number | null,
): ChatHeaderWidget[] {
  const rest = widgets.filter((held) => held !== id);
  return at === null ? rest : [...rest.slice(0, at), id, ...rest.slice(at)];
}
