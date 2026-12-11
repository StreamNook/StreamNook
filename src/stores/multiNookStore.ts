import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { patchSettings } from '../utils/settingsBroadcast';
import { registerMultiNookActiveHook, registerMultiNookExitHook, useAppStore, type StreamStartResult } from './AppStore';
import { queuedFromStream, registerMultiNookPlayNowHook, useStreamQueueStore } from './streamQueueStore';
import { DEFAULT_MULTI_NOOK_LAYOUT, type AudioBoostSettings, MultiNookLayout, type MultiNookPipRect, MultiNookSlot, MultiNookPresetChannel, MultiNookRaid, MultiNookTileMeta, type NookPopoutSeed, TwitchStream } from '../types';
import type { ProviderId } from '../types/providers';
import { makeKey, parseKey } from '../utils/providerKey';
import { canGridProvider, gridRefusal } from '../types/providers';
import { buildProviderUrl } from '../utils/streamProvider';
import { Logger } from '../utils/logger';
import { clearTileOnEnd } from '../utils/pausePark';
import { sameTags } from '../utils/streamTags';
import { isMainWindow } from '../utils/platform';
import { noteBootAction } from '../utils/noticeReport';
import type { PlaybackAdapt } from '../utils/linkAdapt';

/** Slot ids whose proxy start is currently in flight. The loader effect re-fires
 *  on every slots change, so this guards against re-invoking start_multi_nook for
 *  a tile that's already starting (which would otherwise re-attempt a slow/offline
 *  stream on each sibling that resolves). */
const inFlightStarts = new Map<string, string>();
const inFlightPopouts = new Set<string>();
const inFlightQueueAdvance = new Set<string>();
const categoryAdvanceTimers = new Map<string, ReturnType<typeof setTimeout>>();
const categoryAdvanceOriginGame = new Map<string, string>();

function clearCategoryAdvanceTimer(slotId: string): void {
  const timer = categoryAdvanceTimers.get(slotId);
  if (timer) {
    clearTimeout(timer);
    categoryAdvanceTimers.delete(slotId);
  }
  categoryAdvanceOriginGame.delete(slotId);
}

function clearAllCategoryAdvanceTimers(): void {
  for (const timer of categoryAdvanceTimers.values()) {
    clearTimeout(timer);
  }
  categoryAdvanceTimers.clear();
  categoryAdvanceOriginGame.clear();
}

export const isGridVisible = (s: MultiNookSlot): boolean => !s.isMinimized && !s.poppedOut;

function buildPopoutSeed(slot: MultiNookSlot, allMuted: boolean, overrideMuted?: boolean): NookPopoutSeed {
  return {
    slotId: slot.id,
    provider: slot.provider ?? 'twitch',
    channelLogin: slot.channelLogin,
    channelId: slot.channelId,
    channelName: slot.channelName,
    profileImageUrl: slot.profileImageUrl,
    title: slot.title,
    gameName: slot.gameName,
    broadcasterType: slot.broadcasterType,
    streamUrl: slot.streamUrl,
    volume: slot.volume,
    muted: overrideMuted ?? slot.muted,
    allMuted,
    quality: slot.quality,
    startedAt: slot.startedAt,
    offline: slot.offline,
    loadError: slot.loadError,
    raid: slot.raid,
  };
}

/** Disambiguates slot ids minted within the same millisecond. */
let slotIdSeq = 0;

/** A slot's identity. Provider-qualified, because the same name on two
 *  platforms is two different channels, and because case folding a bare login
 *  would destroy a case-sensitive id (utils/providerKey.ts documents which
 *  providers those are). Absent provider means Twitch, so every grid saved
 *  before providers existed keys exactly as it always did. */
/** The layout setting, with the default for a settings object that predates it. */
export function currentNookLayout(): MultiNookLayout {
  return useAppStore.getState().settings.multi_nook_layout ?? DEFAULT_MULTI_NOOK_LAYOUT;
}

const EPHEMERAL_LAYOUT_RESET = {
  draftShare: null as number | null,
  draftColWeights: null as number[] | null,
  draftRowWeights: null as number[] | null,
  draftSliceVideoShare: null as number | null,
  draftPipRects: null as Record<string, MultiNookPipRect> | null,
  isResizingLayout: false,
  pipOverlaysHidden: false,
  pipZOrder: [] as string[],
};

function cleanLayout(layout: MultiNookLayout): MultiNookLayout {
  const out: MultiNookLayout = {
    mode: layout.mode,
    strip_share: layout.strip_share,
    small_quality_cap: layout.small_quality_cap,
  };
  if (layout.col_weights !== undefined) out.col_weights = layout.col_weights;
  if (layout.row_weights !== undefined) out.row_weights = layout.row_weights;
  if (layout.slice_video_share !== undefined) out.slice_video_share = layout.slice_video_share;
  if (layout.pip_rects !== undefined && Object.keys(layout.pip_rects).length > 0) {
    out.pip_rects = layout.pip_rects;
  }
  return out;
}

/**
 * The small-tile cap a tile's stream should run under, or null for its own
 * quality. Rust picks the actual rendition (commands/multi_nook.rs
 * tile_quality, with the cap from settings); this mirrors only WHEN the cap
 * applies, so the page knows a tile must restart because its role changed.
 * The main tile and a spotlighted tile are never small; a docked tile is.
 */
export function wantedCap(slot: MultiNookSlot, slots: MultiNookSlot[], maximizedSlotId: string | null): number | null {
  if (slot.poppedOut) return null;
  const layout = currentNookLayout();
  if (layout.mode === 'grid' || layout.mode === 'sliced' || !layout.small_quality_cap) return null;
  if (slot.id === maximizedSlotId) return null;
  const main = slots.find(isGridVisible);
  if (main && main.id === slot.id) return null;
  return layout.small_quality_cap;
}

function slotKey(slot: Pick<MultiNookSlot, 'provider' | 'channelLogin'>): string {
  return makeKey(slot.provider ?? 'twitch', slot.channelLogin);
}

/** Same, for a (channel, provider) pair that is not a slot yet. */
function channelKey(channelLogin: string, provider: ProviderId = 'twitch'): string {
  return makeKey(provider, channelLogin);
}

/** Put an incoming chat-selection id into the same key space slotKey emits, so
 *  a caller that passes a bare Twitch login still resolves. parseKey reads a
 *  bare key as Twitch, and a numeric channel id has no provider prefix either,
 *  so it normalizes to a key no slot owns and stays correctly unmatched. */
function asSlotKey(id: string): string {
  const { provider, channel } = parseKey(id);
  return makeKey(provider, channel);
}

/** True if `activeId` still matches one of the current slots. Compared on the
 *  composite slot key, so a Kick tile and a Twitch tile that share a login are
 *  never mistaken for each other. */
function isActiveChatValid(slots: MultiNookSlot[], activeId: string | null): boolean {
  if (!activeId) return false;
  const want = asSlotKey(activeId);
  return slots.some((s) => slotKey(s) === want);
}

/** Pick which chat to select: the focused (non-minimized) slot, else the first
 *  visible slot, else the first slot. Returns the slot's COMPOSITE KEY, not an
 *  id or a bare login: it is the only identifier that stays unambiguous across
 *  platforms, and it is available immediately (channelId resolves later, or not
 *  at all for a channel the metadata lookup cannot find). ChatWidget and the
 *  switcher match on the same key. null only when empty. */
function pickActiveChatChannel(slots: MultiNookSlot[]): string | null {
  if (slots.length === 0) return null;
  const visible = slots.filter(isGridVisible);
  const pool = visible.length > 0 ? visible : slots;
  const choice = pool.find((s) => s.isFocused) ?? pool[0];
  return choice ? slotKey(choice) : null;
}

/** A new tile opens at the player's Start volume (only the first one is audible). */
export function tileStartVolume(): number {
  const raw = useAppStore.getState().settings?.video_player?.volume;
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 1;
}

/** The slot the chat pane is currently showing, or null. Exported so App can
 *  route a non-Twitch active tile to the provider chat surface. */
export function activeChatSlot(
  slots: MultiNookSlot[],
  activeId: string | null,
): MultiNookSlot | null {
  if (!activeId) return null;
  const want = asSlotKey(activeId);
  return slots.find((s) => slotKey(s) === want) ?? null;
}

interface MultiNookState {
  isMultiNookActive: boolean;
  isChatHidden: boolean;
  activeChatChannelId: string | null;
  /** True while the chat is pinned to the active channel: focusing, making
   *  main, maximizing or swapping in a tile then leaves chat where it is.
   *  Only the chat switcher moves a pinned chat. Ephemeral: never persisted,
   *  and dropped whenever the pinned channel leaves the grid. */
  isChatPinned: boolean;
  /** Id of the preset the current grid was loaded from, or null. Drives the
   *  toolbar's "equipped preset" icon and the Stop action. Persisted with slots. */
  activePresetId: string | null;
  /** Id of the slot currently filling the whole grid area (solo-like), or null.
   *  Ephemeral view state: never persisted, always cleared on exit/teardown. The
   *  maximized tile is restyled in place (no remount) so its HLS player keeps
   *  running; the other tiles stay mounted but hidden behind it. */
  maximizedSlotId: string | null;
  /** True while the toolbar's mute-all is engaged. Overrides every tile's audio
   *  without touching per-slot muted state, so lifting it restores exactly the
   *  focus/mute mix that was playing before. Ephemeral: never persisted. */
  isAllMuted: boolean;
  /** The rendition each tile's "Auto" plays right now, by tile id, as Rust's
   *  link governor reports it. Ephemeral: never persisted. */
  tileAutoQuality: Record<string, string>;
  slots: MultiNookSlot[];
  flyingAnimation: { x: number; y: number; id: number } | null;
  /** Composite key (makeKey) of the card playing the suck-up animation. */
  suckUpKey: string | null;
  recallAnimation: { sourceX: number; sourceY: number; targetX: number; targetY: number; id: number } | null;
  /** Composite key (makeKey) of the card playing the recall animation. */
  materializingKey: string | null;
  
