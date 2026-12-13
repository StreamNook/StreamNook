// How your chat looks, behind one button: your name and badges, the chat profile and the
// filter. Each row opens the same panel its own button opens elsewhere, from here.
import { useRef, useState, type ReactNode } from 'react';
import { BookmarkSimple, Funnel, Palette, SlidersHorizontal } from 'phosphor-react';
import ChatHeaderMenu, { type ChatHeaderMenuItem } from './ChatHeaderMenu';
import { useChatProfileControl } from './chatProfileContextStore';
import type { ChatHeaderWidget } from './chatHeaderLayout';
import { useAppStore } from '../../stores/AppStore';
import { LOCAL_VIEW_LABEL, useActiveLocalViews } from '../../stores/localChatViewStore';
import type { PopoverControl } from './usePopoverTrigger';

const ROWS: Partial<Record<ChatHeaderWidget, Pick<ChatHeaderMenuItem, 'icon' | 'label'>>> = {
  identity: { icon: <Palette size={15} />, label: 'Name and badges' },
  profiles: { icon: <BookmarkSimple size={15} />, label: 'Chat profile' },
  filter: { icon: <Funnel size={15} />, label: 'Filter' },
};

export default function ChatViewButton({
  widgets,
  channelKey,
  surfaceId,
  filterId,
  panel,
}: {
  widgets: readonly ChatHeaderWidget[];
  channelKey: string | null | undefined;
  surfaceId?: string | null;
  filterId?: string | null;
  panel: (id: ChatHeaderWidget, control: PopoverControl) => ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState<ChatHeaderWidget | null>(null);
  const { profile } = useChatProfileControl();
  const views = useActiveLocalViews(channelKey, surfaceId);
  const saved = useAppStore((s) => s.settings.chat_query?.filters?.find((f) => f.id === filterId && f.enabled));
  const filters = views.flatMap((v) => (v === 'r9k' ? [] : [LOCAL_VIEW_LABEL[v]])).concat(saved ? [saved.name || saved.expr] : []);
  const filtering = filters.length > 1 ? `${filters.length} filters` : (filters[0] ?? null);
  const items = widgets.flatMap((id): ChatHeaderMenuItem[] => {
    const row = ROWS[id];
    if (!row) return [];
    const on = id === 'filter' ? filtering : id === 'profiles' ? (profile?.name ?? null) : null;
    return [{ key: id, ...row, note: on ?? undefined, active: on !== null, onSelect: () => setShown(id) }];
  });
  return (
    <>
      <ChatHeaderMenu
        items={items}
        label={['Look and filter', ...items.flatMap((item) => item.note ?? [])].join(' \u00b7 ')}
        name="Look and filter: name and badges, chat profile, filter"
        icon={<SlidersHorizontal size={14} weight="bold" aria-hidden />}
        lit={items.some((item) => item.active)}
        onOpen={() => setShown(null)}
        buttonRef={button}
      />
      {widgets.map((id) => (
        <span key={id} className="contents">
          {panel(id, {
            open: shown === id,
            anchor: button,
            onOpenChange: (open) => setShown((was) => (open ? id : was === id ? null : was)),
          })}
        </span>
      ))}
    </>
  );
}
