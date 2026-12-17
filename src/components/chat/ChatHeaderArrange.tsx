// Editing the bar above chat: one row per thing it can show, in the order the bar shows them.
// The switch shows or hides it, the handle moves it, and the real bar follows every change.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'framer-motion';
import {
  ArrowSquareOut,
  BookmarkSimple,
  CoatHanger,
  DotsSixVertical,
  LinkSimple,
  MagnifyingGlass,
  PushPin,
  SlidersHorizontal,
  Translate,
  X,
  type Icon,
  type IconProps,
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { LiveDot } from '../ui/LiveDot';
import { Toggle } from '../ui/Toggle';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { setSettingsFields } from '../../utils/settingsFields';
import {
  CHAT_HEADER_WIDGETS,
  chatHeaderHidden,
  chatHeaderRows,
  pickedChatHeader,
  savedChatHeader,
  type ChatHeaderWidget,
} from './chatHeaderLayout';
import { t as translate, useT } from '../../i18n';

const ICONS: Record<ChatHeaderWidget, Icon | ((props: IconProps) => React.ReactElement)> = {
  platforms: LinkSimple,
  look: SlidersHorizontal,
  profile: BookmarkSimple,
  closet: CoatHanger,
  viewers: () => <LiveDot />,
  pinned: PushPin,
  translate: Translate,
  search: MagnifyingGlass,
  popout: ArrowSquareOut,
};

/** Why a widget that is switched on still does not show in this chat. */
export type ChatHeaderAbsences = Partial<Record<ChatHeaderWidget, string>>;

function save(next: string[] | null): void {
  useAppStore.setState((s) => ({ settings: { ...s.settings, chat_header: next } }));
  void setSettingsFields({ chat_header: next }).catch(() => {
    useAppStore.getState().addToast(translate('chat-header-arrange-save-failed'), 'error');
  });
}

const upAndDown: Modifier = ({ transform }) => ({ ...transform, x: 0 });

function Row({ id, on, absence, onToggle }: { id: ChatHeaderWidget; on: boolean; absence?: string; onToggle: () => void }) {
  const t = useT();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: { draggable: !on },
  });
  const Mark = ICONS[id];
  const { name, about } = CHAT_HEADER_WIDGETS[id];
  return (
    <li
      ref={setNodeRef}
      data-chat-header-row={id}
      data-on={on}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative flex h-[46px] items-center gap-2.5 rounded-lg pl-1 pr-2.5 ${
        isDragging
          ? 'z-10 bg-surface shadow-[0_10px_24px_-8px_rgba(0,0,0,0.6)] ring-1 ring-borderLight'
          : 'transition-colors hover:bg-textPrimary/[0.05]'
      }`}
    >
      {on ? (
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t('chat-header-arrange-move', { name })}
          className="grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 active:cursor-grabbing"
        >
          <DotsSixVertical size={16} weight="bold" aria-hidden />
        </button>
      ) : (
        <span className="w-6 shrink-0" />
      )}
      <span className={`grid w-4 shrink-0 place-items-center ${on ? 'text-textPrimary' : 'text-textSecondary'}`}>
        <Mark size={15} aria-hidden />
      </span>
      <span className="min-w-0 flex-1 cursor-pointer" onClick={onToggle}>
        <span className={`block truncate text-[13px] font-medium leading-[17px] ${on ? 'text-textPrimary' : 'text-textSecondary'}`}>
          {name}
        </span>
        <span className="block truncate text-[11.5px] leading-[15px] text-textSecondary">{(on && absence) || about}</span>
      </span>
      <Toggle enabled={on} ariaLabel={name} onChange={onToggle} />
    </li>
  );
}

/** The list itself. Used by the panel under the bar and by Settings. */
export function ChatHeaderList({ absences }: { absences?: ChatHeaderAbsences }) {
  const t = useT();
  const picked = pickedChatHeader(useAppStore((s) => s.settings.chat_header));
  const [arranged, setArranged] = useState<readonly ChatHeaderWidget[]>([]);
  // A row switched off stays where it is until the list is opened again.
  const stillTrue = arranged.filter((id) => picked.includes(id)).join() === picked.join() && arranged.length > 0;
  const rows = stillTrue ? [...arranged] : chatHeaderRows(picked);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 3 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const change = (next: ChatHeaderWidget[], on: (id: ChatHeaderWidget) => boolean) => {
    setArranged(next);
    save(savedChatHeader(next.filter(on)));
  };
  const drop = ({ active, over }: DragEndEvent) => {
    if (!over || over.id === active.id) return;
    const from = rows.indexOf(active.id as ChatHeaderWidget);
    const to = rows.indexOf(over.id as ChatHeaderWidget);
    change(arrayMove(rows, from, to), (id) => picked.includes(id));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDown]} onDragEnd={drop}>
      <SortableContext items={rows} strategy={verticalListSortingStrategy}>
        <ul aria-label={t('chat-header-arrange-list-label')} className="m-0 list-none p-0">
          {rows.map((id) => (
            <Row
              key={id}
              id={id}
              on={picked.includes(id)}
              absence={absences?.[id]}
              onToggle={() => change(rows, (held) => picked.includes(held) !== (held === id))}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

/** Hiding the bar keeps what was picked for when it comes back. */
export function setChatHeaderHidden(hidden: boolean): void {
  save(savedChatHeader(pickedChatHeader(useAppStore.getState().settings.chat_header), hidden));
}

const WIDTH = 340;

/** The panel under a chat's bar. `anchor` is the bar, which may be empty. */
export default function ChatHeaderArrange({ anchor, absences, onClose }: {
  anchor: HTMLElement | null;
  absences?: ChatHeaderAbsences;
  onClose: () => void;
}) {
  const t = useT();
  const saved = useAppStore((s) => s.settings.chat_header);
  const hidden = chatHeaderHidden(saved);
  const usual = !hidden && savedChatHeader(pickedChatHeader(saved)) === null;
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const [place, setPlace] = useState({ top: 48, left: 8, width: WIDTH });
  const move = useCallback(() => {
    const at = anchor?.getBoundingClientRect();
    if (!at) return;
    const width = Math.min(WIDTH, window.innerWidth - 16);
    const left = Math.max(8, Math.min(at.right - width - 8, window.innerWidth - width - 8));
    setPlace({ top: Math.round(at.bottom + 8), left: Math.round(left), width: Math.round(width) });
  }, [anchor]);
  useEffect(() => {
    window.addEventListener('resize', move);
    const watcher = new ResizeObserver(move);
    if (anchor) watcher.observe(anchor);
    return () => {
      window.removeEventListener('resize', move);
      watcher.disconnect();
    };
  }, [anchor, move]);
  useEffect(() => panel?.focus(), [panel]);

  const markInside = useOutsidePress(true, [{ current: panel }], onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const action =
    'rounded-lg px-2 py-1 text-[12px] font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:pointer-events-none disabled:opacity-40';

  return createPortal(
    <motion.div
      ref={setPanel}
      role="dialog"
      aria-label={t('chat-header-arrange-dialog-label')}
      tabIndex={-1}
      data-sn-owns-keys=""
      onPointerDownCapture={markInside}
      style={{
        position: 'fixed',
        ...place,
        maxHeight: `calc(100vh - ${place.top + 12}px)`,
        zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
      }}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      className="glass-flyout flex flex-col rounded-2xl p-2 outline-none"
    >
      <div className="flex items-start justify-between gap-3 px-2 pb-2 pt-1">
        <div>
          <h2 className="text-[13.5px] font-semibold text-textPrimary">{t('chat-header-arrange-title')}</h2>
          <p className="mt-0.5 text-[12px] leading-4 text-textSecondary">
            {hidden ? t('chat-header-arrange-hidden-note') : t('chat-header-arrange-hint')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common-done')}
          className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
        >
          <X size={12} weight="bold" aria-hidden />
        </button>
      </div>
      {!hidden && (
        <div className="custom-scrollbar min-h-0 overflow-y-auto overflow-x-hidden">
          <ChatHeaderList absences={absences} />
        </div>
      )}
      <div className="mt-1.5 flex items-center justify-between border-t border-borderSubtle pt-1.5">
        <button type="button" className={action} onClick={() => setChatHeaderHidden(!hidden)}>
          {hidden ? t('chat-header-arrange-show-bar') : t('chat-header-arrange-hide-bar')}
        </button>
        {!hidden && (
          <button type="button" className={action} disabled={usual} onClick={() => save(null)}>
            {t('common-reset')}
          </button>
        )}
      </div>
      {hidden && (
        <p className="px-2 pb-1 pt-1 text-[11.5px] leading-4 text-textSecondary">
          {t('chat-header-arrange-restore-note')}
        </p>
      )}
    </motion.div>,
    document.body,
  );
}