  // Actions
  toggleMultiNook: () => void;
  triggerAddAnimation: (x: number, y: number, channelLogin: string, provider?: ProviderId) => void;
  triggerRecallAnimation: (channelLogin: string, cardX: number, cardY: number, provider?: ProviderId) => void;
  // `provider` is the platform the caller took this channel from. MultiNook
  // resolves every tile as a twitch.tv URL, so anything else is refused HERE
  // rather than at each call site: a missed guard does not fail, it silently
  // plays the same-named TWITCH channel instead (name collisions across
  // platforms are routine), which looks completely convincing.
  addSlot: (channelLogin: string, provider?: ProviderId) => Promise<void>;
  removeSlot: (id: string) => Promise<void>;
  removeSlotByLogin: (channelLogin: string, provider?: ProviderId) => Promise<void>;
  updateSlot: (id: string, updates: Partial<MultiNookSlot>) => void;
  changeSlotQuality: (id: string, quality: string) => Promise<void>;
  /** This tile's own Audio Boost; undefined hands it back to the player's. */
  setSlotAudioBoost: (id: string, boost: AudioBoostSettings | undefined) => void;
  retrySlot: (id: string) => void;
  /** Follow Rust's link governor for one tile: name the rendition "Auto"
   *  plays, and reload the tile's player in place when its relay restarted. */
  applyTileAdapt: (adapt: PlaybackAdapt) => void;
  /** Cover every Twitch tile of the raiding channel with the raid card. The
   *  tile itself is never replaced: the user put that channel in the grid. */
  markSlotsRaided: (raid: MultiNookRaid) => void;
  /** Take the raid card off a tile, back to whatever the player shows. */
  dismissSlotRaid: (id: string) => void;
  reorderSlots: (newSlots: MultiNookSlot[]) => void;
  toggleFocusSlot: (id: string) => void;
  /** Put this tile in the main spot (swapping places with the tile there) and
   *  give it the sound and the chat, as Spotlight does. */
  makeMainSlot: (id: string) => void;
  /** Change the layout. A change of mode or small-tile cap is saved before it
   *  shows, because Rust reads the cap when a tile starts; the strip size shows
   *  at once and is saved a moment later. */
  setLayout: (patch: Partial<MultiNookLayout>) => Promise<void>;
  replaceLayout: (layout: MultiNookLayout) => Promise<void>;
  resetLayoutSizing: () => Promise<void>;
  reconcileTileCaps: () => Promise<void>;
  draftShare: number | null;
  setDraftShare: (share: number | null) => void;
  draftColWeights: number[] | null;
  setDraftColWeights: (weights: number[] | null) => void;
  draftRowWeights: number[] | null;
  setDraftRowWeights: (weights: number[] | null) => void;
  draftSliceVideoShare: number | null;
  setDraftSliceVideoShare: (share: number | null) => void;
  draftPipRects: Record<string, MultiNookPipRect> | null;
  setDraftPipRects: (rects: Record<string, MultiNookPipRect> | null) => void;
  isResizingLayout: boolean;
  setResizingLayout: (resizing: boolean) => void;
  pipOverlaysHidden: boolean;
  togglePipOverlaysHidden: () => void;
  pipZOrder: string[];
  bringPipToFront: (slotId: string) => void;
  /** Toggle a tile filling the whole grid area. Maximizing also focuses the tile
   *  (takes over audio + chat) so it behaves like the solo player. Passing the
   *  already-maximized id, or any id while it is maximized, restores the grid. */
  toggleMaximizeSlot: (id: string) => void;
  /** Directly set (or clear with null) the maximized tile. Used by Esc / teardown. */
  setMaximizedSlot: (id: string | null) => void;
  /** Toggle mute-all on/off. Per-slot muted flags are deliberately left alone. */
  toggleAllMuted: () => void;
  /** Directly set mute-all. Used by the tile-level break-out (user unmutes a tile by hand). */
  setAllMuted: (muted: boolean) => void;
  dockSlot: (id: string) => void;
  undockSlot: (id: string) => void;
  swapDockedSlot: (id: string) => void;
  popOutSlot: (id: string) => Promise<void>;
  popInSlot: (id: string) => Promise<void>;
  markSlotPoppedIn: (id: string) => void;
  applyPopoutAudio: (id: string, volume: number, muted: boolean) => void;
  focusPopoutSlot: (id: string) => Promise<boolean>;
  replaceSlotInPlace: (slotId: string, stream: TwitchStream) => Promise<void>;
  advanceSlotFromQueue: (slotId: string, reason: 'offline' | 'category_change', detail?: string) => Promise<void>;
  setActiveChatChannelId: (id: string | null) => void;
  toggleChatPinned: () => void;
  toggleChatHidden: () => void;
  batchLoadMissingStreams: () => Promise<void>;
  restartSlotStream: (slotId: string) => Promise<void>;
  /** Apply what Rust reports about the Twitch tiles' channels (services/
   *  multi_nook_meta: one batched poll for the grid, sent on change). All of
   *  it is ephemeral view data: this never writes to settings. */
  applySlotMetadata: (entries: MultiNookTileMeta[]) => void;
  /** A provider tile's relay saw its stream end (services/multi_nook_server,
   *  `multi-nook://tile-ended`). The tile is stopped and shows the offline card,
   *  the same as a Twitch tile whose channel went offline. Matched by slot id,
   *  never by login. */
  markSlotEnded: (slotId: string) => void;
  patchSlotMeta: (slotId: string, patch: { startedAt?: string; title?: string; gameName?: string }) => void;
  loadPresetChannels: (channels: MultiNookPresetChannel[], mode: 'replace' | 'append', presetId?: string) => Promise<void>;
  /** Tag the current grid with the preset it was loaded from (null = no equipped preset). Persisted. */
  setActivePresetId: (id: string | null) => Promise<void>;
  /** Stop and tear down every tile, leaving an empty grid (used by "Stop preset"). Stays in MultiNook. */
  clearAllSlots: () => Promise<void>;
  /** Close every other tile and leave the grid watching this one channel in the
   *  ordinary single-stream player.
   *
   *  The point is that the kept stream never stops. Its relay is already
   *  serving an upstream the tile resolved when it opened, and
   *  `promote_multi_nook_tile` points the solo relay at that same upstream, so
   *  there is no resolve, no token mint and no spinner between the grid and the
   *  player. A tile the backend cannot hand over that way (a YouTube tile
   *  serves its own relay and never registers) falls back to an ordinary start,
   *  which still works and merely costs the usual load. */
  promoteSlotToSolo: (id: string) => Promise<void>;
  
  // Synchronization
  resyncAllSlots: () => void;
  
  // Persistence
  loadStoredSlots: () => void;
  saveSlots: () => Promise<void>;
}

