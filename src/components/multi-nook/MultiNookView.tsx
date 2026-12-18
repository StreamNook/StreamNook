import React, { useMemo, useState, useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import { makeKey } from '../../utils/providerKey';
import type { ProviderId } from '../../types/providers';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  pointerWithin,
  rectIntersection,
  CollisionDetection,
  useDroppable,
} from '@dnd-kit/core';
import {
  arrayMove,
  arraySwap,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  rectSwappingStrategy,
} from '@dnd-kit/sortable';
import { ArrowDownLeft, ArrowUpFromLine, ExternalLink } from 'lucide-react';
import { Tabs } from 'phosphor-react';
import { AnimatePresence } from 'framer-motion';
import { MultiNookCell } from './MultiNookCell';
import { showMultiNookCategory } from './multiNookCategory';
import MultiNookToolbar from './MultiNookToolbar';
import { MultiNookTutorial } from './MultiNookTutorial';
import { MultiNookTileMenu } from './MultiNookTileMenu';
import { MultiNookSliceChats, type SliceChat } from './MultiNookSliceChat';
import { MultiNookSplitGutters } from './MultiNookSplitGutters';
import { activeChatSlot, currentNookLayout, isGridVisible, usemultiNookStore } from '../../stores/multiNookStore';
import { useTutorialStore } from '../../stores/tutorialStore';
import { acquireChannel, releaseChannel } from '../../stores/chatConnectionStore';
import { Logger } from '../../utils/logger';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { DEFAULT_MULTI_NOOK_LAYOUT, type MultiNookPipRect, type MultiNookRaid, type MultiNookSlot, type MultiNookTileMeta, type NookPopoutAction } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import {
  GAP,
  MAX_PIP_W_FRAC,
  MIN_PIP_W_PX,
  PIP_EDGE_PAD,
  RATIO,
  nookLayout,
  type TilePlace,
} from './nookLayout';
import {
  TITLE_BAR_H,
  dockBandPlacement,
  holdOverlaps,
  sameOverlaps,
  toolbarPlacement,
  tuckActive,
  tileOverlapsFor,
  tuckFlipped,
  useTuckReveal,
  type TuckFlipInputs,
} from './tuckReveal';
import { setTuckFlip, useTuckHeldStore } from '../../stores/tuckHeldStore';
import { useTitleBarAutoHide, useTitleBarAutoRevealed } from '../../hooks/useTitleBarAutoHide';
import { Tooltip } from '../ui/Tooltip';
import { t as translate, useT } from '../../i18n';

const DOCK_DROP_ID = 'dock-drop-zone';
const STAGE_PAD = 8;
const UNDOCK_DROP_ID = 'undock-drop-zone';
const PIP_SNAP_THRESHOLD = 12;

// Prefix for draggable docked pill IDs to distinguish from sortable grid cells
const DOCKED_PREFIX = 'docked::';

