/** Desktop portaled Stream Queue dialog anchored to the TitleBar StreamQueueButton. */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  ArrowsClockwise,
  CircleNotch,
  DotsSixVertical,
  Play,
  Queue,
  Trash,
  X,
} from 'phosphor-react';
import type { QueuedStream, QueuedStreamStatus } from '../types';
import type { ProviderId } from '../types/providers';
import { useAppStore } from '../stores/AppStore';
import { queuedStreamKey, useStreamQueueStore } from '../stores/streamQueueStore';
import { useOutsidePress } from '../hooks/useOutsidePress';
import { Tooltip } from './ui/Tooltip';
import { ProviderLogo } from './ProviderLogo';
import { t as translate, useT } from '../i18n';
import { useFormat } from '../i18n/format';

const POPOVER_WIDTH = 368;
const VIEWPORT_MARGIN = 12;

interface PopoverPos {
  top: number;
  left?: number;
  right?: number;
}

function computePopoverPosition(anchor: HTMLElement | null): PopoverPos {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const narrow = vw < POPOVER_WIDTH + 32;
  const fallbackRight = narrow ? VIEWPORT_MARGIN : 16;
  if (!anchor) {
    return { top: Math.min(48, Math.max(VIEWPORT_MARGIN, vh - 120)), right: fallbackRight };
  }
  const rect = anchor.getBoundingClientRect();
  if (rect.width === 0 || rect.bottom <= 0) {
    return { top: Math.min(48, Math.max(VIEWPORT_MARGIN, vh - 120)), right: fallbackRight };
  }
  const top = Math.min(Math.max(VIEWPORT_MARGIN, rect.bottom + 8), Math.max(VIEWPORT_MARGIN, vh - 180));
  if (narrow) {
    return { top, right: VIEWPORT_MARGIN };
  }
  const preferredLeft = rect.left;
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - POPOVER_WIDTH - VIEWPORT_MARGIN);
  const left = Math.min(Math.max(VIEWPORT_MARGIN, preferredLeft), maxLeft);
  return { top, left };
}

interface SortableQueueRowProps {
  id: string;
  item: QueuedStream;
  index: number;
  total: number;
  status: QueuedStreamStatus | undefined;
  loadingStatus: boolean;
  isPlayingNow: boolean;
  anyPlayingNow: boolean;
  onPlayNow: (item: QueuedStream) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (item: QueuedStream) => void;
}