export const usemultiNookStore = create<MultiNookState>((set, get) => ({
  isMultiNookActive: false,
  isChatHidden: false,
  activeChatChannelId: null,
  isChatPinned: false,
  activePresetId: null,
  maximizedSlotId: null,
  isAllMuted: false,
  tileAutoQuality: {},
  slots: [],
  flyingAnimation: null,
  suckUpKey: null,
  recallAnimation: null,
  materializingKey: null,
  draftShare: null,
  setDraftShare: (share) => set({ draftShare: share }),
  draftColWeights: null,
  setDraftColWeights: (weights) => set({ draftColWeights: weights }),
  draftRowWeights: null,
  setDraftRowWeights: (weights) => set({ draftRowWeights: weights }),
  draftSliceVideoShare: null,
  setDraftSliceVideoShare: (share) => set({ draftSliceVideoShare: share }),
  draftPipRects: null,
  setDraftPipRects: (rects) => set({ draftPipRects: rects }),
  isResizingLayout: false,
  setResizingLayout: (resizing) => set({ isResizingLayout: resizing }),
  pipOverlaysHidden: false,
  togglePipOverlaysHidden: () => set((state) => ({ pipOverlaysHidden: !state.pipOverlaysHidden })),
  pipZOrder: [],
  bringPipToFront: (slotId) => {
    const prev = get().pipZOrder;
    const active = new Set(get().slots.map((s) => s.id));
    const next = [...prev.filter((x) => x !== slotId && active.has(x)), slotId].slice(-8);
    if (next.length === prev.length && next.every((v, i) => v === prev[i])) return;
    set({ pipZOrder: next });
  },

  batchLoadMissingStreams: async () => {
    const slots = get().slots;
    const missing = slots.filter((s) => !s.streamUrl && !s.loadError && !inFlightStarts.has(s.id));
    if (missing.length === 0) return;

    const expectedBySlot = new Map<string, string>();
    missing.forEach((s) => {
      const key = slotKey(s);
      expectedBySlot.set(s.id, key);
      inFlightStarts.set(s.id, key);
    });

    const { slots: all, maximizedSlotId } = get();
    await Promise.all(
      missing.map(async (slot) => {
        const expectedKey = expectedBySlot.get(slot.id) ?? slotKey(slot);
        try {
          const slotProvider = slot.provider ?? 'twitch';
          const cap = wantedCap(slot, all, maximizedSlotId);
          const url = await invoke<string>('start_multi_nook', {
            streamId: slot.id,
            url: buildProviderUrl(slotProvider, slot.channelLogin),
            quality: slot.quality || 'best',
            provider: slotProvider,
            small: cap !== null,
          });
          const cur = get().slots.find((s) => s.id === slot.id);
          if (!cur || slotKey(cur) !== expectedKey) {
            await invoke('stop_multi_nook', { streamId: slot.id }).catch(() => {});
            return;
          }
          set((state) => ({
            slots: state.slots.map((s) =>
              s.id === slot.id && slotKey(s) === expectedKey
                ? {
                    ...s,
                    streamUrl: url,
                    loadError: false,
                    offline: slotProvider !== 'twitch' ? false : s.offline === true ? undefined : s.offline,
                    startedCap: cap,
                  }
                : s,
            ),
          }));
        } catch (err) {
          Logger.error(`Failed to start multi-nook proxy for ${slot.channelLogin}:`, err);
          const cur = get().slots.find((s) => s.id === slot.id);
          if (cur && slotKey(cur) === expectedKey) {
            set((state) => ({
              slots: state.slots.map((s) =>
                s.id === slot.id && slotKey(s) === expectedKey ? { ...s, loadError: true } : s,
              ),
            }));
          }
        } finally {
          inFlightStarts.delete(slot.id);
          if (get().slots.some((s) => s.id === slot.id && slotKey(s) !== expectedKey && !s.streamUrl && !s.loadError)) {
            void get().batchLoadMissingStreams();
          }
        }
      }),
    );
    void get().reconcileTileCaps();
  },

  restartSlotStream: async (slotId: string) => {
    const cur = get().slots.find((s) => s.id === slotId);
    if (!cur?.streamUrl || inFlightStarts.has(slotId)) return;
    const expectedKey = slotKey(cur);
    await invoke('stop_multi_nook', { streamId: slotId }).catch((e: unknown) =>
      Logger.warn(`[MultiNook] Failed to stop ${slotId} before restarting it`, e),
    );
    set((state) => ({
      slots: state.slots.map((s) =>
        s.id === slotId && slotKey(s) === expectedKey ? { ...s, streamUrl: undefined, loadError: false } : s,
      ),
    }));
    void get().batchLoadMissingStreams();
  },

  replaceSlotInPlace: async (slotId: string, stream: TwitchStream) => {
    clearCategoryAdvanceTimer(slotId);
    const oldSlot = get().slots.find((s) => s.id === slotId);
    if (!oldSlot) return;

    await invoke('stop_multi_nook', { streamId: slotId }).catch(() => {});

    const latestOld = get().slots.find((s) => s.id === slotId);
    if (!latestOld) return;

    if ((latestOld.provider ?? 'twitch') === 'twitch' && latestOld.channelId) {
      void invoke('unregister_active_channel', { channelId: latestOld.channelId }).catch(() => {});
    }

    clearTileOnEnd(slotId);

    const nextProvider = stream.provider && stream.provider !== 'twitch' ? stream.provider : undefined;
    const replaced: MultiNookSlot = {
      id: latestOld.id,
      provider: nextProvider,
      channelLogin: stream.user_login,
      channelId: stream.user_id || undefined,
      channelName: stream.user_name || stream.user_login,
      profileImageUrl: stream.profile_image_url || undefined,
      gameName: stream.game_name || undefined,
      title: stream.title || undefined,
      startedAt: stream.started_at || undefined,
      volume: latestOld.volume,
      muted: latestOld.muted,
      heldMuted: latestOld.heldMuted,
      isFocused: latestOld.isFocused,
      isMinimized: latestOld.isMinimized,
      poppedOut: latestOld.poppedOut,
      offline: undefined,
      quality: undefined,
      streamUrl: undefined,
      loadError: false,
      tags: undefined,
      broadcasterType: undefined,
      startedCap: undefined,
      raid: undefined,
    };

    const oldKey = slotKey(latestOld);
    const nextKey = slotKey(replaced);
    const prevActive = get().activeChatChannelId;
    const shouldMoveChat = !!prevActive && asSlotKey(prevActive) === oldKey;

    set((state) => ({
      slots: state.slots.map((s) => (s.id === slotId ? replaced : s)),
      ...(shouldMoveChat ? { activeChatChannelId: nextKey } : {}),
    }));

    if (!nextProvider && replaced.channelId) {
      void invoke('register_active_channel', { channelId: replaced.channelId }).catch(() => {});
    }

    await get().saveSlots();
    void get().batchLoadMissingStreams();
  },

  advanceSlotFromQueue: async (slotId: string, reason: 'offline' | 'category_change', detail?: string) => {
    if (!get().isMultiNookActive) return;
    const slot = get().slots.find((s) => s.id === slotId);
    if (!slot || slot.isMinimized || inFlightQueueAdvance.has(slotId)) return;

    const queue = useStreamQueueStore.getState();
    const enabled = reason === 'offline' ? queue.advance_on_offline : queue.advance_on_category_change;
    if (!enabled || queue.items.length === 0) return;

    const originalSlotKey = slotKey(slot);
    const fromName = slot.channelName || slot.channelLogin;
    const excludeKeys = get().slots.flatMap((s) => [
      slotKey(s),
      ...(s.provider === 'youtube' && s.channelId ? [`youtube:${s.channelId}`] : []),
    ]);

    inFlightQueueAdvance.add(slotId);
    try {
      const stream = await invoke<TwitchStream | null>('stream_queue_pop_next', {
        excludeKeys,
        forceKey: null,
      });
      if (!stream) return;

      const cur = get().slots.find((s) => s.id === slotId);
      if (!get().isMultiNookActive || !cur || cur.isMinimized || slotKey(cur) !== originalSlotKey) {
        await invoke('stream_queue_add', {
          item: queuedFromStream(stream),
          prepend: true,
        }).catch(() => {});
        return;
      }

      await get().replaceSlotInPlace(slotId, stream);
      const toName = stream.user_name || stream.user_login;
      const msg =
        reason === 'category_change' && detail
          ? `${fromName} switched to ${detail}. Loaded ${toName} from queue.`
          : `${fromName} went offline. Loaded ${toName} from queue.`;
      useAppStore.getState().addToast(msg, 'info');
    } catch (err) {
      Logger.warn(`[MultiNook] Failed to advance slot ${slotId} from queue:`, err);
    } finally {
      inFlightQueueAdvance.delete(slotId);
    }
  },

  applySlotMetadata: (entries) => {
    const byLogin = new Map(entries.map((m) => [m.login.toLowerCase(), m]));
    let changed = false;
    let identityChanged = false;
    const offlineAdvanceIds: string[] = [];
    const categoryChanges: Array<{ slotId: string; expectedKey: string; oldGame: string; nextGame: string }> = [];
    const next = get().slots.map((s) => {
      if ((s.provider ?? 'twitch') !== 'twitch') return s;
      const m = byLogin.get(s.channelLogin.toLowerCase());
      if (!m) return s;
      const offline = !m.live;
      let { streamUrl, loadError } = s;
      if (m.live && s.loadError) {
        streamUrl = undefined;
        loadError = false;
      } else if (offline && s.offline === false) {
        clearTileOnEnd(s.id);
        if (s.streamUrl) {
          void invoke('stop_multi_nook', { streamId: s.id }).catch(() => {});
          streamUrl = undefined;
          loadError = true;
        }
        if (!s.isMinimized) {
          offlineAdvanceIds.push(s.id);
        }
      }
      const title = m.live ? m.title ?? undefined : undefined;
      const tags = !m.live ? undefined : m.tags == null ? s.tags : sameTags(s.tags, m.tags) ? s.tags : m.tags;
      const gameName = m.game_name ?? s.gameName;
      if (
        m.live &&
        s.offline === false &&
        !s.isMinimized &&
        s.gameName &&
        m.game_name &&
        s.gameName.trim().toLowerCase() !== m.game_name.trim().toLowerCase()
      ) {
        categoryChanges.push({
          slotId: s.id,
          expectedKey: slotKey(s),
          oldGame: s.gameName,
          nextGame: m.game_name,
        });
      }
      const broadcasterType = m.broadcaster_type ?? s.broadcasterType;
      const startedAt = m.live ? (m.started_at || s.startedAt) : undefined;
      const profileImageUrl = m.profile_image_url ?? s.profileImageUrl;
      const channelId = s.channelId || m.user_id || undefined;
      const channelName = s.channelName || m.display_name || undefined;
      if (
        s.offline === offline &&
        s.streamUrl === streamUrl &&
        s.loadError === loadError &&
        s.title === title &&
        s.tags === tags &&
        s.gameName === gameName &&
        s.broadcasterType === broadcasterType &&
        s.startedAt === startedAt &&
        s.profileImageUrl === profileImageUrl &&
        s.channelId === channelId &&
        s.channelName === channelName
      )
        return s;
      if (s.profileImageUrl !== profileImageUrl || s.channelId !== channelId || s.channelName !== channelName) {
        identityChanged = true;
      }
      changed = true;
      return { ...s, offline, streamUrl, loadError, title, tags, gameName, broadcasterType, startedAt, profileImageUrl, channelId, channelName };
    });
    if (changed) {
      set({ slots: next });
      if (identityChanged) void get().saveSlots();
    }
    for (const id of offlineAdvanceIds) {
      void get().advanceSlotFromQueue(id, 'offline');
    }
    for (const change of categoryChanges) {
      scheduleSlotCategoryAdvance(change.slotId, change.expectedKey, change.oldGame, change.nextGame);
    }
  },

  markSlotEnded: (slotId) => {
    const slot = get().slots.find((s) => s.id === slotId);
    if (!slot) return;
    if (slot.offline === true && slot.loadError === true && !slot.streamUrl && !slot.startedAt) return;
    clearCategoryAdvanceTimer(slotId);
    clearTileOnEnd(slotId);
    if (slot.streamUrl) {
      void invoke('stop_multi_nook', { streamId: slot.id }).catch(() => {});
    }
    set((state) => ({
      slots: state.slots.map((s) =>
        s.id === slotId ? { ...s, offline: true, streamUrl: undefined, loadError: true, startedAt: undefined } : s,
      ),
    }));
    if (!slot.isMinimized) {
      void get().advanceSlotFromQueue(slotId, 'offline');
    }
  },

  patchSlotMeta: (slotId, patch) => {
    const current = get().slots.find((s) => s.id === slotId);
    if (!current || current.offline || current.loadError) return;
    const startedAt = patch.startedAt ? patch.startedAt : current.startedAt;
    const title = patch.title ? patch.title : current.title;
    const gameName = patch.gameName ? patch.gameName : current.gameName;
    if (current.startedAt === startedAt && current.title === title && current.gameName === gameName) return;
    const prevGame = current.gameName;
    set((state) => ({
      slots: state.slots.map((s) => (s.id === slotId ? { ...s, startedAt, title, gameName } : s)),
    }));
    if (
      !current.isMinimized &&
      prevGame &&
      patch.gameName &&
      prevGame.trim().toLowerCase() !== patch.gameName.trim().toLowerCase()
    ) {
      scheduleSlotCategoryAdvance(slotId, slotKey(current), prevGame, patch.gameName);
    }
  },

  loadPresetChannels: async (channels, mode, presetId) => {
    // Drop duplicates inside the preset itself, preserving order. Keyed by
    // provider+channel for the same reason slotKey is.
    const seen = new Set<string>();
    const unique = channels.filter((ch) => {
      if (!ch.channelLogin) return false;
      const key = channelKey(ch.channelLogin, ch.provider ?? 'twitch');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // The gate again, because replace mode below builds slots inline and never
    // reaches addSlot. A preset saved when a platform was allowed, or hand-edited,
    // must not be a way around the refusal.
    const eligible = unique.filter((ch) => canGridProvider(ch.provider ?? 'twitch'));
    const dropped = unique.length - eligible.length;
    if (dropped > 0) {
      useAppStore.getState().addToast(
        dropped === 1
          ? 'One channel in this preset cannot run in the grid and was skipped'
          : `${dropped} channels in this preset cannot run in the grid and were skipped`,
        'info',
      );
    }

    if (mode === 'append') {
      // Reuse the single-add path so dedup-against-grid, the 25 cap, proxy start,
      // and fresh Twitch metadata enrichment all behave exactly like a manual add.
      for (const ch of eligible) {
        await get().addSlot(ch.channelLogin, ch.provider ?? 'twitch');
      }
      return;
    }

    // --- replace mode ---
    // Tear down every live proxy/HLS for the outgoing grid BEFORE swapping slots so
    // nothing is left running (no orphaned proxies = no leak from loading presets).
    const outgoing = get().slots;
    void invoke('close_all_nook_popout_windows').catch(() => {});
    try {
      await invoke('stop_all_multi_nooks');
    } catch (e) {
      Logger.error('[MultiNook] Failed to stop proxies before loading preset', e);
    }
    for (const slot of outgoing) {
      if (slot.channelId) {
        invoke('unregister_active_channel', { channelId: slot.channelId }).catch(() => {});
      }
    }

    const MAX_SLOTS = 25;
    const capped = eligible.slice(0, MAX_SLOTS);
    if (eligible.length > MAX_SLOTS) {
      useAppStore.getState().addToast(
        `Preset has ${eligible.length} channels; loaded the first ${MAX_SLOTS}`,
        'info',
      );
    }

    // Build fresh slots from the preset's cached metadata, with no per-channel Twitch
    // round-trip, so a preset opens instantly. First tile is focused/unmuted; the
    // rest start muted, matching how a normal grid fills in.
    const base = Date.now();
    const newSlots: MultiNookSlot[] = capped.map((ch, i) => ({
      id: `cell-${base}-${i}`,
      provider: ch.provider === 'twitch' ? undefined : ch.provider,
      channelLogin: ch.channelLogin,
      channelId: ch.channelId || undefined,
      channelName: ch.channelName || ch.channelLogin,
      profileImageUrl: ch.profileImageUrl || undefined,
      quality: ch.quality || undefined,
      audioBoost: ch.audioBoost,
      volume: tileStartVolume(),
      muted: i > 0,
      isFocused: i === 0,
    }));

    // streamUrl is intentionally left undefined: MultiNookView's missing-stream
    // loader picks these up and concurrently starts the proxies on the next frame.
    // Tag the grid with the preset it came from (replace mode = the grid IS this preset).
    set({
      ...EPHEMERAL_LAYOUT_RESET,
      slots: newSlots,
      activeChatChannelId: pickActiveChatChannel(newSlots),
      isChatPinned: false,
      activePresetId: presetId ?? null,
      maximizedSlotId: null,
    });

    for (const slot of newSlots) {
      if (slot.channelId) {
        invoke('register_active_channel', { channelId: slot.channelId }).catch(() => {});
      }
    }

    await get().saveSlots();
  },

  promoteSlotToSolo: async (id: string) => {
    const keep = get().slots.find((s) => s.id === id);
    if (!keep) return;

    void invoke('close_all_nook_popout_windows').catch(() => {});

    const provider = keep.provider ?? 'twitch';
    const keepKey = slotKey(keep);

    // Point the chat pane at the kept channel BEFORE anything is torn down.
    // MultiNookView holds a background chat connection per visible tile and
    // releases them all on unmount; ChatWidget holds the ACTIVE one separately.
    // Making this tile the active one first means the solo widget inherits a
    // connection whose refcount never reaches zero, so the room is never PARTed
    // and rejoined and the backlog on screen survives the switch.
    if (get().activeChatChannelId !== keepKey) {
      set({ activeChatChannelId: keepKey });
    }

    // Hand the tile's live upstream to the solo relay. Rust stops the rest of
    // the grid itself, but only once the solo relay is serving, so a failure
    // here leaves the grid exactly as it was.
    let preResolved: StreamStartResult | null = null;
    try {
      preResolved = await invoke<StreamStartResult | null>('promote_multi_nook_tile', {
        streamId: id,
      });
    } catch (e) {
      Logger.warn('[MultiNook] Could not promote tile, falling back to a normal start:', e);
    }

    // Every OTHER tile loses its watch registration. The kept channel keeps
    // its own: startStream re-registers it, and unregistering here would
    // briefly aim the heartbeat at nothing.
    for (const slot of get().slots) {
      if (slot.id !== id && slot.channelId) {
        invoke('unregister_active_channel', { channelId: slot.channelId }).catch(() => {});
      }
    }

    // The relays are already gone when promote succeeded; when it did not, the
    // grid is still running and has to be stopped the ordinary way.
    if (!preResolved) {
      try {
        await invoke('stop_all_multi_nooks');
      } catch (e) {
        Logger.error('[MultiNook] Failed to stop proxies while leaving for a single stream', e);
      }
    }

    // What the player and chat know about this channel, from what the tile
    // already had. startStream enriches it (and backfills the thumbnail), but
    // seeding it here means the identity row is never blank.
    const seed: TwitchStream = {
      id: '',
      user_id: keep.channelId || '',
      user_name: keep.channelName || keep.channelLogin,
      user_login: keep.channelLogin,
      title: keep.title || '',
      viewer_count: 0,
      game_name: keep.gameName || '',
      thumbnail_url: '',
      profile_image_url: keep.profileImageUrl || '',
      started_at: keep.offline || keep.loadError ? '' : (keep.startedAt || ''),
      ...(provider === 'twitch' ? {} : { provider }),
    };

    // Swap the view in ONE synchronous commit. `streamUrl` is set here rather
    // than waiting for startStream because startStream resolves its stream info
    // first and only then publishes; on the seamless path the picture is
    // already playing, and leaving the grid up meanwhile (or dropping to Home
    // for a frame) is the flicker this whole feature exists to avoid.
    // startStream then re-sets the identical url, and VideoPlayer is keyed on
    // it, so it does not remount.
    if (preResolved) {
      useAppStore.setState({
        streamUrl: preResolved.url,
        activeQuality: preResolved.quality,
        availableQualities: preResolved.available ?? [],
        playbackKind: (preResolved.kind as 'hls' | 'flv' | 'mp4') ?? 'hls',
        currentStream: seed,
        currentMediaType: 'live',
        isHomeActive: false,
      });
    }
    set({
      ...EPHEMERAL_LAYOUT_RESET,
      isMultiNookActive: false,
      slots: [],
      activeChatChannelId: null,
      isChatPinned: false,
      activePresetId: null,
      maximizedSlotId: null,
      isAllMuted: false,
    });
    await get().saveSlots();

    // Full session setup: EventSub, drops, rewind info, presence, chat. With
    // `preResolved` it skips only the resolve; `skipChatRefresh` because the
    // room this channel is in was joined by the grid and is still joined.
    await useAppStore
      .getState()
      .startStream(keep.channelLogin, seed, !!preResolved, preResolved ?? undefined);
  },

  setActivePresetId: async (id: string | null) => {
    if (get().activePresetId === id) return;
    set({ activePresetId: id });
    await get().saveSlots();
  },

  clearAllSlots: async () => {
    // Stop every live proxy/HLS and drop the grid, but stay in MultiNook (empty
    // grid). Used by "Stop preset": closes out everything the preset opened
    // without deleting the preset, and clears the equipped-preset tag.
    const current = get().slots;
    void invoke('close_all_nook_popout_windows').catch(() => {});
    try {
      await invoke('stop_all_multi_nooks');
    } catch (e) {
      Logger.error('[MultiNook] Failed to stop proxies on clearAllSlots', e);
    }
    for (const slot of current) {
      if (slot.channelId) {
        invoke('unregister_active_channel', { channelId: slot.channelId }).catch(() => {});
      }
    }
    set({
      ...EPHEMERAL_LAYOUT_RESET,
      slots: [],
      activeChatChannelId: null,
      isChatPinned: false,
      activePresetId: null,
      maximizedSlotId: null,
      isAllMuted: false,
    });
    await get().saveSlots();
  },

  triggerAddAnimation: (x: number, y: number, channelLogin: string, provider: ProviderId = 'twitch') => {
    const id = Date.now();
    // Start suck-up immediately, delay flying dot until card dissolve finishes (350ms)
    const key = channelKey(channelLogin, provider);
    set({ suckUpKey: key });
    // Spawn flying dot after suck-up animation completes
    setTimeout(() => {
      set({ flyingAnimation: { x, y, id } });
    }, 350);
    // Clear suckUpLogin after suck-up animation finishes so card transitions to ghost
    setTimeout(() => {
      if (get().suckUpKey === key) {
        set({ suckUpKey: null });
      }
    }, 400);
    // Clear flying animation after it completes so it doesn't replay on component remounts
    setTimeout(() => {
      if (get().flyingAnimation?.id === id) {
        set({ flyingAnimation: null });
      }
    }, 1400);
  },

  triggerRecallAnimation: (channelLogin: string, cardX: number, cardY: number, provider: ProviderId = 'twitch') => {
    const id = Date.now();
    const key = channelKey(channelLogin, provider);
    
    // Get the MultiNook badge position as the flying dot source
    const badgeBtn = document.getElementById('multinook-return-button');
    const badgeRect = badgeBtn?.getBoundingClientRect();
    const sourceX = badgeRect ? badgeRect.right - 10 : window.innerWidth / 2;
    const sourceY = badgeRect ? badgeRect.top - 5 : 0;
    
    // Set materializing FIRST — card will render content but CSS animation-delay holds it invisible
    set({ materializingKey: key });
    
    // Then remove the slot — card is no longer "queued" but materializingLogin keeps it in animation mode
    get().removeSlotByLogin(channelLogin, provider);
    
    // Spawn reverse flying dot from badge → card position
    set({ recallAnimation: { sourceX, sourceY, targetX: cardX, targetY: cardY, id } });
    
    // Clean up flying dot after it arrives
    setTimeout(() => {
      if (get().recallAnimation?.id === id) {
        set({ recallAnimation: null });
      }
    }, 550);
    
    // Clear materializing after animation-delay (550ms) + animation duration (350ms) completes
    setTimeout(() => {
      if (get().materializingKey === key) {
        set({ materializingKey: null });
      }
    }, 950);
  },

  resyncAllSlots: () => {
    // Playing tiles line up in place (components/multi-nook/tileSync, called
    // beside this); only a tile that failed to load starts over.
    const { slots } = get();
    if (!slots.some((s) => s.loadError)) return;
    set({
      slots: slots.map((s) => (s.loadError ? { ...s, streamUrl: undefined, loadError: false } : s)),
    });
  },

  markSlotsRaided: (raid: MultiNookRaid) => {
    const { slots } = get();
    if (!slots.some((s) => (s.provider ?? 'twitch') === 'twitch' && s.channelId === raid.source_id)) return;
    set({
      slots: slots.map((s) =>
        (s.provider ?? 'twitch') === 'twitch' && s.channelId === raid.source_id ? { ...s, raid } : s,
      ),
    });
  },

  dismissSlotRaid: (id: string) => {
    const { slots } = get();
    if (!slots.some((s) => s.id === id && s.raid)) return;
    set({ slots: slots.map((s) => (s.id === id ? { ...s, raid: undefined } : s)) });
  },

  applyTileAdapt: (adapt) => {
    const id = adapt.streamId;
    if (!id) return;
    const next = { ...get().tileAutoQuality };
    if (adapt.auto && adapt.quality) next[id] = adapt.quality;
    else delete next[id];
    set({ tileAutoQuality: next });
    // The relay restarted on another rendition under the same port: a fresh
    // URL rebuilds this tile's player on it, with nothing resolved again.
    const slot = get().slots.find((s) => s.id === id);
    if (adapt.url && slot?.streamUrl) {
      Logger.info(`[MultiNook-${id}] ${adapt.quality} (${adapt.reason}), reloading`);
      get().updateSlot(id, { streamUrl: adapt.url });
    }
  },

  retrySlot: (id: string) => {
    // Clear the offline flag and URL so the loader effect re-attempts this proxy.
    set((state) => ({
      slots: state.slots.map((s) => (s.id === id ? { ...s, streamUrl: undefined, loadError: false } : s)),
    }));
  },

  removeSlotByLogin: async (channelLogin: string, provider: ProviderId = 'twitch') => {
    const key = channelKey(channelLogin, provider);
    const slot = get().slots.find((s) => slotKey(s) === key);
    if (slot) {
      await get().removeSlot(slot.id);
    }
  },

  toggleMultiNook: async () => {
    const currentState = get().isMultiNookActive;
    const newState = !currentState;
    
    if (newState) {
      // Entering multi-nook mode
      // While booting, a person opening the grid drops the link that is still waiting.
      if (useAppStore.getState().isBooting && isMainWindow()) noteBootAction(invoke);
      if (get().slots.length === 0) {
        get().loadStoredSlots();
      }

      // Always have a chat selected on entry so messages start loading right
      // away (loadStoredSlots seeds it; this covers slots already in memory).
      const slotsNow = get().slots;
      if (!isActiveChatValid(slotsNow, get().activeChatChannelId)) {
        set({ activeChatChannelId: pickActiveChatChannel(slotsNow), isChatPinned: false });
      }

      // Ensure Home view is hidden
      if (useAppStore.getState().isHomeActive) {
        useAppStore.getState().toggleHome();
      }
      
      // Register restored slots for channel points after a short delay
      setTimeout(() => {
        const currentSlots = get().slots;
        if (currentSlots.length > 0) {
          for (const slot of currentSlots) {
            if (slot.channelId) {
               invoke('register_active_channel', { channelId: slot.channelId }).catch(() => {});
            }
          }
        }
      }, 500);
    } else {
      clearAllCategoryAdvanceTimers();
      void invoke('close_all_nook_popout_windows').catch(() => {});
      try {
        await invoke('stop_all_multi_nooks');
      } catch (e) {
        Logger.error('Failed to stop multi-nook proxies', e);
      }
      
      const currentSlots = get().slots;
      for (const slot of currentSlots) {
        if (slot.channelId) {
           invoke('unregister_active_channel', { channelId: slot.channelId }).catch(() => {});
        }
      }

      // Volume, mute and Audio Boost changes are written in place by Rust and
      // never refresh this window's copy of the saved grid; re-entering
      // restores from that copy, so bring it up to date before clearing.
      if (currentSlots.length > 0) await get().saveSlots();

      set({
        ...EPHEMERAL_LAYOUT_RESET,
        activeChatChannelId: null,
        isChatPinned: false,
        slots: [],
        maximizedSlotId: null,
        isAllMuted: false,
      });

      // Restore Home view if no single stream is playing
      if (!useAppStore.getState().streamUrl) {
        useAppStore.setState({ isHomeActive: true });
      }
    }

    set({ isMultiNookActive: newState });
  },

  addSlot: async (channelLogin: string, provider: ProviderId = 'twitch') => {
    // Backstop for every entry point (picker, quick-add, right-click, player
    // overlay, presets). See the interface comment: an ungated non-Twitch add
    // resolves to a different person's Twitch stream, wearing this channel's
    // name and avatar.
    const refusal = gridRefusal(provider);
    if (refusal) {
      useAppStore.getState().addToast(refusal, 'info');
      return;
    }

    if (get().slots.length >= 25) {
      useAppStore.getState().addToast('Maximum of 25 streams reached', 'warning');
      return;
    }
    
    const addKey = channelKey(channelLogin, provider);
    if (get().slots.some((s) => slotKey(s) === addKey)) {
      useAppStore.getState().addToast(`${channelLogin} is already in the view`, 'info');
      return;
    }

    let resolvedId = '';
    let resolvedName = '';
    let resolvedImage = '';
    let resolvedGameName = '';
    let resolvedTitle = '';
    let resolvedBroadcasterType = '';
    let resolvedStartedAt = '';
    // Twitch identity for a Twitch channel ONLY. Asking helix/users about a Kick
    // slug returns the TWITCH account of that name, which is how a provider tile
    // ended up wearing a stranger's avatar and display name. A provider tile gets
    // its identity from its own adapter instead (see below).
    if (provider !== 'twitch') {
      // The platform's own adapter answers for its own channels. `channel_meta`
      // is part of the StreamSource trait every provider implements.
      try {
        const meta = await invoke<{
          user_id?: string;
          user_name?: string;
          profile_image_url?: string;
          game_name?: string;
          title?: string;
          started_at?: string;
          is_live?: boolean;
        }>('provider_channel_meta', { provider, channel: channelLogin });
        resolvedId = meta?.user_id ?? '';
        resolvedName = meta?.user_name ?? '';
        resolvedImage = meta?.profile_image_url ?? '';
        resolvedGameName = meta?.game_name ?? '';
        resolvedTitle = meta?.title ?? '';
        resolvedStartedAt = meta?.is_live !== false && meta?.started_at ? meta.started_at : '';
      } catch (e) {
        // A tile with no metadata still plays; it just shows its login until the
        // next poll. Falling back to Twitch here is what must never happen.
        Logger.warn(`[multiNookStore] ${provider} channel meta failed for`, channelLogin, e);
      }
    } else {
    try {
      // One Rust lookup: identity, avatar, partner mark, and the live title and
      // category (or the channel's own when offline).
      const row = await invoke<TwitchStream>('resolve_stream_for_login', { login: channelLogin });
      resolvedId = row.user_id || '';
      resolvedName = row.user_name || '';
      resolvedImage = row.profile_image_url || '';
      resolvedBroadcasterType = row.broadcaster_type || '';
      resolvedGameName = row.game_name || '';
      resolvedTitle = row.title || '';
      resolvedStartedAt = row.started_at || '';
    } catch (e) {
      Logger.warn('[multiNookStore] Failed to resolve channel details for', channelLogin, e);
    }
    }

    // Capture latest state AFTER async operations to prevent race conditions from concurrent adds
    const { slots, saveSlots } = get();
    
    // Double check it wasn't added concurrently while we were fetching
    if (slots.some((s) => slotKey(s) === addKey)) {
      return;
    }

    const newSlot: MultiNookSlot = {
      // Date.now() alone collides when two adds race through their awaited
      // fetches, and this id is the React key AND the start/stop_multi_nook
      // handle. loadPresetChannels already disambiguates the same way.
      id: `cell-${Date.now()}-${slotIdSeq++}`,
      provider: provider === 'twitch' ? undefined : provider,
      channelLogin,
      channelId: resolvedId || undefined,
      channelName: resolvedName || channelLogin,
      profileImageUrl: resolvedImage || undefined,
      gameName: resolvedGameName || undefined,
      title: resolvedTitle || undefined,
      broadcasterType: resolvedBroadcasterType || undefined,
      startedAt: resolvedStartedAt || undefined,
      volume: tileStartVolume(),
      muted: slots.length > 0, // Auto-mute if it's not the first one
      isFocused: slots.length === 0, // First slot is focused by default
    };

    const newSlots = [...slots, newSlot];
    set({ slots: newSlots });

    // Keep a chat selected: if nothing valid is selected yet (first slot, or the
    // previous selection is gone), focus the slot we just added.
    if (!isActiveChatValid(newSlots, get().activeChatChannelId)) {
       set({ activeChatChannelId: slotKey(newSlot) });
    }
    
    if (newSlot.channelId) {
       invoke('register_active_channel', { channelId: newSlot.channelId }).catch(() => {});
    }

    if (useStreamQueueStore.getState().items.length > 0) {
      void invoke('stream_queue_remove', {
        provider,
        login: channelLogin,
        userId: resolvedId || null,
      }).catch(() => {});
    }

    await saveSlots();
  },

  removeSlot: async (id: string) => {
    clearCategoryAdvanceTimer(id);
    const { slots, saveSlots } = get();
    const slotToRemove = slots.find(s => s.id === id);

    if (slotToRemove?.poppedOut) {
      void invoke('close_nook_popout_window', { slotId: id }).catch(() => {});
    }

    if (slotToRemove?.streamUrl) {
      try {
        await invoke('stop_multi_nook', { streamId: id });
      } catch (e) {
        Logger.error(`Failed to stop proxy for slot ${id}`, e);
      }
    }
    
    if (slotToRemove?.channelId) {
       invoke('unregister_active_channel', { channelId: slotToRemove.channelId }).catch(() => {});
    }

    const newSlots = slots.filter(s => s.id !== id);
    
    // If we removed the focused slot, all visible slots should unmute since there's no longer a focused slot
    if (slotToRemove?.isFocused && newSlots.length > 0) {
      newSlots.forEach(s => {
        if (isGridVisible(s)) {
          s.muted = !!s.heldMuted;
        }
      });
    }
    
    // Removing the maximized tile drops back to the grid.
    if (get().maximizedSlotId === id) {
      set({ maximizedSlotId: null });
    }

    // Removing the last tile also un-equips the preset (the grid is now empty).
    set(newSlots.length === 0 ? { slots: newSlots, activePresetId: null } : { slots: newSlots });

    // Always keep a valid selection: if the active chat is now gone (or was
    // never set), fall back to the focused/first remaining slot so chat keeps
    // loading. Resolves to null only when no slots remain.
    if (!isActiveChatValid(newSlots, get().activeChatChannelId)) {
      set({ activeChatChannelId: pickActiveChatChannel(newSlots), isChatPinned: false });
    }
    
    await saveSlots();
  },

  updateSlot: (id: string, updates: Partial<MultiNookSlot>) => {
    const { slots, saveSlots } = get();
    // Only the targeted slot gets a new object, and only when a value really
    // changed. Every tile is memoized on its slot's identity, so spreading
    // unconditionally re-rendered the whole grid — worst case being the Plyr
    // volumechange handler, which calls this continuously during a slider drag.
    let changed = false;
    const newSlots = slots.map(s => {
      if (s.id !== id) return s;
      const keys = Object.keys(updates) as (keyof MultiNookSlot)[];
      if (keys.every(k => s[k] === updates[k])) return s;
      changed = true;
      return { ...s, ...updates };
    });
    if (!changed) return;
    set({ slots: newSlots });
    
    // Volume and mute change on every scroll notch and slider step: Rust
    // writes just this tile's audio into the saved grid, with no whole-grid
    // save and nothing broadcast to other windows. Anything else structural
    // saves the grid.
    const keys = Object.keys(updates);
    if (keys.length > 0 && keys.every((k) => k === 'volume' || k === 'muted')) {
      const slot = newSlots.find((s) => s.id === id);
      if (slot) {
        invoke('set_multi_nook_slot_audio', { slotId: id, volume: slot.volume, muted: slot.muted }).catch(
          (e: unknown) => Logger.warn('[MultiNook] Failed to save tile audio', e),
        );
      }
      return;
    }
    if ('volume' in updates || 'muted' in updates || 'isFocused' in updates || 'channelLogin' in updates || 'isMinimized' in updates || 'profileImageUrl' in updates) {
      saveSlots();
    }
  },

  setSlotAudioBoost: (id: string, boost: AudioBoostSettings | undefined) => {
    if (!get().slots.some((s) => s.id === id)) return;
    set((state) => ({ slots: state.slots.map((s) => (s.id === id ? { ...s, audioBoost: boost } : s)) }));
    // Written in place by Rust like the tile's volume: a fader drag would
    // otherwise run a whole-grid save once per step.
    invoke('set_multi_nook_slot_audio_boost', { slotId: id, boost: boost ?? null }).catch((e: unknown) =>
      Logger.warn('[MultiNook] Failed to save tile Audio Boost', e),
    );
  },

  changeSlotQuality: async (id: string, quality: string) => {
    const slot = get().slots.find(s => s.id === id);
    if (!slot || slot.quality === quality) return;

    // Stop the current proxy first so the restart picks up the new quality
    // cleanly (the proxy is keyed by streamId, so a fresh start replaces it).
    if (slot.streamUrl) {
      try {
        await invoke('stop_multi_nook', { streamId: id });
      } catch (e) {
        Logger.warn(`[MultiNook] Failed to stop proxy before quality change for ${id}`, e);
      }
    }

    // Persist the new quality and clear the URL. MultiNookView's missing-stream
    // loader re-invokes start_multi_nook at slot.quality and the cell remounts
    // on the new URL, the same path retrySlot uses.
    set(state => ({
      slots: state.slots.map(s => (s.id === id ? { ...s, quality, streamUrl: undefined, loadError: false } : s)),
    }));
    await get().saveSlots();
  },

  reorderSlots: (newSlots: MultiNookSlot[]) => {
    set({ slots: newSlots });
    get().saveSlots();
  },

  makeMainSlot: (id: string) => {
    const { slots, saveSlots } = get();
    const slot = slots.find((s) => s.id === id);
    const main = slots.find(isGridVisible);
    if (!slot || !main || !isGridVisible(slot)) return;
    const next = [...slots];
    let transferredPipRects: Record<string, MultiNookPipRect> | null = null;
    if (main.id !== id) {
      const a = next.findIndex((s) => s.id === main.id);
      const b = next.findIndex((s) => s.id === id);
      [next[a], next[b]] = [next[b], next[a]];
      const layout = currentNookLayout();
      if (layout.mode === 'pip' && layout.pip_rects) {
        const promotedKey = slotKey(slot);
        const demotedMainKey = slotKey(main);
        const promotedRect = layout.pip_rects[promotedKey];
        if (promotedRect) {
          const updated: Record<string, MultiNookPipRect> = { ...layout.pip_rects };
          delete updated[promotedKey];
          updated[demotedMainKey] = { ...promotedRect };
          transferredPipRects = updated;
        }
      }
    }
    const focused = next.map((s) => {
      if (s.poppedOut) return s;
      const isFocused = s.id === id;
      const muted = s.id !== id || !!s.heldMuted;
      if (s.isFocused === isFocused && s.muted === muted) return s;
      return { ...s, isFocused, muted };
    });
    set({
      slots: focused,
      ...(get().isChatPinned ? {} : { activeChatChannelId: slotKey(slot) }),
      ...(transferredPipRects ? { draftPipRects: transferredPipRects } : {}),
    });
    saveSlots();
    if (transferredPipRects) {
      void get()
        .setLayout({ pip_rects: transferredPipRects })
        .finally(() => get().setDraftPipRects(null));
    }
  },

  setLayout: async (patch) => {
    const prev = currentNookLayout();
    const modeChanged = patch.mode !== undefined && patch.mode !== prev.mode;
    const merged: MultiNookLayout = { ...prev, ...patch };
    if (modeChanged && (prev.mode === 'grid' || prev.mode === 'sliced' || patch.mode === 'grid' || patch.mode === 'sliced')) {
      if (!('col_weights' in patch)) delete merged.col_weights;
      if (!('row_weights' in patch)) delete merged.row_weights;
    }
    const next = cleanLayout(merged);
    try {
      await patchSettings({ multi_nook_layout: next });
    } catch (e) {
      Logger.error('[MultiNook] Failed to save the layout', e);
      return;
    }
    if (modeChanged) {
      set({ ...EPHEMERAL_LAYOUT_RESET });
    }
    useAppStore.setState((st) => ({ settings: { ...st.settings, multi_nook_layout: next } }));
  },

  replaceLayout: async (layout) => {
    const next = cleanLayout({ ...DEFAULT_MULTI_NOOK_LAYOUT, ...layout });
    try {
      await patchSettings({ multi_nook_layout: next });
    } catch (e) {
      Logger.error('[MultiNook] Failed to replace the layout', e);
      return;
    }
    set({ ...EPHEMERAL_LAYOUT_RESET });
    useAppStore.setState((st) => ({ settings: { ...st.settings, multi_nook_layout: next } }));
  },

  resetLayoutSizing: async () => {
    const mode = currentNookLayout().mode;
    if (mode === 'main_row' || mode === 'main_column') {
      set({ draftShare: null });
      await get().setLayout({ strip_share: DEFAULT_MULTI_NOOK_LAYOUT.strip_share });
      return;
    }
    if (mode === 'grid') {
      set({ draftColWeights: null, draftRowWeights: null });
      await get().setLayout({ col_weights: undefined, row_weights: undefined });
      return;
    }
    if (mode === 'sliced') {
      set({ draftColWeights: null, draftRowWeights: null, draftSliceVideoShare: null });
      await get().setLayout({ col_weights: undefined, row_weights: undefined, slice_video_share: undefined });
      return;
    }
    if (mode === 'pip') {
      set({ draftPipRects: null });
      await get().setLayout({ pip_rects: undefined });
    }
  },

  reconcileTileCaps: async () => {
    const { slots, maximizedSlotId } = get();
    const stale = slots.filter(
      (s) => s.streamUrl && !inFlightStarts.has(s.id) && (s.startedCap ?? null) !== wantedCap(s, slots, maximizedSlotId),
    );
    if (stale.length === 0) return;
    const expectedBySlot = new Map<string, string>();
    stale.forEach((s) => {
      const key = slotKey(s);
      expectedBySlot.set(s.id, key);
      inFlightStarts.set(s.id, key);
    });

    const restart: Array<{ id: string; expectedKey: string }> = [];
    await Promise.all(
      stale.map(async (s) => {
        const expectedKey = expectedBySlot.get(s.id) ?? slotKey(s);
        const cap = wantedCap(s, slots, maximizedSlotId);
        try {
          const provider = s.provider ?? 'twitch';
          const outcome = await invoke<'swapped' | 'restart'>('retier_multi_nook_tile', {
            streamId: s.id,
            url: buildProviderUrl(provider, s.channelLogin),
            quality: s.quality || 'best',
            provider,
            small: cap !== null,
          });
          if (outcome === 'swapped') {
            const cur = get().slots.find((x) => x.id === s.id);
            if (cur && slotKey(cur) === expectedKey) {
              set((state) => ({
                slots: state.slots.map((x) =>
                  x.id === s.id && slotKey(x) === expectedKey ? { ...x, startedCap: cap } : x,
                ),
              }));
            }
            return;
          }
        } catch (e) {
          Logger.warn(`[MultiNook] Could not change ${s.id}'s quality in place; restarting it`, e);
        }
        restart.push({ id: s.id, expectedKey });
      }),
    );

    await Promise.all(
      restart.map(({ id, expectedKey }) => {
        const cur = get().slots.find((x) => x.id === id);
        if (!cur || slotKey(cur) !== expectedKey) return Promise.resolve();
        return invoke('stop_multi_nook', { streamId: id }).catch((e: unknown) =>
          Logger.warn(`[MultiNook] Failed to stop ${id} before restarting at its new size`, e),
        );
      }),
    );
    stale.forEach((s) => inFlightStarts.delete(s.id));
    if (restart.length > 0) {
      const restartById = new Map(restart.map((r) => [r.id, r.expectedKey]));
      set((state) => ({
        slots: state.slots.map((s) => {
          const expectedKey = restartById.get(s.id);
          if (!expectedKey || slotKey(s) !== expectedKey) return s;
          return { ...s, streamUrl: undefined, loadError: false };
        }),
      }));
    }
    void get().batchLoadMissingStreams();
    void get().reconcileTileCaps();
  },

  toggleFocusSlot: (id: string) => {
    const { slots, saveSlots } = get();
    const slot = slots.find(s => s.id === id);
    if (!slot || slot.poppedOut) return;
    
    const isCurrentlyFocused = slot.isFocused;
    
    const newSlots = slots.map(s => {
      if (s.poppedOut) return s;
      const isFocused = isCurrentlyFocused ? false : s.id === id;
      const muted = isCurrentlyFocused ? (s.isMinimized ? true : !!s.heldMuted) : s.id !== id || !!s.heldMuted;
      if (s.isFocused === isFocused && s.muted === muted) return s;
      return { ...s, isFocused, muted };
    });
    
    set({ slots: newSlots });
    saveSlots();
    
    if (!isCurrentlyFocused && !get().isChatPinned) {
       set({ activeChatChannelId: slotKey(slot) });
    }
  },

  toggleMaximizeSlot: (id: string) => {
    const { slots, maximizedSlotId, saveSlots } = get();
    const slot = slots.find(s => s.id === id);
    if (!slot || !isGridVisible(slot)) return;

    if (maximizedSlotId) {
      set({ maximizedSlotId: null });
      return;
    }

    const newSlots = slots.map(s => {
      if (s.poppedOut) return s;
      const isFocused = s.id === id;
      const muted = s.id !== id || !!s.heldMuted;
      if (s.isFocused === isFocused && s.muted === muted) return s;
      return { ...s, isFocused, muted };
    });
    set({ maximizedSlotId: id, slots: newSlots });
    saveSlots();

    if (!get().isChatPinned) set({ activeChatChannelId: slotKey(slot) });
  },

  setMaximizedSlot: (id: string | null) => {
    set({ maximizedSlotId: id });
  },

  toggleAllMuted: () => {
    set((state) => ({ isAllMuted: !state.isAllMuted }));
  },

  setAllMuted: (muted: boolean) => {
    set({ isAllMuted: muted });
  },

  dockSlot: (id: string) => {
    const { slots, saveSlots } = get();
    const slot = slots.find(s => s.id === id);
    if (!slot || !isGridVisible(slot)) return;

    const wasFocused = slot.isFocused;
    
    const newSlots = slots.map(s => {
      if (s.poppedOut) return s;
      if (s.id === id) {
        return { ...s, isMinimized: true, muted: true, isFocused: false };
      }
      if (wasFocused && isGridVisible(s)) {
        return { ...s, muted: !!s.heldMuted };
      }
      return s;
    });

    set(get().maximizedSlotId === id ? { slots: newSlots, maximizedSlotId: null } : { slots: newSlots });
    saveSlots();
  },

  undockSlot: (id: string) => {
    const { slots, saveSlots } = get();
    const slot = slots.find(s => s.id === id);
    if (!slot || !slot.isMinimized) return;
    
    const hasFocusedStream = slots.some(s => isGridVisible(s) && s.isFocused);
    
    const newSlots = slots.map(s => {
      if (s.id === id) {
        return { 
          ...s, 
          isMinimized: false,
          muted: hasFocusedStream ? true : !!s.heldMuted
        };
      }
      return s;
    });
    
    set({ slots: newSlots });
    saveSlots();
  },

  swapDockedSlot: (id: string) => {
    const { slots, saveSlots } = get();
    const slotToRestore = slots.find(s => s.id === id);
    if (!slotToRestore || !slotToRestore.isMinimized || slotToRestore.poppedOut) return;

    const visibleSlots = slots.filter(isGridVisible);
    if (visibleSlots.length === 0) {
      get().undockSlot(id);
      return;
    }
    
    const slotToDock = visibleSlots.find(s => s.isFocused) || visibleSlots[0];
    
    const newSlots = slots.map(s => {
      if (s.poppedOut) return s;
      if (s.id === id) {
        return { ...s, isMinimized: false, isFocused: true, muted: !!s.heldMuted };
      }
      if (s.id === slotToDock.id) {
        return { ...s, isMinimized: true, isFocused: false, muted: true };
      }
      return { ...s, isFocused: false, muted: true };
    });

    set(get().maximizedSlotId ? { slots: newSlots, maximizedSlotId: null } : { slots: newSlots });
    saveSlots();

    if (!get().isChatPinned) set({ activeChatChannelId: slotKey(slotToRestore) });
  },

  popOutSlot: async (id: string) => {
    const slot = get().slots.find((s) => s.id === id);
    if (!slot || slot.poppedOut || inFlightPopouts.has(id)) return;
    if (get().slots.filter((s) => s.poppedOut).length >= 8) {
      useAppStore.getState().addToast('Up to 8 streams can be popped out at once', 'info');
      return;
    }
    inFlightPopouts.add(id);
    try {
      const startMuted = !!slot.heldMuted;
      const wasFocused = slot.isFocused;
      const nextSlots = get().slots.map((s) => {
        if (s.id === id) {
          return { ...s, poppedOut: true, isMinimized: false, isFocused: false, muted: startMuted };
        }
        if (wasFocused && isGridVisible(s)) {
          return { ...s, muted: !!s.heldMuted };
        }
        return s;
      });
      set({
        slots: nextSlots,
        ...(get().maximizedSlotId === id ? { maximizedSlotId: null } : {}),
      });
      const updatedSlot = nextSlots.find((s) => s.id === id) ?? {
        ...slot,
        poppedOut: true,
        isMinimized: false,
        isFocused: false,
        muted: startMuted,
      };
      const seed = buildPopoutSeed(updatedSlot, get().isAllMuted, startMuted);
      const outcome = await invoke<'opened' | 'focused' | 'limit_reached'>('open_nook_popout_window', { seed });
      if (outcome === 'limit_reached') {
        get().markSlotPoppedIn(id);
        useAppStore.getState().addToast('Up to 8 streams can be popped out at once', 'info');
      }
    } catch (err) {
      Logger.error(`[MultiNook] Failed to pop out slot ${id}:`, err);
      get().markSlotPoppedIn(id);
      useAppStore.getState().addToast('Could not open stream window', 'error');
    } finally {
      inFlightPopouts.delete(id);
    }
  },

  popInSlot: async (id: string) => {
    const closed = await invoke<boolean>('close_nook_popout_window', { slotId: id }).catch(() => false);
    if (!closed) {
      get().markSlotPoppedIn(id);
    }
  },

  markSlotPoppedIn: (id: string) => {
    const { slots } = get();
    const slot = slots.find((s) => s.id === id);
    if (!slot || !slot.poppedOut) return;
    const hasFocusedStream = slots.some((s) => isGridVisible(s) && s.isFocused);
    set({
      slots: slots.map((s) =>
        s.id === id
          ? {
              ...s,
              poppedOut: false,
              muted: hasFocusedStream ? true : !!s.heldMuted,
            }
          : s,
      ),
    });
  },

  applyPopoutAudio: (id: string, volume: number, muted: boolean) => {
    const { slots } = get();
    const clamped = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1;
    const nextHeld = muted ? true : undefined;
    let changed = false;
    const nextSlots = slots.map((s) => {
      if (s.id !== id) return s;
      if (s.volume === clamped && s.muted === muted && s.heldMuted === nextHeld) return s;
      changed = true;
      return { ...s, volume: clamped, muted, heldMuted: nextHeld };
    });
    if (changed) set({ slots: nextSlots });
  },

  focusPopoutSlot: async (id: string): Promise<boolean> => {
    const slot = get().slots.find((s) => s.id === id);
    if (!slot || !slot.poppedOut) return false;
    const seed = buildPopoutSeed(slot, get().isAllMuted);
    try {
      const outcome = await invoke<'opened' | 'focused' | 'limit_reached'>('open_nook_popout_window', { seed });
      return outcome === 'focused' || outcome === 'opened';
    } catch (err) {
      Logger.warn(`[MultiNook] Failed to focus popout ${id}:`, err);
      return false;
    }
  },

  setActiveChatChannelId: (id: string | null) => {
    set({ activeChatChannelId: id });
  },

  toggleChatPinned: () => {
    set((state) => ({ isChatPinned: !state.isChatPinned && state.activeChatChannelId !== null }));
  },

  toggleChatHidden: async () => {
    const currentState = get().isChatHidden;
    const newState = !currentState;
    set({ isChatHidden: newState });
    
    try {
      await patchSettings({ multi_nook_chat_hidden: newState });
      useAppStore.setState((s) => ({ settings: { ...s.settings, multi_nook_chat_hidden: newState } }));
    } catch (e) {
      Logger.error('Failed to save multi_nook_chat_hidden state', e);
    }
  },

  loadStoredSlots: () => {
    const appSettings = useAppStore.getState().settings;
    if (appSettings) {
      if (appSettings.multi_nook_slots && Array.isArray(appSettings.multi_nook_slots)) {
        // Clean up old minimized state on load - anything that was explicitly minimized
        const cleanedSlots = appSettings.multi_nook_slots
          // The gate applies to what comes BACK off disk too. A grid saved while
          // a platform was allowed, or edited by hand, must not restore a tile
          // the app can no longer run: this path builds slots directly and never
          // reaches addSlot.
          .filter((s) => canGridProvider(s.provider ?? 'twitch'))
          .map(s => {
            const cleaned = { ...s };
            delete cleaned.streamUrl;
            delete cleaned.loadError;
            delete cleaned.offline;
            delete cleaned.title;
            delete cleaned.startedAt;
            delete cleaned.poppedOut;
            return cleaned as MultiNookSlot;
          });
        // Seed the chat selection so a restored grid opens with chat loading,
        // not blank. Restore the equipped-preset tag so the toolbar icon matches.
        set({
          slots: cleanedSlots,
          activeChatChannelId: pickActiveChatChannel(cleanedSlots),
          activePresetId: appSettings.multi_nook_active_preset_id ?? null,
        });
        // Restored avatars can be stale (Twitch CDN URLs expire) or missing:
        // Rust's first tile report (services/multi_nook_meta) replaces them,
        // with no request from here.
      }
      if (appSettings.multi_nook_chat_hidden !== undefined) {
        set({ isChatHidden: appSettings.multi_nook_chat_hidden });
      }
    }
  },

  saveSlots: async () => {
    // Save to settings.json via AppStore
    // Strip ephemeral fields (proxy URL, load state, and the live stream title,
    // which would be stale the moment the streamer edits it)
    const cleanSlots = get().slots.map(s => {
      const cleaned = { ...s };
      delete cleaned.streamUrl;
      delete cleaned.loadError;
      delete cleaned.offline;
      delete cleaned.title;
      delete cleaned.tags;
      delete cleaned.broadcasterType;
      delete cleaned.raid;
      delete cleaned.startedAt;
      delete cleaned.poppedOut;
      return cleaned as MultiNookSlot;
    });
    
    const activePresetId = get().activePresetId ?? undefined;

    try {
      await patchSettings({
        multi_nook_slots: cleanSlots,
        multi_nook_active_preset_id: activePresetId ?? null,
      });
      useAppStore.setState((s) => ({
        settings: { ...s.settings, multi_nook_slots: cleanSlots, multi_nook_active_preset_id: activePresetId },
      }));
    } catch (e) {
      Logger.error('Failed to save multi-nook slots to settings', e);
    }
  }
}));

function scheduleSlotCategoryAdvance(
  slotId: string,
  expectedSlotKey: string,
  oldGame: string,
  nextGame: string,
): void {
  const queue = useStreamQueueStore.getState();
  if (!queue.advance_on_category_change || queue.items.length === 0) {
    clearCategoryAdvanceTimer(slotId);
    return;
  }
  const originGame = categoryAdvanceOriginGame.get(slotId) ?? oldGame;
  if (nextGame.trim().toLowerCase() === originGame.trim().toLowerCase()) {
    clearCategoryAdvanceTimer(slotId);
    return;
  }
  const existing = categoryAdvanceTimers.get(slotId);
  if (existing) {
    clearTimeout(existing);
    categoryAdvanceTimers.delete(slotId);
  }
  categoryAdvanceOriginGame.set(slotId, originGame);
  const timer = setTimeout(() => {
    categoryAdvanceTimers.delete(slotId);
    categoryAdvanceOriginGame.delete(slotId);
    const state = usemultiNookStore.getState();
    if (!state.isMultiNookActive) return;
    const cur = state.slots.find((s) => s.id === slotId);
    if (!cur || cur.isMinimized || cur.offline || slotKey(cur) !== expectedSlotKey) return;
    if (!cur.gameName || cur.gameName.trim().toLowerCase() === originGame.trim().toLowerCase()) return;
    if (!useStreamQueueStore.getState().advance_on_category_change) return;
    void state.advanceSlotFromQueue(slotId, 'category_change', cur.gameName);
  }, 2000);
  categoryAdvanceTimers.set(slotId, timer);
}

registerMultiNookExitHook(() => {
  const s = usemultiNookStore.getState();
  return s.isMultiNookActive ? s.toggleMultiNook() : null;
});

registerMultiNookActiveHook(() => usemultiNookStore.getState().isMultiNookActive);

registerMultiNookPlayNowHook(async (item, forceKey) => {
  const state = usemultiNookStore.getState();
  if (!state.isMultiNookActive) return false;

  const wantSlotKey = asSlotKey(forceKey);
  const itemChannelKey = channelKey(item.login, (item.provider || 'twitch') as ProviderId);
  const itemYoutubeId =
    item.provider === 'youtube' ? (item.userId || (item.login.startsWith('UC') ? item.login : '')) : '';

  const existing = state.slots.find((s) => {
    const key = slotKey(s);
    if (key === wantSlotKey || key === itemChannelKey) return true;
    if (
      itemYoutubeId &&
      (s.provider ?? 'twitch') === 'youtube' &&
      s.channelId &&
      s.channelId.toLowerCase() === itemYoutubeId.toLowerCase()
    ) {
      return true;
    }
    return false;
  });

  if (existing) {
    await invoke('stream_queue_remove', {
      provider: item.provider,
      login: item.login,
      userId: item.userId ?? null,
    }).catch(() => {});
    if (useAppStore.getState().isHomeActive) {
      useAppStore.getState().toggleHome();
    }
    if (existing.poppedOut) {
      if (!(await state.focusPopoutSlot(existing.id))) {
        await state.popInSlot(existing.id);
      }
    } else {
      const latestBefore = usemultiNookStore.getState();
      if (latestBefore.maximizedSlotId && latestBefore.maximizedSlotId !== existing.id) {
        usemultiNookStore.setState({ maximizedSlotId: null });
      }
      if (existing.isMinimized) {
        usemultiNookStore.getState().undockSlot(existing.id);
      }
      const cur = usemultiNookStore.getState().slots.find((s) => s.id === existing.id);
      if (cur && !cur.isFocused) {
        usemultiNookStore.getState().toggleFocusSlot(existing.id);
      }
    }
    return true;
  }

  if (!useAppStore.getState().isHomeActive) {
    const focused = state.slots.find((s) => isGridVisible(s) && s.isFocused);
    if (focused) {
      const stream = await invoke<TwitchStream | null>('stream_queue_pop_next', {
        excludeKeys: [],
        forceKey,
      });
      if (stream) {
        await state.replaceSlotInPlace(focused.id, stream);
      }
      return true;
    }
    if (state.slots.length < 25) {
      const stream = await invoke<TwitchStream | null>('stream_queue_pop_next', {
        excludeKeys: [],
        forceKey,
      });
      if (stream) {
        await state.addSlot(stream.user_login, stream.provider ?? 'twitch');
      }
      return true;
    }
    useAppStore.getState().addToast('MultiNook grid is full', 'warning');
    return true;
  }

  return false;
});

function popoutSyncSignature(slot: MultiNookSlot, allMuted: boolean): string {
  const raid = slot.raid;
  const raidSig = raid
    ? `${raid.source_id}\u0000${raid.target_id}\u0000${raid.target_login}\u0000${raid.target_name}\u0000${raid.target_image ?? ''}\u0000${raid.target_title ?? ''}`
    : '';
  return [
    slot.provider ?? 'twitch',
    slot.channelLogin,
    slot.streamUrl ?? '',
    slot.title ?? '',
    slot.gameName ?? '',
    slot.startedAt ?? '',
    slot.offline === undefined ? '' : slot.offline ? '1' : '0',
    slot.loadError === undefined ? '' : slot.loadError ? '1' : '0',
    slot.quality ?? '',
    slot.channelId ?? '',
    slot.channelName ?? '',
    slot.broadcasterType ?? '',
    slot.profileImageUrl ?? '',
    raidSig,
    allMuted ? '1' : '0',
  ].join('\u0001');
}

const syncedPopoutSigs = new Map<string, string>();

usemultiNookStore.subscribe((state) => {
  const activeIds = new Set<string>();
  for (const slot of state.slots) {
    if (!slot.poppedOut) continue;
    activeIds.add(slot.id);
    const nextSig = popoutSyncSignature(slot, state.isAllMuted);
    const prevSig = syncedPopoutSigs.get(slot.id);
    if (prevSig === undefined) {
      syncedPopoutSigs.set(slot.id, nextSig);
    } else if (prevSig !== nextSig) {
      syncedPopoutSigs.set(slot.id, nextSig);
      void invoke('sync_nook_popout_seed', {
        seed: buildPopoutSeed(slot, state.isAllMuted),
      }).catch((e: unknown) => Logger.warn('[MultiNook] Failed to sync popout seed', e));
    }
  }
  for (const id of Array.from(syncedPopoutSigs.keys())) {
    if (!activeIds.has(id)) syncedPopoutSigs.delete(id);
  }
});

