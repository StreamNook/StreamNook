// Arranging the chat header: what shows, in order, above what does not. Pieces drag between
// the two, and a press moves one across. Every change is live in the header above.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'framer-motion';
import {
  ArrowSquareOut,
  BookmarkSimple,
  DotsThree,
  Funnel,
  Gift,
  Lightning,
  MagnifyingGlass,
  Palette,
  PictureInPicture,
  PushPin,
  SidebarSimple,
  SlidersHorizontal,
  TextAa,
  Timer,
  Translate,
  LinkSimple,
  X,
  type Icon,
  type IconProps,
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { LiveDot } from '../ui/LiveDot';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { setSettingsFields } from '../../utils/settingsFields';
import {
  CHAT_HEADER_WIDGETS,
  DEFAULT_CHAT_HEADER,
  addChatHeaderWidget,
  chatHeaderLayout,
  hiddenChatHeaderWidgets,
  placeChatHeaderWidget,
  type ChatHeaderWidget,
} from './chatHeaderLayout';

const ICONS: Record<ChatHeaderWidget, Icon | ((props: IconProps) => React.ReactElement)> = {
  platforms: LinkSimple,
  look: SlidersHorizontal,
  identity: Palette,
  profiles: BookmarkSimple,
  filter: Funnel,
  viewers: () => <LiveDot />,
  uptime: Timer,
  speed: Lightning,
  drops: Gift,
  pinned: PushPin,
  translate: Translate,
  search: MagnifyingGlass,
  textsize: TextAa,
  dock: SidebarSimple,
  popout: ArrowSquareOut,
  float: PictureInPicture,
  menu: DotsThree,
};

const SHOWN = 'shown';
const HIDDEN = 'hidden';

function save(layout: readonly ChatHeaderWidget[] | null): void {
  void setSettingsFields({ chat_header: layout }).catch(() => {
    useAppStore.getState().addToast("Couldn't save the chat header", 'error');
  });
}

function Piece({ id, shown, lifted = false }: { id: ChatHeaderWidget; shown: boolean; lifted?: boolean }) {
  const Mark = ICONS[id];
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full pl-2.5 pr-3 text-[12px] font-medium ${
        shown || lifted
          ? 'chrome-glaze chrome-glaze--flat text-textPrimary'
          : 'bg-textPrimary/[0.04] text-textSecondary transition-colors group-hover:bg-textPrimary/[0.08] group-hover:text-textPrimary'
      } ${lifted ? 'shadow-[0_10px_24px_-8px_rgba(0,0,0,0.6)]' : ''}`}
    >
      <Mark size={13} weight="bold" aria-hidden />
      {CHAT_HEADER_WIDGETS[id]}
    </span>
  );
}

function DraggablePiece({ id, shown, onPress }: { id: ChatHeaderWidget; shown: boolean; onPress: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const name = CHAT_HEADER_WIDGETS[id];
  return (
    <button
      ref={setNodeRef}
      type="button"
      data-chat-header-piece={id}
      {...attributes}
      {...listeners}
      aria-label={shown ? `Hide ${name}` : `Show ${name}`}
      onClick={onPress}
      style={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.3 : 1 }}
      className="group cursor-grab touch-none rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 active:cursor-grabbing"
    >
      <Piece id={id} shown={shown} />
    </button>
  );
}

function Tray({ id, pieces, empty, onPress }: {
  id: typeof SHOWN | typeof HIDDEN;
  pieces: readonly ChatHeaderWidget[];
  empty: string;
  onPress: (piece: ChatHeaderWidget) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const shown = id === SHOWN;
  return (
    <SortableContext id={id} items={[...pieces]} strategy={inFlow}>
      <div
        ref={setNodeRef}
        data-chat-header-tray={id}
        className={`flex min-h-[44px] flex-wrap content-start items-center gap-1.5 rounded-xl p-2 transition-colors ${
          shown ? (isOver ? 'bg-textPrimary/[0.1]' : 'bg-textPrimary/[0.05]') : isOver ? 'bg-textPrimary/[0.05]' : ''
        }`}
      >
        {pieces.map((piece) => (
          <DraggablePiece key={piece} id={piece} shown={shown} onPress={() => onPress(piece)} />
        ))}
        {pieces.length === 0 && <p className="px-1 text-[12px] text-textSecondary">{empty}</p>}
      </div>
    </SortableContext>
  );
}

/** The trays wrap pieces of every width, so a drag reorders them for real and the page lays
 *  them out, instead of each piece sliding to where another one was. */
const inFlow = () => null;

const underPointerFirst: CollisionDetection = (args) => {
  const under = pointerWithin(args);
  return under.length > 0 ? under : closestCenter(args);
};

/** The two trays. Used by the chat header's own panel and by Settings. */
export function ChatHeaderTrays() {
  const saved = useAppStore((s) => s.settings.chat_header);
  const [draft, setDraft] = useState<ChatHeaderWidget[] | null>(null);
  const [held, setHeld] = useState<ChatHeaderWidget | null>(null);
  const layout = draft ?? chatHeaderLayout(saved);
  const hidden = hiddenChatHeaderWidgets(layout);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );

  const after = ({ active, over }: DragOverEvent | DragEndEvent): ChatHeaderWidget[] => {
    const piece = active.id as ChatHeaderWidget;
    if (!over || over.id === piece) return [...layout];
    if (over.id === HIDDEN || hidden.includes(over.id as ChatHeaderWidget)) return placeChatHeaderWidget(layout, piece, null);
    if (over.id === SHOWN) return layout.includes(piece) ? [...layout] : [...layout, piece];
    return placeChatHeaderWidget(layout, piece, layout.indexOf(over.id as ChatHeaderWidget));
  };
  const commit = (next: ChatHeaderWidget[]) => {
    useAppStore.setState((s) => ({ settings: { ...s.settings, chat_header: next } }));
    save(next);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={underPointerFirst}
      onDragStart={({ active }) => {
        setHeld(active.id as ChatHeaderWidget);
        setDraft([...layout]);
      }}
      onDragOver={(event) => {
        const next = after(event);
        if (next.join() !== layout.join()) setDraft(next);
      }}
      onDragEnd={(event) => {
        commit(after(event));
        setHeld(null);
        setDraft(null);
      }}
      onDragCancel={() => {
        setHeld(null);
        setDraft(null);
      }}
    >
      <div className="space-y-1">
        <Tray
          id={SHOWN}
          pieces={layout}
          empty="Nothing here, so chat starts at the very top."
          onPress={(piece) => commit(placeChatHeaderWidget(layout, piece, null))}
        />
        <Tray
          id={HIDDEN}
          pieces={hidden}
          empty="Everything is showing."
          onPress={(piece) => commit(addChatHeaderWidget(layout, piece))}
        />
      </div>
      {createPortal(
        <DragOverlay dropAnimation={{ duration: 160, easing: 'ease-out' }} zIndex={100000}>
          {held && <Piece id={held} shown lifted />}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
}

export function ChatHeaderArrangeActions() {
  const saved = useAppStore((s) => s.settings.chat_header);
  const layout = chatHeaderLayout(saved);
  const usual = layout.join() === DEFAULT_CHAT_HEADER.join();
  const action =
    'rounded-lg px-2 py-1 text-[12px] font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:pointer-events-none disabled:opacity-40';
  const set = (next: ChatHeaderWidget[] | null) => {
    useAppStore.setState((s) => ({ settings: { ...s.settings, chat_header: next } }));
    save(next);
  };
  return (
    <div className="flex items-center justify-between">
      <button type="button" className={action} disabled={layout.length === 0} onClick={() => set([])}>
        Hide it all
      </button>
      <button type="button" className={action} disabled={usual} onClick={() => set(null)}>
        Reset
      </button>
    </div>
  );
}

const WIDTH = 348;

/** The panel under a chat's header. `anchor` is the header, which may be empty. */
export default function ChatHeaderArrange({ anchor, onClose }: { anchor: HTMLElement | null; onClose: () => void }) {
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const [place, setPlace] = useState({ top: 48, left: 8, width: WIDTH });
  const move = useCallback(() => {
    const at = anchor?.getBoundingClientRect();
    if (!at) return;
    const width = Math.min(WIDTH, Math.max(260, at.width - 16));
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

  return createPortal(
    <motion.div
      ref={setPanel}
      role="dialog"
      aria-label="Arrange the chat header"
      tabIndex={-1}
      data-sn-owns-keys=""
      onPointerDownCapture={markInside}
      style={{ position: 'fixed', ...place, zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)' }}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      className="glass-flyout rounded-2xl p-2.5 outline-none"
    >
      <div className="flex items-start justify-between gap-3 px-1.5 pb-2.5 pt-0.5">
        <div>
          <h2 className="text-[13.5px] font-semibold text-textPrimary">Arrange this bar</h2>
          <p className="mt-0.5 text-[12px] leading-4 text-textSecondary">Drag to reorder, or press a piece to move it in or out.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Done arranging"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
        >
          <X size={12} weight="bold" aria-hidden />
        </button>
      </div>
      <ChatHeaderTrays />
      <div className="mt-1.5 border-t border-borderSubtle pt-1.5">
        <ChatHeaderArrangeActions />
      </div>
    </motion.div>,
    document.body,
  );
}
