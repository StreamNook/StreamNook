// How your chat looks, behind one button: your name and badges, the chat profile and the
// filter. Each row opens the same panel its own button opens elsewhere, from here.
import { useRef, useState, type ReactNode } from 'react';
import { BookmarkSimple, CoatHanger, Funnel, SlidersHorizontal } from 'phosphor-react';
import ChatHeaderMenu, { type ChatHeaderMenuItem } from './ChatHeaderMenu';
import { useChatProfileControl } from './chatProfileContextStore';
import { useAppStore } from '../../stores/AppStore';
import { LOCAL_VIEW_LABEL_KEY, useActiveLocalViews } from '../../stores/localChatViewStore';
import type { PopoverControl } from './usePopoverTrigger';
import { useT } from '../../i18n';

export type LookPanel = 'identity' | 'profiles' | 'filter';

const ROWS: Record<LookPanel, { icon: ChatHeaderMenuItem['icon']; labelKey: string }> = {
  identity: { icon: <CoatHanger size={15} />, labelKey: 'chat-view-button-closet' },
  profiles: { icon: <BookmarkSimple size={15} />, labelKey: 'chat-view-button-profile' },
  filter: { icon: <Funnel size={15} />, labelKey: 'chat-view-button-filter' },
};

export default function ChatViewButton({
  panels,
  channelKey,
  surfaceId,
  filterId,
  panel,
}: {
  panels: readonly LookPanel[];
  channelKey: string | null | undefined;
  surfaceId?: string | null;
  filterId?: string | null;
  panel: (id: LookPanel, control: PopoverControl) => ReactNode;
}) {
  const t = useT();
  const button = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState<LookPanel | null>(null);
  const { profile } = useChatProfileControl();
  const views = useActiveLocalViews(channelKey, surfaceId);
  const saved = useAppStore((s) => s.settings.chat_query?.filters?.find((f) => f.id === filterId && f.enabled));
  const filters = views.flatMap((v) => (v === 'r9k' ? [] : [t(LOCAL_VIEW_LABEL_KEY[v])])).concat(saved ? [saved.name || saved.expr] : []);
  const filtering = filters.length > 1 ? t('chat-view-button-filters-count', { count: filters.length }) : (filters[0] ?? null);
  const items = panels.map((id): ChatHeaderMenuItem => {
    const on = id === 'filter' ? filtering : id === 'profiles' ? (profile?.name ?? null) : null;
    const { icon, labelKey } = ROWS[id];
    return { key: id, icon, label: t(labelKey), note: on ?? undefined, active: on !== null, onSelect: () => setShown(id) };
  });
  return (
    <>
      <ChatHeaderMenu
        items={items}
        label={[t('chat-view-button-look'), ...items.flatMap((item) => item.note ?? [])].join(' \u00b7 ')}
        name={t('chat-view-button-look-detail')}
        icon={<SlidersHorizontal size={14} weight="bold" aria-hidden />}
        lit={items.some((item) => item.active)}
        onOpen={() => setShown(null)}
        buttonRef={button}
      />
      {panels.map((id) => (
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