const SortableQueueRow: React.FC<SortableQueueRowProps> = ({
  id,
  item,
  index,
  total,
  status,
  loadingStatus,
  isPlayingNow,
  anyPlayingNow,
  onPlayNow,
  onMove,
  onRemove,
}) => {
  const t = useT();
  const fmt = useFormat();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
    zIndex: isDragging ? 2 : undefined,
  };

  const displayName = status?.userName || item.userName || item.login;
  const avatar = status?.profileImageUrl || item.profileImageUrl;
  const isLive = status?.isLive === true;
  const knownOffline = status !== undefined && !status.isLive;
  const category = status?.gameName || null;
  const viewers = status?.viewerCount;
  const provider = (item.provider || 'twitch') as ProviderId;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-center gap-2 rounded-lg px-2 py-2 transition-colors ${
        isDragging ? 'bg-textPrimary/[0.1] shadow-lg' : 'hover:bg-textPrimary/[0.05]'
      }`}
    >
      <button
        type="button"
        className="flex h-6 w-5 shrink-0 cursor-grab items-center justify-center rounded text-textMuted hover:text-textPrimary active:cursor-grabbing"
        aria-label={t('stream-queue-popover-reorder', { name: displayName })}
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical size={14} weight="bold" />
      </button>

      <div className="relative h-8 w-8 shrink-0">
        {avatar ? (
          <img
            src={avatar}
            alt={displayName}
            className="h-8 w-8 rounded-full object-cover bg-textPrimary/[0.06]"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-textPrimary/[0.08] text-xs font-semibold text-textSecondary uppercase">
            {displayName.slice(0, 1)}
          </div>
        )}
        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-tertiary ${
            isLive
              ? 'bg-emerald-400'
              : knownOffline
                ? 'bg-zinc-500'
                : 'bg-zinc-600/70'
          }`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {provider !== 'twitch' && (
            <span className="inline-flex shrink-0 items-center">
              <ProviderLogo provider={provider} size={12} />
            </span>
          )}
          <span className="truncate text-[13px] font-semibold text-textPrimary">{displayName}</span>
          {isLive && typeof viewers === 'number' && (
            <span className="shrink-0 text-[11px] font-medium text-textMuted tabular-nums">
              {fmt.number(viewers)}
            </span>
          )}
        </div>
        <div className="truncate text-[11px] text-textMuted">
          {isLive
            ? category || t('stream-queue-popover-live-now')
            : knownOffline
              ? t('stream-queue-popover-offline')
              : loadingStatus
                ? t('stream-queue-popover-checking')
                : t('stream-queue-popover-queued')}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <Tooltip content={t('stream-queue-popover-play-now', { name: displayName })} side="top" disabled={anyPlayingNow}>
          <button
            type="button"
            disabled={anyPlayingNow}
            onClick={() => onPlayNow(item)}
            aria-label={t('stream-queue-popover-play-now', { name: displayName })}
            className="flex h-7 w-7 items-center justify-center rounded-md text-textSecondary hover:bg-accent/20 hover:text-accent disabled:opacity-50 disabled:pointer-events-none transition-colors"
          >
            {isPlayingNow ? (
              <CircleNotch size={13} className="animate-spin" />
            ) : (
              <Play size={13} weight="fill" />
            )}
          </button>
        </Tooltip>

        <Tooltip content={t('stream-queue-popover-move-up', { name: displayName })} side="top" disabled={index === 0}>
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            aria-label={t('stream-queue-popover-move-up', { name: displayName })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-textMuted hover:bg-textPrimary/[0.08] hover:text-textPrimary disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <ArrowUp size={13} />
          </button>
        </Tooltip>

        <Tooltip content={t('stream-queue-popover-move-down', { name: displayName })} side="top" disabled={index === total - 1}>
          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            aria-label={t('stream-queue-popover-move-down', { name: displayName })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-textMuted hover:bg-textPrimary/[0.08] hover:text-textPrimary disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <ArrowDown size={13} />
          </button>
        </Tooltip>

        <Tooltip content={t('stream-queue-popover-remove', { name: displayName })} side="top">
          <button
            type="button"
            onClick={() => onRemove(item)}
            aria-label={t('stream-queue-popover-remove', { name: displayName })}
            className="flex h-7 w-7 items-center justify-center rounded-md text-textMuted hover:bg-error/15 hover:text-error transition-colors"
          >
            <Trash size={13} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

interface FooterSwitchRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

const FooterSwitchRow: React.FC<FooterSwitchRowProps> = ({ label, checked, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-xs text-textSecondary hover:bg-textPrimary/[0.05] hover:text-textPrimary transition-colors"
  >
    <span>{label}</span>
    <span
      aria-hidden="true"
      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-accent' : 'bg-textPrimary/15'
      }`}
    >
      <span
        className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-transform ${
          checked ? 'translate-x-3.5' : 'translate-x-0.5'
        }`}
      />
    </span>
  </button>
);

export interface StreamQueuePopoverProps {
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}

export const StreamQueuePopover: React.FC<StreamQueuePopoverProps> = ({ anchorRef }) => {
  const t = useT();
  const isOpen = useStreamQueueStore((s) => s.isOpen);
  const items = useStreamQueueStore((s) => s.items);
  const advanceOnOffline = useStreamQueueStore((s) => s.advance_on_offline);
  const advanceOnCategoryChange = useStreamQueueStore((s) => s.advance_on_category_change);
  const skipOffline = useStreamQueueStore((s) => s.skip_offline);
  const statusByKey = useStreamQueueStore((s) => s.statusByKey);
  const loadingStatus = useStreamQueueStore((s) => s.loadingStatus);
  const setOpen = useStreamQueueStore((s) => s.setOpen);
  const refreshStatus = useStreamQueueStore((s) => s.refreshStatus);
  const playNow = useStreamQueueStore((s) => s.playNow);
  const remove = useStreamQueueStore((s) => s.remove);
  const moveItem = useStreamQueueStore((s) => s.moveItem);
  const reorder = useStreamQueueStore((s) => s.reorder);
  const clear = useStreamQueueStore((s) => s.clear);
  const setOptions = useStreamQueueStore((s) => s.setOptions);

  const isCommandPaletteOpen = useAppStore((s) => s.isCommandPaletteOpen);

  const panelRef = useRef<HTMLDivElement>(null);
  const playingKeyRef = useRef<string | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [pos, setPos] = useState<PopoverPos>(() => computePopoverPosition(null));

  const close = useCallback(
    (restoreFocus = false) => {
      setOpen(false);
      if (restoreFocus) {
        queueMicrotask(() => anchorRef.current?.focus());
      }
    },
    [setOpen, anchorRef],
  );

  const markInside = useOutsidePress(isOpen, [panelRef, anchorRef], () => close(false));

  useEffect(() => {
    if (isCommandPaletteOpen && isOpen) {
      setOpen(false);
    }
  }, [isCommandPaletteOpen, isOpen, setOpen]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const update = () => setPos(computePopoverPosition(anchorRef.current));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [isOpen, anchorRef]);

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => panelRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, close]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const itemKeys = useMemo(() => items.map(queuedStreamKey), [items]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = itemKeys.indexOf(String(active.id));
      const newIndex = itemKeys.indexOf(String(over.id));
      if (oldIndex < 0 || newIndex < 0) return;
      const reordered = arrayMove(itemKeys, oldIndex, newIndex);
      void reorder(reordered);
    },
    [itemKeys, reorder],
  );

  const handlePlayNow = useCallback(
    (item: QueuedStream) => {
      const key = queuedStreamKey(item);
      if (playingKeyRef.current !== null) return;
      playingKeyRef.current = key;
      setPlayingKey(key);
      void playNow(item).finally(() => {
        playingKeyRef.current = null;
        setPlayingKey(null);
      });
    },
    [playNow],
  );

  const handleMove = useCallback((index: number, delta: -1 | 1) => {
    void moveItem(index, delta);
  }, [moveItem]);

  const handleRemove = useCallback(
    (item: QueuedStream) => {
      const key = queuedStreamKey(item);
      const prevIndex = items.findIndex((it) => queuedStreamKey(it) === key);
      const label = statusByKey[key.toLowerCase()]?.userName || item.userName || item.login;
      void remove(item.provider, item.login, item.userId).then(() => {
        if (useStreamQueueStore.getState().items.some((it) => queuedStreamKey(it) === key)) return;
        useAppStore.getState().addToast(translate('stream-queue-popover-removed', { name: label }), 'info', {
          label: translate('common-undo'),
          onClick: () => {
            void (async () => {
              const store = useStreamQueueStore.getState();
              const ok = await store.add(item);
              if (!ok || prevIndex < 0) return;
              const keys = useStreamQueueStore.getState().items.map(queuedStreamKey);
              const addedIdx = keys.indexOf(key);
              if (addedIdx >= 0 && addedIdx !== prevIndex) {
                keys.splice(addedIdx, 1);
                keys.splice(Math.min(prevIndex, keys.length), 0, key);
                await store.reorder(keys);
              }
            })();
          },
        });
      });
    },
    [items, statusByKey, remove],
  );

  const handleClear = useCallback(() => {
    if (items.length === 0) return;
    const snapshot = [...items];
    const count = snapshot.length;
    void clear().then(() => {
      if (useStreamQueueStore.getState().items.length > 0) return;
      useAppStore.getState().addToast(
        translate('stream-queue-popover-cleared', { count }),
        'info',
        {
          label: translate('common-undo'),
          onClick: () => {
            void (async () => {
              const store = useStreamQueueStore.getState();
              for (const it of snapshot) {
                await store.add(it);
              }
            })();
          },
        },
      );
    });
  }, [items, clear]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-label={t('stream-queue-popover-title')}
          tabIndex={-1}
          data-keeps-player-fullscreen
          onPointerDownCapture={markInside}
          className="glass-flyout !p-0 flex flex-col overflow-hidden outline-none"
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            right: pos.right,
            width: POPOVER_WIDTH,
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'min(540px, calc(100vh - 64px))',
            zIndex: 'var(--sn-z-titlebar-menu)',
            transformOrigin: 'top left',
          }}
          initial={{ opacity: 0, scale: 0.96, y: -5 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.12, ease: 'easeIn' } }}
          transition={{
            type: 'spring',
            stiffness: 360,
            damping: 32,
            mass: 0.9,
            opacity: { duration: 0.15, ease: 'easeOut' },
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-borderSubtle px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Queue size={16} className="shrink-0 text-accent" />
              <h2 className="truncate text-sm font-semibold text-textPrimary">{t('stream-queue-popover-title')}</h2>
              <span className="rounded-full bg-textPrimary/[0.08] px-1.5 py-0.5 text-[11px] font-semibold text-textSecondary tabular-nums">
                {items.length}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <Tooltip content={t('stream-queue-popover-refresh')} side="bottom">
                <button
                  type="button"
                  onClick={() => void refreshStatus()}
                  aria-label={t('stream-queue-popover-refresh-aria')}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-textSecondary hover:bg-textPrimary/[0.08] hover:text-textPrimary transition-colors"
                >
                  <ArrowsClockwise size={14} className={loadingStatus ? 'animate-spin' : ''} />
                </button>
              </Tooltip>

              {items.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="rounded-md px-2 py-1 text-xs font-medium text-textMuted hover:bg-error/15 hover:text-error transition-colors"
                  >
                    {t('common-clear')}
                  </button>
                  <span className="mx-0.5 h-3.5 w-px bg-borderSubtle" aria-hidden="true" />
                </>
              )}

              <Tooltip content={t('stream-queue-popover-close')} side="bottom">
                <button
                  type="button"
                  onClick={() => close(false)}
                  aria-label={t('stream-queue-popover-close')}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-textMuted hover:bg-textPrimary/[0.08] hover:text-textPrimary transition-colors"
                >
                  <X size={14} />
                </button>
              </Tooltip>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <Queue size={28} className="mb-2 text-textMuted/70" />
                <p className="text-sm font-medium text-textPrimary">{t('stream-queue-popover-empty')}</p>
                <p className="mt-1 text-xs text-textMuted leading-relaxed">
                  {t('stream-queue-popover-empty-hint')}
                </p>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={itemKeys} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-0.5">
                    {items.map((item, index) => {
                      const key = itemKeys[index];
                      const status = statusByKey[key.toLowerCase()];
                      return (
                        <SortableQueueRow
                          key={key}
                          id={key}
                          item={item}
                          index={index}
                          total={items.length}
                          status={status}
                          loadingStatus={loadingStatus}
                          isPlayingNow={playingKey === key}
                          anyPlayingNow={playingKey !== null}
                          onPlayNow={handlePlayNow}
                          onMove={handleMove}
                          onRemove={handleRemove}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>

          <div className="border-t border-borderSubtle bg-textPrimary/[0.04] px-2.5 py-2">
            <FooterSwitchRow
              label={t('stream-queue-popover-advance')}
              checked={advanceOnOffline}
              onToggle={() => void setOptions({ advance_on_offline: !advanceOnOffline })}
            />
            <FooterSwitchRow
              label={t('stream-queue-popover-switch-category')}
              checked={advanceOnCategoryChange}
              onToggle={() => void setOptions({ advance_on_category_change: !advanceOnCategoryChange })}
            />
            <FooterSwitchRow
              label={t('stream-queue-popover-skip-offline')}
              checked={skipOffline}
              onToggle={() => void setOptions({ skip_offline: !skipOffline })}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