export const MultiNookView: React.FC = () => {
  // Subscribe to the two pieces of state actually rendered here; take the
  // actions without subscribing (they never change identity). A bare
  // `usemultiNookStore()` re-rendered this grid, and therefore every tile, on
  // any store mutation at all.
  const slots = usemultiNookStore((s) => s.slots);
  const maximizedSlotId = usemultiNookStore((s) => s.maximizedSlotId);
  const draftShare = usemultiNookStore((s) => s.draftShare);
  const draftColWeights = usemultiNookStore((s) => s.draftColWeights);
  const draftRowWeights = usemultiNookStore((s) => s.draftRowWeights);
  const draftSliceVideoShare = usemultiNookStore((s) => s.draftSliceVideoShare);
  const draftPipRects = usemultiNookStore((s) => s.draftPipRects);
  const isResizingLayout = usemultiNookStore((s) => s.isResizingLayout);
  const pipOverlaysHidden = usemultiNookStore((s) => s.pipOverlaysHidden);
  const pipZOrder = usemultiNookStore((s) => s.pipZOrder);
  const {
    reorderSlots,
    dockSlot,
    undockSlot,
    batchLoadMissingStreams,
    setMaximizedSlot,
    makeMainSlot,
    reconcileTileCaps,
    patchSlotMeta,
    setLayout,
    setDraftPipRects,
    setResizingLayout,
    bringPipToFront,
    popInSlot,
  } = usemultiNookStore.getState();
  const layout = useAppStore((s) => s.settings.multi_nook_layout) ?? DEFAULT_MULTI_NOOK_LAYOUT;
  const mainLayout = layout.mode === 'main_row' || layout.mode === 'main_column';
  const stripShare = draftShare ?? layout.strip_share;
  const colWeights = draftColWeights ?? layout.col_weights ?? null;
  const rowWeights = draftRowWeights ?? layout.row_weights ?? null;
  const sliceVideoShare = draftSliceVideoShare ?? layout.slice_video_share ?? null;
  const pipRects = draftPipRects ?? layout.pip_rects ?? null;
  const visibleSlots = useMemo(() => slots.filter(isGridVisible), [slots]);
  const minimizedSlots = useMemo(() => slots.filter((s) => s.isMinimized), [slots]);
  const poppedOutSlots = useMemo(() => slots.filter((s) => s.poppedOut), [slots]);
  const slotKeys = useMemo(
    () => visibleSlots.map((s) => makeKey(s.provider ?? 'twitch', s.channelLogin)),
    [visibleSlots],
  );

  // A maximized tile only counts while it's still a visible slot — guards against
  // a stale id (e.g. the tile was docked/removed) painting an empty overlay.
  const isMaximizing = maximizedSlotId != null && visibleSlots.some((s) => s.id === maximizedSlotId);

  // Esc restores the grid while a tile is filling the space.
  useEffect(() => {
    if (!isMaximizing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMaximizedSlot(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMaximizing, setMaximizedSlot]);

  // Mount the global Co-Stream Sync Controller

  // Keep every visible tile's chat connected in the background — not just the
  // focused one. This is what lets the moderator-log pane (and badge metadata)
  // cover all streams on screen and makes switching the focused chat instant.
  // The focused tile's chat is also held by the main ChatWidget; the store
  // ref-counts subscribers, so the overlap is harmless and changing focus never
  // drops a connection. Diff against a ref (rather than release-all/acquire-all)
  // so unchanged channels keep a steady ref count across renders.
  // Tracked by the store's own key space (bare login for Twitch, provider:channel
  // otherwise), because a Kick and a Twitch channel can share a name and must not
  // share a ref count. The bare channel and provider are kept alongside, since
  // acquire/release take those, not the composite key.
  const connectedChatRef = useRef<Map<string, { channel: string; provider: ProviderId }>>(new Map());
  useEffect(() => {
    const desired = new Map<
      string,
      { channel: string; provider: ProviderId; channelId: string | null }
    >();
    for (const s of slots) {
      if (s.isMinimized) continue;
      const provider = s.provider ?? 'twitch';
      desired.set(makeKey(provider, s.channelLogin), {
        channel: s.channelLogin,
        provider,
        channelId: s.channelId ?? null,
      });
    }
    for (const [key, want] of desired) {
      if (!connectedChatRef.current.has(key)) {
        connectedChatRef.current.set(key, { channel: want.channel, provider: want.provider });
        void acquireChannel(want.channel, want.channelId, want.provider, { background: true }).catch((err) =>
          Logger.error('[MultiNook] background chat acquire failed:', err),
        );
      }
    }
    for (const [key, held] of Array.from(connectedChatRef.current)) {
      if (!desired.has(key)) {
        connectedChatRef.current.delete(key);
        void releaseChannel(held.channel, held.provider, { background: true }).catch((err) =>
          Logger.warn('[MultiNook] background chat release failed:', err),
        );
      }
    }
  }, [slots]);

  // Release every background connection when leaving MultiNook.
  useEffect(() => {
    const held = connectedChatRef.current;
    return () => {
      for (const entry of Array.from(held.values())) {
        void releaseChannel(entry.channel, entry.provider, { background: true }).catch(() => {});
      }
      held.clear();
    };
  }, []);

  // Raids out of the grid's Twitch tiles. Rust holds one socket on their raid
  // topics (services/multi_nook_raids.rs); this only declares which channels,
  // keyed on the id set so a volume drag never re-sends it. Docked tiles are
  // included: the card is waiting when the tile comes back.
  const raidChannelKey = useMemo(
    () =>
      slots
        .filter((s) => (s.provider ?? 'twitch') === 'twitch' && s.channelId)
        .map((s) => s.channelId as string)
        .sort()
        .join(','),
    [slots],
  );
  useEffect(() => {
    invoke('set_multi_nook_raid_channels', {
      channelIds: raidChannelKey ? raidChannelKey.split(',') : [],
    }).catch((err) => Logger.warn('[MultiNook] raid channels update failed:', err));
  }, [raidChannelKey]);
  useEffect(() => {
    const unlisten = listen<MultiNookRaid>('multi-nook://raid', (e) => {
      usemultiNookStore.getState().markSlotsRaided(e.payload);
    });
    return () => {
      void unlisten.then((fn) => fn());
      // Leaving MultiNook closes the socket.
      invoke('set_multi_nook_raid_channels', { channelIds: [] }).catch(() => {});
    };
  }, []);

  // Track drag state: which type of item is being dragged
  const [dragSource, setDragSource] = useState<'visible' | 'docked' | 'tutorial' | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  // Clean up tutorial state precisely when a real stream is added
  useEffect(() => {
    if (slots.length > 0) {
      useTutorialStore.getState().reset();
    }
  }, [slots.length]);

  // Batch loader for concurrent instantiation. Tiles flagged offline (loadError)
  // are skipped so a failed/unreachable stream doesn't keep the loader re-firing.
  useEffect(() => {
    if (slots.some(s => !s.streamUrl && !s.loadError)) {
      batchLoadMissingStreams();
    }
  }, [slots, batchLoadMissingStreams]);

  // Titles and categories change mid-stream. Rust polls them for every Twitch
  // tile in one batch and reports changes (services/multi_nook_meta). Keyed on
  // the channel set, so a volume drag never re-sends it.
  const metaLoginKey = useMemo(
    () =>
      Array.from(
        new Set(slots.filter((s) => (s.provider ?? 'twitch') === 'twitch').map((s) => s.channelLogin.toLowerCase())),
      )
        .sort()
        .join(','),
    [slots],
  );
  useEffect(() => {
    // Held off the opening frame: a grid starts up to 25 streams at once, and
    // titles landing on every tile in the same moment starves the main thread
    // and stalls playback. Also covers preset loads, built from cached data.
    const t = setTimeout(() => {
      invoke('set_multi_nook_meta_channels', { logins: metaLoginKey ? metaLoginKey.split(',') : [] }).catch((err) =>
        Logger.warn('[MultiNook] tile metadata channels update failed:', err),
      );
    }, 3_000);
    return () => clearTimeout(t);
  }, [metaLoginKey]);
  useEffect(() => {
    const unlisten = listen<MultiNookTileMeta[]>('multi-nook://meta', (e) => {
      usemultiNookStore.getState().applySlotMetadata(e.payload);
    });
    return () => {
      void unlisten.then((fn) => fn());
      // Leaving MultiNook ends the poll.
      invoke('set_multi_nook_meta_channels', { logins: [] }).catch(() => {});
    };
  }, []);
  // A Kick, YouTube or TikTok tile's relay reports its stream ended, by slot.
  useEffect(() => {
    const unlisten = listen<{ slotId: string }>('multi-nook://tile-ended', (e) => {
      usemultiNookStore.getState().markSlotEnded(e.payload.slotId);
    });
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    const unlisten = listen<{ slotId: string }>('multi-nook://tile-restart', (e) => {
      void usemultiNookStore.getState().restartSlotStream(e.payload.slotId);
    });
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    const unlistenClosed = listen<{ slotId: string }>('nook-popout-closed', (e) => {
      if (e.payload?.slotId) {
        usemultiNookStore.getState().markSlotPoppedIn(e.payload.slotId);
      }
    });
    const unlistenAudio = listen<{ slotId: string; volume: number; muted: boolean }>(
      'nook-popout-audio',
      (e) => {
        if (e.payload?.slotId) {
          usemultiNookStore
            .getState()
            .applyPopoutAudio(e.payload.slotId, e.payload.volume, e.payload.muted);
        }
      },
    );
    const unlistenAction = listen<{ slotId: string; action: NookPopoutAction }>(
      'nook-popout-action',
      (e) => {
        const payload = e.payload;
        if (!payload?.slotId || !payload.action) return;
        const store = usemultiNookStore.getState();
        switch (payload.action.kind) {
          case 'remove': {
            const removed = store.slots.find((s) => s.id === payload.slotId);
            void store.removeSlot(payload.slotId);
            if (removed) {
              const { channelLogin, channelName, provider } = removed;
              const label = channelName || channelLogin;
              useAppStore.getState().addToast(translate('multi-nook-view-removed', { name: label }), 'info', {
                label: translate('common-undo'),
                onClick: () => {
                  void usemultiNookStore.getState().addSlot(channelLogin, provider);
                },
              });
            }
            break;
          }
          case 'retry':
            store.retrySlot(payload.slotId);
            break;
          case 'change_quality':
            void store.changeSlotQuality(payload.slotId, payload.action.quality);
            break;
          case 'add_raid_target': {
            const slot = store.slots.find((s) => s.id === payload.slotId);
            if (slot?.raid?.target_login) {
              void store.addSlot(slot.raid.target_login);
            }
            break;
          }
          case 'dismiss_raid':
            store.dismissSlotRaid(payload.slotId);
            break;
        }
      },
    );
    return () => {
      void unlistenClosed.then((fn) => fn());
      void unlistenAudio.then((fn) => fn());
      void unlistenAction.then((fn) => fn());
    };
  }, []);

  const hydratedNonTwitchRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const activeTokens = new Set<string>();
    for (const s of slots) {
      if (!s.offline && !s.loadError) {
        activeTokens.add(`${s.id}:${makeKey(s.provider ?? 'twitch', s.channelLogin)}`);
      }
    }
    for (const token of Array.from(hydratedNonTwitchRef.current)) {
      if (!activeTokens.has(token)) {
        hydratedNonTwitchRef.current.delete(token);
      }
    }
    for (const s of slots) {
      const slotCompositeKey = makeKey(s.provider ?? 'twitch', s.channelLogin);
      const token = `${s.id}:${slotCompositeKey}`;
      if ((s.provider ?? 'twitch') !== 'twitch' && !s.offline && !s.loadError && !s.startedAt && !hydratedNonTwitchRef.current.has(token)) {
        hydratedNonTwitchRef.current.add(token);
        const slotId = s.id;
        void invoke<{ started_at?: string; is_live?: boolean; title?: string; game_name?: string }>(
          'provider_channel_meta',
          { provider: s.provider, channel: s.channelLogin },
        )
          .then((meta) => {
            const cur = usemultiNookStore.getState().slots.find((item) => item.id === slotId);
            if (!cur || makeKey(cur.provider ?? 'twitch', cur.channelLogin) !== slotCompositeKey) {
              return;
            }
            if (meta?.is_live !== false) {
              patchSlotMeta(slotId, {
                startedAt: meta?.started_at || undefined,
                title: meta?.title || undefined,
                gameName: meta?.game_name || undefined,
              });
            }
          })
          .catch((err) => {
            Logger.warn('[MultiNook] provider channel meta hydration failed:', err);
          });
      }
    }
  }, [slots, patchSlotMeta]);

  // The tile whose chat is shown carries the watch EventSub socket, drops
  // monitoring and the predictions set; a second playing Twitch tile carries
  // channel-points presence only (matching 2 Twitch browser tabs). Rust moves
  // all of them (services/watch_session.rs). Keyed on focus + ordered Twitch
  // tile identity/docked state so a volume drag never re-sends it. Only this
  // grid declares: a popout chat is not a viewing context and must not take
  // the socket.
  const activeChatChannelId = usemultiNookStore((s) => s.activeChatChannelId);
  const focusTile = useMemo(() => activeChatSlot(slots, activeChatChannelId), [slots, activeChatChannelId]);
  const focusProvider = focusTile?.provider ?? 'twitch';
  const focusLogin = focusTile?.channelLogin ?? '';
  const focusId = focusTile?.channelId ?? '';
  const gridTilesKey = useMemo(
    () =>
      slots
        .filter((s) => (s.provider ?? 'twitch') === 'twitch' && s.channelLogin)
        .map((s) => `${s.id}\u0000${s.channelLogin.toLowerCase()}\u0000${s.channelId ?? ''}\u0000${s.isMinimized ? '1' : '0'}`)
        .join('\u0001'),
    [slots],
  );
  useEffect(() => {
    const tiles = gridTilesKey
      ? gridTilesKey.split('\u0001').map((entry) => {
          const [slot_id, login, user_id, min] = entry.split('\u0000');
          return { slot_id, provider: 'twitch', login, user_id, minimized: min === '1' };
        })
      : [];
    invoke('set_multi_nook_focus', {
      focus: focusLogin ? { provider: focusProvider, login: focusLogin, user_id: focusId } : null,
      tiles,
    }).catch((err) => Logger.warn('[MultiNook] focus update failed:', err));
  }, [focusProvider, focusLogin, focusId, gridTilesKey]);
  useEffect(
    () => () => {
      // Leaving MultiNook hands the socket back to the solo stream, if any.
      invoke('set_multi_nook_focus', { focus: null, tiles: [] }).catch(() => {});
    },
    [],
  );

  // Stable DOM order: sort visible slots by id so DOM nodes never move on reorder.
  const stableDomSlots = useMemo(
    () => [...visibleSlots].sort((a, b) => a.id.localeCompare(b.id)),
    [visibleSlots]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Custom collision detection: prioritize drop zones over grid cells
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);

    // Prioritize dock/undock zones
    const dockHit = pointerCollisions.find((c) => c.id === DOCK_DROP_ID);
    if (dockHit) return [dockHit];

    const undockHit = pointerCollisions.find((c) => c.id === UNDOCK_DROP_ID);
    if (undockHit) return [undockHit];

    // Fall back to standard grid collision for reordering
    return rectIntersection(args);
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    const id = event.active.id as string;
    setDragId(id);
    if (id.startsWith('tutorial::') || id.startsWith('docked::tutorial::')) {
      setDragSource('tutorial');
    } else if (id.startsWith(DOCKED_PREFIX)) {
      setDragSource('docked');
    } else {
      setDragSource('visible');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const currentSource = dragSource;
    setDragSource(null);
    setDragId(null);
    const { active, over } = event;

    if (!over) return;

    const activeId = active.id as string;
    
    // Completely ignore tutorial drags; useDndMonitor internally handles them!
    if (activeId.startsWith('tutorial::') || activeId.startsWith('docked::tutorial::')) {
      return;
    }

    // Dragging a visible cell → dock zone = dock it
    if (over.id === DOCK_DROP_ID && currentSource === 'visible') {
      Logger.debug(`Docking slot ${activeId} via drag gesture`);
      dockSlot(activeId);
      return;
    }

    // Dragging a docked pill → undock zone = undock it
    if (over.id === UNDOCK_DROP_ID && currentSource === 'docked') {
      const realId = activeId.replace(DOCKED_PREFIX, '');
      Logger.debug(`Undocking slot ${realId} via drag gesture`);
      undockSlot(realId);
      return;
    }

    // A main layout swaps two tiles rather than shifting the rest along, and a
    // swap into or out of the main spot makes the new tile main (sound and chat
    // follow, as with Make main).
    if (currentSource === 'visible' && active.id !== over.id && mainLayout) {
      const mainId = visibleSlots[0]?.id;
      const overId = over.id as string;
      if (activeId === mainId) {
        makeMainSlot(overId);
      } else if (overId === mainId) {
        makeMainSlot(activeId);
      } else {
        const a = slots.findIndex((s) => s.id === activeId);
        const b = slots.findIndex((s) => s.id === overId);
        if (a >= 0 && b >= 0) reorderSlots(arraySwap(slots, a, b));
      }
      return;
    }

    // Reorder (only for visible cells)
    if (currentSource === 'visible' && active.id !== over.id) {
      Logger.debug(`Reordering slot ${active.id} to ${over.id}`);
      const oldIndex = slots.findIndex((s) => s.id === active.id);
      const newIndex = slots.findIndex((s) => s.id === over.id);
      reorderSlots(arrayMove(slots, oldIndex, newIndex));
    }
  };

  const handleDragCancel = () => {
    setDragSource(null);
    setDragId(null);
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      window.requestAnimationFrame(() => {
        if (!Array.isArray(entries) || !entries.length) return;
        setDimensions({
          width: entries[0].contentRect.width,
          height: entries[0].contentRect.height,
        });
      });
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [visibleSlots.length]);

  const placeById = useMemo(() => {
    const places = nookLayout(
      dimensions.width,
      dimensions.height,
      visibleSlots.length,
      layout.mode,
      stripShare,
      GAP,
      {
        colWeights,
        rowWeights,
        sliceVideoShare,
        slotKeys,
        pipRects,
      },
    );
    return new Map(visibleSlots.map((s, i) => [s.id, places[i]]));
  }, [
    visibleSlots,
    dimensions,
    layout.mode,
    stripShare,
    colWeights,
    rowWeights,
    sliceVideoShare,
    slotKeys,
    pipRects,
  ]);

  const dimensionsRef = useRef(dimensions);
  const placeByIdRef = useRef<Map<string, TilePlace>>(placeById);
  const visibleSlotsRef = useRef<MultiNookSlot[]>(visibleSlots);
  const pipDragCleanupRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    dimensionsRef.current = dimensions;
    placeByIdRef.current = placeById;
    visibleSlotsRef.current = visibleSlots;
  }, [dimensions, placeById, visibleSlots]);

  useEffect(() => {
    return () => {
      pipDragCleanupRef.current?.();
      pipDragCleanupRef.current = null;
    };
  }, []);

  const handlePipMoveStart = useCallback(
    (slotId: string, e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const slot = visibleSlotsRef.current.find((s) => s.id === slotId);
      const place = placeByIdRef.current.get(slotId);
      const { width: stageW, height: stageH } = dimensionsRef.current;
      if (!slot || !place || stageW <= 0 || stageH <= 0) return;

      e.preventDefault();
      pipDragCleanupRef.current?.();
      bringPipToFront(slotId);
      setResizingLayout(true);

      const key = makeKey(slot.provider ?? 'twitch', slot.channelLogin);
      const baseRects: Record<string, MultiNookPipRect> = { ...(currentNookLayout().pip_rects ?? {}) };
      const startX = e.clientX;
      const startY = e.clientY;
      const originX = place.x;
      const originY = place.y;
      const tileW = place.w;
      const tileH = place.h;
      const pad = PIP_EDGE_PAD;
      const maxX = Math.max(pad, stageW - tileW - pad);
      const maxY = Math.max(pad, stageH - tileH - pad);
      let latestRect: MultiNookPipRect | null = null;

      const onMove = (ev: PointerEvent) => {
        let nx = Math.min(maxX, Math.max(pad, originX + (ev.clientX - startX)));
        let ny = Math.min(maxY, Math.max(pad, originY + (ev.clientY - startY)));
        if (!ev.altKey) {
          if (Math.abs(nx - pad) <= PIP_SNAP_THRESHOLD) nx = pad;
          else if (Math.abs(nx - maxX) <= PIP_SNAP_THRESHOLD) nx = maxX;
          if (Math.abs(ny - pad) <= PIP_SNAP_THRESHOLD) ny = pad;
          else if (Math.abs(ny - maxY) <= PIP_SNAP_THRESHOLD) ny = maxY;
        }
        latestRect = { x: nx / stageW, y: ny / stageH, w: tileW / stageW };
        setDraftPipRects({ ...baseRects, [key]: latestRect });
      };

      const finish = () => {
        cleanup();
        setResizingLayout(false);
        if (latestRect) {
          const next = { ...baseRects, [key]: latestRect };
          void setLayout({ pip_rects: next }).finally(() => setDraftPipRects(null));
        } else {
          setDraftPipRects(null);
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        if (pipDragCleanupRef.current === abort) pipDragCleanupRef.current = null;
      };

      const abort = () => {
        cleanup();
        setResizingLayout(false);
        setDraftPipRects(null);
      };

      pipDragCleanupRef.current = abort;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [bringPipToFront, setDraftPipRects, setLayout, setResizingLayout],
  );

  const handlePipResizeStart = useCallback(
    (slotId: string, corner: 'se' | 'sw', e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const slot = visibleSlotsRef.current.find((s) => s.id === slotId);
      const place = placeByIdRef.current.get(slotId);
      const { width: stageW, height: stageH } = dimensionsRef.current;
      if (!slot || !place || stageW <= 0 || stageH <= 0) return;

      e.preventDefault();
      pipDragCleanupRef.current?.();
      bringPipToFront(slotId);
      setResizingLayout(true);

      const key = makeKey(slot.provider ?? 'twitch', slot.channelLogin);
      const baseRects: Record<string, MultiNookPipRect> = { ...(currentNookLayout().pip_rects ?? {}) };
      const startX = e.clientX;
      const originX = place.x;
      const originY = place.y;
      const originW = place.w;
      const originRight = originX + originW;
      const pad = PIP_EDGE_PAD;
      const maxW = Math.floor(
        Math.min(stageW * MAX_PIP_W_FRAC, stageW - 2 * pad, Math.max(1, (stageH - 2 * pad) * RATIO)),
      );
      const minW = Math.min(MIN_PIP_W_PX, maxW);
      let latestRect: MultiNookPipRect | null = null;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const rawW = corner === 'se' ? originW + dx : originW - dx;
        let nextW = Math.round(Math.min(maxW, Math.max(minW, rawW)));
        let nextH = Math.max(1, Math.round(nextW / RATIO));
        if (nextH > stageH - 2 * pad) {
          nextH = Math.max(1, Math.floor(stageH - 2 * pad));
          nextW = Math.max(1, Math.floor(nextH * RATIO));
        }
        const rawX = corner === 'se' ? originX : originRight - nextW;
        const nextX = Math.min(Math.max(pad, stageW - nextW - pad), Math.max(pad, rawX));
        const nextY = Math.min(Math.max(pad, stageH - nextH - pad), Math.max(pad, originY));
        latestRect = { x: nextX / stageW, y: nextY / stageH, w: nextW / stageW };
        setDraftPipRects({ ...baseRects, [key]: latestRect });
      };

      const finish = () => {
        cleanup();
        setResizingLayout(false);
        if (latestRect) {
          const next = { ...baseRects, [key]: latestRect };
          void setLayout({ pip_rects: next }).finally(() => setDraftPipRects(null));
        } else {
          setDraftPipRects(null);
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        if (pipDragCleanupRef.current === abort) pipDragCleanupRef.current = null;
      };

      const abort = () => {
        cleanup();
        setResizingLayout(false);
        setDraftPipRects(null);
      };

      pipDragCleanupRef.current = abort;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [bringPipToFront, setDraftPipRects, setLayout, setResizingLayout],
  );

  const handlePipResetSize = useCallback(
    (slotId: string) => {
      const slot = visibleSlotsRef.current.find((s) => s.id === slotId);
      if (!slot) return;
      const key = makeKey(slot.provider ?? 'twitch', slot.channelLogin);
      const cur = currentNookLayout().pip_rects;
      if (!cur || !(key in cur)) return;
      const next = { ...cur };
      delete next[key];
      const cleaned = Object.keys(next).length > 0 ? next : undefined;
      setDraftPipRects(null);
      void setLayout({ pip_rects: cleaned });
    },
    [setDraftPipRects, setLayout],
  );

  // Sliced: each visible tile's chat rectangle, in tile order.
  const sliceChats = useMemo(
    () =>
      visibleSlots.flatMap((slot): SliceChat[] => {
        const rect = placeById.get(slot.id)?.chat;
        return rect ? [{ slot, rect }] : [];
      }),
    [visibleSlots, placeById],
  );

  // With a small-tile quality cap, a tile that changes role (made main, moved
  // to the strip, spotlighted, docked) restarts at its new size's quality.
  // Without one this finds nothing to do.
  const roleKey = `${layout.mode}|${layout.small_quality_cap ?? ''}|${maximizedSlotId ?? ''}|${visibleSlots.map((s) => s.id).join(',')}|${poppedOutSlots.map((s) => s.id).join(',')}`;
  useEffect(() => {
    void reconcileTileCaps();
  }, [roleKey, reconcileTileCaps]);

  // Show dock zone only when dragging a visible cell
  const showDockZone = dragSource === 'visible' || dragSource === 'tutorial';
  // Show undock zone only when dragging a docked pill
  const showUndockZone = dragSource === 'docked';

  // "Make room for chat": in a real Sliced layout the toolbar leaves the
  // layout and slides over the top of the stage when pointed at. A stage not
  // measured yet counts as sliced, so a cold open never shows the toolbar.
  const t = useT();
  const tuckSetting = useAppStore((s) => s.settings.multi_nook_tuck_bars === true);
  const unmeasured = dimensions.width === 0 && dimensions.height === 0;
  const reallySliced = layout.mode === 'sliced' && (unmeasured || sliceChats.length > 0);
  const tucked = tuckActive({
    mode: layout.mode,
    sliced: reallySliced,
    spotlight: isMaximizing,
    visibleTiles: visibleSlots.length,
    setting: tuckSetting,
  });
  const titleBarAutoHides = useTitleBarAutoHide();
  const titleBarShown = useTitleBarAutoRevealed();
  const toolbarMenuOpen = useTuckHeldStore((s) => s.menus > 0);
  const slideRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLButtonElement>(null);
  const reveal = useTuckReveal({
    active: tucked,
    triggerRef: bandRef,
    panelRef: slideRef,
    externalMenus: toolbarMenuOpen,
    dragging: dragSource !== null,
    barShown: titleBarAutoHides && titleBarShown,
    publishHeld: true,
  });
  const placement = toolbarPlacement({ tucked, titleBarAutoHide: titleBarAutoHides, titleBarShown });
  const dockPlacement = dockBandPlacement(tucked, titleBarAutoHides);
  // The first hidden frame lands without a transition.
  const [tuckAnimate, setTuckAnimate] = useState(false);
  useEffect(() => {
    if (!tucked) return;
    const raf = window.requestAnimationFrame(() => setTuckAnimate(true));
    return () => {
      window.cancelAnimationFrame(raf);
      setTuckAnimate(false);
    };
  }, [tucked]);

  // The top row's tile controls move down out from under a shown toolbar (tucked
  // or shifted down to clear an auto-revealed TitleBar); a tile keeps its offset
  // until the pointer leaves it.
  const untuckedClearsTitleBar = !tucked && titleBarAutoHides && titleBarShown;
  const overlapActive = tucked || titleBarAutoHides;
  const [pointerTile, setPointerTile] = useState<string | null>(null);
  const targetOverlaps = useMemo(() => {
    const base = tileOverlapsFor(placeById, { tucked, shown: reveal.shown, placement, stagePad: STAGE_PAD, dragId });
    if (!untuckedClearsTitleBar) return base;
    const out: Record<string, number> = { ...base };
    if (isMaximizing && maximizedSlotId && maximizedSlotId !== dragId) {
      out[maximizedSlotId] = Math.max(out[maximizedSlotId] ?? 0, TITLE_BAR_H);
      return out;
    }
    for (const [id, place] of placeById) {
      if (!place || id === dragId) continue;
      const px = Math.max(0, TITLE_BAR_H - (STAGE_PAD + place.y));
      if (px > (out[id] ?? 0)) out[id] = px;
    }
    return out;
  }, [placeById, tucked, reveal.shown, placement, dragId, untuckedClearsTitleBar, isMaximizing, maximizedSlotId]);
  const [tileOverlaps, setTileOverlaps] = useState<Record<string, number>>({});
  const nextOverlaps = holdOverlaps(tileOverlaps, targetOverlaps, overlapActive ? pointerTile : null);
  if (!sameOverlaps(nextOverlaps, tileOverlaps)) setTileOverlaps(nextOverlaps);
  const onStagePointerOver = (e: React.PointerEvent) => {
    const tile = (e.target as Element).closest?.('[data-nook-tile]')?.getAttribute('data-nook-tile') ?? null;
    if (tile !== pointerTile) setPointerTile(tile);
  };

  // Tucking or untucking resizes the stage: tiles and chat frames land in one
  // step, so no composer is clipped mid-glide. Chat frames take it in the
  // render that flips; tiles read it from the store, written in this commit.
  // It clears once the new size has landed, or after a few frames if the
  // size never changes.
  const flipInputs: TuckFlipInputs = { setting: tuckSetting, sliced: reallySliced };
  const [flipSeen, setFlipSeen] = useState(flipInputs);
  const [flipping, setFlipping] = useState<{ dims: typeof dimensions } | null>(null);
  if (flipSeen.setting !== flipInputs.setting || flipSeen.sliced !== flipInputs.sliced) {
    if (tuckFlipped(flipSeen, flipInputs)) setFlipping({ dims: dimensions });
    setFlipSeen(flipInputs);
  }
  const tuckFlip = flipping !== null;
  useLayoutEffect(() => {
    setTuckFlip(tuckFlip);
  }, [tuckFlip]);
  useEffect(() => () => setTuckFlip(false), []);
  useEffect(() => {
    if (!flipping) return;
    const landed = flipping.dims !== dimensions;
    let raf = 0;
    let frames = 0;
    const step = () => {
      frames += 1;
      if (landed || frames >= 3) setFlipping(null);
      else raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [flipping, dimensions]);

  const dockedCount = minimizedSlots.length;
  const poppedOutCount = poppedOutSlots.length;
  const trayCount = dockedCount + poppedOutCount;
  const tuckTooltip =
    poppedOutCount > 0 && dockedCount > 0
      ? t('multi-nook-view-tuck-mixed', { docked: dockedCount, popped: poppedOutCount })
      : poppedOutCount > 0
        ? t('multi-nook-view-tuck-popped', { count: poppedOutCount })
        : dockedCount === 1
          ? t('multinook-tuck-docked-one')
          : t('multinook-tuck-docked-many', { count: dockedCount });

  return (
    <div className="flex flex-col h-full bg-background relative overflow-hidden">
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <MultiNookToolbar
          isDragging={showDockZone}
          dockDropId={DOCK_DROP_ID}
          dockedPrefix={DOCKED_PREFIX}
          clearTitleBar={untuckedClearsTitleBar}
          tuck={
            tucked
              ? { shown: reveal.shown, top: placement.top, dockTop: dockPlacement.top, animate: tuckAnimate }
              : undefined
          }
          tuckSlideRef={slideRef}
        />

        {tucked && (
          <Tooltip
            content={tuckTooltip}
            side="bottom"
            delay={300}
            disabled={trayCount === 0 || reveal.shown}
          >
            <button
              ref={bandRef}
              type="button"
              aria-label={t('multinook-tuck-show-controls')}
              onClick={reveal.click}
              {...reveal.triggerProps}
              className="group absolute inset-x-0 top-0 z-[28] flex h-2 items-start justify-center"
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            >
              <span
                aria-hidden
                className={`relative mt-[2px] h-[3px] w-9 rounded-full transition-colors ${
                  trayCount > 0 ? 'bg-accent' : 'bg-textPrimary/25 group-hover:bg-textPrimary/55'
                }`}
              >
                {trayCount > 0 && (
                  <span className="absolute left-full top-1/2 ml-1.5 -translate-y-1/2 text-[9px] font-bold leading-none tabular-nums text-accent">
                    {trayCount}
                  </span>
                )}
              </span>
            </button>
          </Tooltip>
        )}

        <div
          className={`flex-1 w-full relative overflow-hidden ${isMaximizing ? '' : 'p-2'}`}
          ref={containerRef}
          onPointerOver={overlapActive ? onStagePointerOver : undefined}
          onPointerLeave={overlapActive ? () => setPointerTile(null) : undefined}
        >
          {visibleSlots.length === 0 && !showUndockZone ? (
            trayCount > 0 ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] ring-1 ring-white/10">
                  {poppedOutSlots.length > 0 ? (
                    <ExternalLink size={20} className="text-accent" />
                  ) : (
                    <Tabs size={22} className="text-accent" aria-hidden />
                  )}
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-textPrimary">
                    {poppedOutSlots.length === 0
                      ? t('multi-nook-view-all-docked-title')
                      : minimizedSlots.length > 0
                        ? t('multi-nook-view-mixed-title')
                        : t('multi-nook-view-all-popped-title')}
                  </h2>
                  <p className="text-xs text-textSecondary">
                    {poppedOutSlots.length === 0
                      ? t('multi-nook-view-all-docked-body')
                      : t('multi-nook-view-popped-body', { count: poppedOutSlots.length })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    for (const s of poppedOutSlots) void popInSlot(s.id);
                    if (poppedOutSlots.length === 0) for (const s of minimizedSlots) undockSlot(s.id);
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold chrome-glaze chrome-glaze--control text-textPrimary hover:text-accent"
                >
                  <ArrowDownLeft size={14} />
                  {poppedOutSlots.length === 0 ? t('multi-nook-view-put-all-back') : t('multi-nook-view-pop-all-in')}
                </button>
              </div>
            ) : (
              <MultiNookTutorial />
            )
          ) : (
            <div className="w-full h-full relative">
              {showUndockZone && (
                <UndockDropZone dropId={UNDOCK_DROP_ID} />
              )}

              <div ref={stageRef} className="relative w-full h-full">
                <SortableContext
                  items={visibleSlots.map((s) => s.id)}
                  strategy={mainLayout ? rectSwappingStrategy : rectSortingStrategy}
                >
                  {stableDomSlots.map((slot) => {
                    const isThisMaximized = isMaximizing && slot.id === maximizedSlotId;
                    const place = placeById.get(slot.id);
                    const isPipOverlay = !isMaximizing && !!place?.pip;
                    const pipIdx = isPipOverlay ? pipZOrder.indexOf(slot.id) : -1;
                    const pipZIndex = isPipOverlay ? (pipIdx === -1 ? 15 : 16 + pipIdx) : undefined;

                    let cellStyle: React.CSSProperties = place
                      ? {
                          position: 'absolute',
                          left: place.x,
                          top: place.y,
                          width: place.w,
                          height: place.h,
                          margin: 0,
                          ...(pipZIndex !== undefined ? { zIndex: pipZIndex } : {}),
                        }
                      : { display: 'none' };
                    if (isPipOverlay && pipOverlaysHidden) {
                      cellStyle = { display: 'none' };
                    }
                    if (isMaximizing) {
                      cellStyle = isThisMaximized
                        ? { position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 30, margin: 0 }
                        : { display: 'none' };
                    }

                    return (
                      <MultiNookCell
                        key={slot.id}
                        slot={slot}
                        customStyle={cellStyle}
                        isMaximized={isThisMaximized}
                        sizeTier={isThisMaximized ? 'full' : (place?.tier ?? 'full')}
                        showCategory={showMultiNookCategory({
                          layoutMode: layout.mode,
                          visibleCount: visibleSlots.length,
                          isMain: Boolean(place?.main),
                          isMaximized: isThisMaximized,
                          isPipOverlay,
                          gameName: slot.gameName,
                        })}
                        hideUptime={!isThisMaximized && (place ? place.w < 395 : false)}
                        canMakeMain={(mainLayout || layout.mode === 'pip') && !isMaximizing && !!place && !place.main}
                        tuckOverlap={overlapActive ? (tileOverlaps[slot.id] ?? 0) : undefined}
                        snapLayout={isResizingLayout}
                        isPipOverlay={isPipOverlay}
                        onPipMoveStart={handlePipMoveStart}
                        onPipResizeStart={handlePipResizeStart}
                        onPipResetSize={handlePipResetSize}
                        onPipBringToFront={bringPipToFront}
                      />
                    );
                  })}
                </SortableContext>

                {!isMaximizing && layout.mode !== 'pip' && dragSource === null && (
                  <MultiNookSplitGutters
                    stageRef={stageRef}
                    stageW={dimensions.width}
                    stageH={dimensions.height}
                    count={visibleSlots.length}
                    mode={layout.mode}
                    share={stripShare}
                    colWeights={colWeights}
                    rowWeights={rowWeights}
                    sliceVideoShare={sliceVideoShare}
                  />
                )}

                <AnimatePresence>
                  {!isMaximizing && sliceChats.length > 0 && (
                    <MultiNookSliceChats
                      key="slice-chats"
                      slices={sliceChats}
                      snap={tuckFlip || isResizingLayout}
                      headerTucked={tucked}
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}

          {minimizedSlots.map((slot) => (
            <div key={slot.id} className="hidden">
              <MultiNookCell slot={slot} />
            </div>
          ))}
        </div>
      </DndContext>

      {/* Tile right-click menu. Mounted beside the grid rather than inside a
          cell so it is not clipped by a tile's `overflow-hidden`, and so it
          survives the cell unmounting under it (closing a stream from its own
          menu is the ordinary case). */}
      <MultiNookTileMenu />
    </div>
  );
};

/** Undock droppable overlay that appears over the grid when dragging a docked stream */
const UndockDropZone: React.FC<{ dropId: string }> = ({ dropId }) => {
  const t = useT();
  const { setNodeRef, isOver } = useDroppable({ id: dropId });

  return (
    <div
      ref={setNodeRef}
      className={`
        absolute inset-0 z-[26] flex items-center justify-center rounded-xl pointer-events-auto
        transition-[background-color,border-color,transform] duration-300 ease-out backdrop-blur-sm
        ${isOver
          ? 'bg-transparent border-2 border-accent/60 shadow-[0_0_20px_rgba(var(--color-accent-rgb),0.1)_inset]'
          : 'bg-transparent border-2 border-dashed border-white/10'
        }
      `}
    >
      <div className="chrome-glaze flex h-9 items-center gap-2 rounded-full px-4">
        <ArrowUpFromLine
          size={16}
          className={`transition-colors duration-200 ${isOver ? 'text-accent' : 'text-textSecondary'}`}
        />
        <span className="text-[13px] font-semibold text-textPrimary">
          {isOver ? t('multi-nook-view-release-to-add') : t('multi-nook-view-drop-to-add')}
        </span>
      </div>
    </div>
  );
};

