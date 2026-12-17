// The chat dock's two surfaces in the main chat: the header capsule that names
// the chat on screen, and the slide-out list of every chat kept open beside
// the stream (the watched stream's chat first, then the docked chats).
//
// Everything here presents state that lives elsewhere: the list, its order,
// the chat on screen and each chat's "mark new messages" setting are Rust's
// (commands/chat_dock.rs, mirrored by chatDockStore); live lines come from
// Rust's channel state; what happened in a hidden chat comes from Rust's
// parked tick (useChannelHeldActivity). A chat that is not on screen renders
// nothing but its row.
//
// Marks follow the Chatterino model: new messages since a chat was last shown
// brighten its name and add a quiet dot, a mention adds an accent count, and
// showing the chat clears both. A chat can be set to mark mentions only.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { Bell, BellSlash, CaretDown, CircleNotch, MagnifyingGlass, Plus, SquaresFour, X } from 'phosphor-react';
import { Tooltip } from '../ui/Tooltip';
import { TabScroller } from '../ui/TabScroller';
import { ProviderLogo } from '../ProviderLogo';
import { useAppStore } from '../../stores/AppStore';
import {
  chatKey,
  dockChat,
  reorderChatDock,
  setDockedChatLight,
  setDockPanelOpen,
  showDockedChat,
  undockChat,
  useChatDockStore,
  type DockedChat,
} from '../../stores/chatDockStore';
import {
  useAnyHeldNew,
  useChannelHeldActivity,
  useChannelHeldMentions,
  useHeldMentionTotal,
  type HeldEntry,
} from '../../stores/chatConnectionStore';
import { useChannelState } from '../../stores/channelStateStore';
import { useTabLiveStore } from '../../stores/tabLiveStore';
import { useShallow } from 'zustand/react/shallow';
import { nameFloor, useCapsuleName, useDockView } from '../../hooks/useChatDock';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { formatViewerCount } from '../../utils/streamStats';
import { lastLiveLabel } from '../../utils/lastLive';
import { isTwitchLogin, parseChannelInput } from '../../utils/parseChannelInput';
import { streamProvider } from '../../utils/streamProvider';
import { itemSevenTvId, useChannelSearch, type ChannelItem } from '../multi-nook/channelSearch';
import { PROVIDERS, type ProviderId } from '../../types/providers';
import { Logger } from '../../utils/logger';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { LiveDot } from '../ui/LiveDot';
import { sevenTvIdForStream } from '../../services/sevenTvPictures';
import { isImeComposing } from '../../utils/imeComposing';
import { useT } from '../../i18n';
import { Rich } from '../../i18n/Rich';

/** A docked chat's 7TV id. Kick is left out: a docked chat's `channel_id` is
 *  not guaranteed to be the broadcaster's user id 7TV keys Kick on. */
const dockSevenTvId = (chat: DockedChat): string | null =>
  chat.provider === 'kick' ? null : sevenTvIdForStream({ provider: chat.provider, user_id: chat.channel_id });

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------

export function Avatar({
  src,
  name,
  live,
  size,
  provider,
  sevenTvId,
}: {
  src: string | null | undefined;
  name: string;
  live?: boolean;
  size: number;
  /** The platform mark, given only where the list mixes platforms. */
  provider?: ProviderId;
  /** The channel's 7TV id, where it is known; draws their 7TV picture still. */
  sevenTvId?: string | null;
}) {
  return (
    <span className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <span
        className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-white/15 font-bold text-white"
        style={{ fontSize: Math.round(size * 0.45) }}
      >
        {src ? (
          <SevenTvAvatar
            cosmeticsId={sevenTvId}
            px={size}
            src={src}
            alt=""
            draggable={false}
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          name.charAt(0).toUpperCase()
        )}
      </span>
      {/* The bare mark floats on the picture, as in the sidebar: no disc
          behind it, a soft shadow keeps it legible on a light picture. */}
      {provider && (
        <span className="absolute -left-1 -top-1 flex drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
          <ProviderLogo provider={provider} size={Math.max(10, Math.round(size * 0.42))} />
        </span>
      )}
      {live && <LiveDot className="absolute -bottom-px -right-px" />}
    </span>
  );
}

/** A mention count, or a quiet dot for new messages. */
function Mark({ mentions, fresh, className = '' }: { mentions: number; fresh: boolean; className?: string }) {
  const t = useT();
  if (mentions > 0) {
    return (
      <span
        className={`grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none tabular-nums text-background ${className}`}
        aria-label={t('chat-dock-mark-mentions', { count: mentions })}
      >
        {mentions > 99 ? '99+' : mentions}
      </span>
    );
  }
  if (fresh) return <span className={`h-1.5 w-1.5 rounded-full bg-textPrimary/70 ${className}`} aria-label={t('chat-dock-mark-new')} />;
  return null;
}

// ---------------------------------------------------------------------------
// Header capsule
// ---------------------------------------------------------------------------

/**
 * Names the chat on screen and opens the list. Shown while anything is
 * docked. Its mark sums every hidden chat, so a mention elsewhere is visible
 * with the list closed.
 */
export function ChatDockSwitcher() {
  const t = useT();
  const { held, shown, others, live } = useDockView();
  const stream = useAppStore((s) => s.currentStream);
  const open = useChatDockStore((s) => s.panelOpen);

  // Every chat not on screen: the docked ones, and the watched stream's while
  // a docked chat shows.
  const hidden = useMemo<HeldEntry[]>(() => {
    const out: HeldEntry[] = others
      .filter((c) => !shown || chatKey(c) !== chatKey(shown))
      .map((c) => ({ provider: c.provider, channel: c.login, light: c.light_on_new }));
    if (shown && live) out.push({ provider: live.provider, channel: live.login, light: true });
    return out;
  }, [others, shown, live]);
  const mentions = useHeldMentionTotal(hidden);
  const fresh = useAnyHeldNew(hidden);
  const name = useCapsuleName();

  if (!held) return null;
  const avatar = shown ? shown.avatar_url : stream?.profile_image_url;
  const avatarSevenTvId = shown ? dockSevenTvId(shown) : stream ? sevenTvIdForStream(stream) : null;
  const total = others.length + (live ? 1 : 0);

  return (
    <Tooltip content={t('chat-dock-switcher-open-count', { count: total })} side="bottom">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDockPanelOpen(!open);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('chat-dock-switcher-list-label', { name, count: total })}
        data-dock-capsule
        className="chrome-glaze chrome-glaze--flat chat-header-capsule pointer-events-auto min-w-0 max-w-full"
      >
        <span className="chat-header-pill min-w-0 !pl-0.5 !pr-1.5 text-textPrimary">
          <Avatar src={avatar} name={name} size={18} live={!shown} sevenTvId={avatarSevenTvId} />
          <span data-fit-label className="chat-dock-name max-w-[6.5rem] truncate" style={{ minWidth: nameFloor(name) }}>
            {name}
          </span>
        </span>
        <span className="flex flex-shrink-0 items-center gap-1 pr-1.5 text-[11px] font-semibold tabular-nums text-textSecondary">
          +{total - 1}
          <Mark mentions={mentions} fresh={fresh} />
          <CaretDown size={11} weight="bold" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
    </Tooltip>
  );
}

// ---------------------------------------------------------------------------
// Slide-out list
// ---------------------------------------------------------------------------

/** Keeps an empty second line its height, so a row does not jump when its
 *  live line lands. */
const NBSP = String.fromCharCode(0xa0);

interface RowProps {
  chat: DockedChat;
  active: boolean;
  focused: boolean;
  showPlatform: boolean;
  draggable: boolean;
  onShow: () => void;
  onDragStart: () => void;
  onDropOn: () => void;
}

/** A docked chat's live line, or null until its first answer. Twitch reads
 *  Rust's channel state; other platforms read the dock's own poller
 *  (chat_dock_live.rs). The list row and the tab read the same line. */
function useDockedLine(chat: DockedChat) {
  const isTwitch = chat.provider === 'twitch';
  const state = useChannelState(isTwitch ? chat.login : null);
  // Shallow: every update sends a fresh map, and an unchanged row must not
  // re-render its tab.
  const other = useTabLiveStore(useShallow((s) => (isTwitch ? undefined : s.live[chatKey(chat)])));
  return isTwitch
    ? state?.viewers_at != null
      ? { live: !!state.started_at, category: state.game_name, title: state.title, viewers: state.viewer_count }
      : null
    : other
      ? { live: other.live, category: other.category, title: other.title, viewers: other.viewer_count }
      : null;
}

function DockRow({ chat, active, focused, showPlatform, draggable, onShow, onDragStart, onDropOn }: RowProps) {
  const t = useT();
  const line = useDockedLine(chat);
  // An offline Twitch chat says when it was last live, as everywhere else.
  const lastLiveAt = useAppStore((s) =>
    chat.provider === 'twitch' && chat.channel_id ? (s.offlineLastBroadcasts[chat.channel_id] ?? null) : null,
  );
  const activity = useChannelHeldActivity(chat.provider, chat.login);
  const mentions = useChannelHeldMentions(chat.provider, chat.login);
  const fresh = chat.light_on_new && activity >= 1;
  const live = !!line?.live;
  const offline = !!line && !line.live;
  const name = chat.display_name || chat.login;
  // Until the first answer lands, the mark (or, in a list of one platform, the
  // name of it) says where the chat is.
  const sub = live
    ? line?.category || line?.title || t('chat-dock-live')
    : offline
      ? lastLiveLabel(lastLiveAt, t)
      : showPlatform
        ? NBSP
        : PROVIDERS[chat.provider]?.label ?? '';
  const [over, setOver] = useState(false);

  return (
    <div
      role="option"
      aria-selected={active}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragOver={(e) => {
        if (!draggable) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onDropOn();
      }}
      onClick={onShow}
      onAuxClick={(e) => {
        // Middle click closes, as on a tab.
        if (e.button === 1) void undockChat(chatKey(chat));
      }}
      className={`group relative mx-1.5 flex cursor-pointer items-center gap-2.5 rounded-lg border-l-2 px-2 py-1.5 transition-colors ${
        active
          ? 'border-accent hover:bg-white/[0.04]'
          : focused
            ? 'border-transparent bg-white/[0.05]'
            : 'border-transparent hover:bg-white/[0.04]'
      } ${offline ? 'opacity-60' : ''}`}
    >
      {over && <span aria-hidden className="absolute -top-px left-3 right-3 h-0.5 rounded-full bg-accent" />}
      <Avatar src={chat.avatar_url} name={name} size={26} live={live} provider={showPlatform ? chat.provider : undefined} sevenTvId={dockSevenTvId(chat)} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[13px] font-semibold ${active || fresh || mentions > 0 ? 'text-textPrimary' : 'text-textSecondary'}`}>
          {name}
        </span>
        <span className="block truncate text-[11px] text-textMuted">{sub}</span>
      </span>
      <span className="flex flex-shrink-0 items-center gap-1.5">
        {live && line?.viewers != null && (
          <span className="text-[11px] tabular-nums text-textSecondary group-hover:hidden">
            {formatViewerCount(line.viewers)}
          </span>
        )}
        <Mark mentions={mentions} fresh={fresh} className="group-hover:hidden" />
        <span className="hidden items-center gap-0.5 group-hover:flex">
          <Tooltip content={chat.light_on_new ? t('chat-dock-row-light-on-tip') : t('chat-dock-row-light-off-tip')} side="top">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void setDockedChatLight(chatKey(chat), !chat.light_on_new);
              }}
              className="grid h-6 w-6 place-items-center rounded-md text-textSecondary transition-colors hover:bg-white/10 hover:text-textPrimary"
              aria-label={chat.light_on_new ? t('chat-dock-row-mark-mentions-only') : t('chat-dock-row-mark-new')}
            >
              {chat.light_on_new ? <Bell size={13} /> : <BellSlash size={13} />}
            </button>
          </Tooltip>
          <Tooltip content={t('chat-dock-row-close-tip')} side="top">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void undockChat(chatKey(chat));
              }}
              className="grid h-6 w-6 place-items-center rounded-md text-textSecondary transition-colors hover:bg-white/10 hover:text-error"
              aria-label={t('chat-dock-close-name', { name })}
            >
              <X size={13} />
            </button>
          </Tooltip>
        </span>
      </span>
    </div>
  );
}

/** The watched stream's chat, first in the list. */
function WatchingRow({
  active,
  focused,
  showPlatform,
  onShow,
}: {
  active: boolean;
  focused: boolean;
  showPlatform: boolean;
  onShow: () => void;
}) {
  const t = useT();
  const stream = useAppStore((s) => s.currentStream);
  const provider: ProviderId = stream ? streamProvider(stream) : 'twitch';
  const activity = useChannelHeldActivity(provider, stream?.user_login);
  const mentions = useChannelHeldMentions(provider, stream?.user_login);
  if (!stream) return null;
  const name = stream.user_name || stream.user_login;
  return (
    <div
      role="option"
      aria-selected={active}
      onClick={onShow}
      className={`mx-1.5 flex cursor-pointer items-center gap-2.5 rounded-lg border-l-2 px-2 py-1.5 transition-colors ${
        active
          ? 'border-accent hover:bg-white/[0.04]'
          : focused
            ? 'border-transparent bg-white/[0.05]'
            : 'border-transparent hover:bg-white/[0.04]'
      }`}
    >
      <Avatar src={stream.profile_image_url} name={name} size={26} live provider={showPlatform ? provider : undefined} sevenTvId={sevenTvIdForStream(stream)} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[13px] font-semibold ${active || activity > 0 ? 'text-textPrimary' : 'text-textSecondary'}`}>
          {name}
        </span>
        <span className="block truncate text-[11px] text-textMuted">{stream.game_name || t('chat-dock-live')}</span>
      </span>
      {stream.viewer_count != null && (
        <span className="text-[11px] tabular-nums text-textSecondary">{formatViewerCount(stream.viewer_count)}</span>
      )}
      <Mark mentions={mentions} fresh={activity >= 1} />
    </div>
  );
}

const SECTION_LABEL = 'px-3.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-textMuted';
const SECTION_RULE = 'mt-2 border-t border-white/[0.06] pt-3';

/** Platforms whose chat can be docked (what chat_dock.rs accepts). */
const CHAT_PROVIDERS: ProviderId[] = ['twitch', 'kick', 'youtube', 'tiktok'];

/** A search row as a chat to dock. Only Twitch rows carry a channel id: a
 *  provider row's id is its login or a platform id Helix must never see. */
function itemToChat(it: ChannelItem): Omit<DockedChat, 'light_on_new'> {
  const provider = it.provider ?? 'twitch';
  return {
    provider,
    login: it.login,
    channel_id: provider === 'twitch' ? it.id : '',
    display_name: it.displayName || it.login,
    avatar_url: it.avatarUrl ?? null,
  };
}

/** A channel the search found, one click from being docked. */
function ResultRow({
  item,
  focused,
  showPlatform,
  onAdd,
}: {
  item: ChannelItem;
  focused: boolean;
  showPlatform: boolean;
  onAdd: () => void;
}) {
  const t = useT();
  const provider = item.provider ?? 'twitch';
  const sub = item.isLive ? item.gameName || t('chat-dock-live') : lastLiveLabel(item.lastLiveAt, t);
  return (
    <div
      role="option"
      aria-selected={false}
      onClick={onAdd}
      className={`mx-1.5 flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors ${focused ? 'bg-white/[0.05]' : 'hover:bg-white/[0.04]'}`}
    >
      <Avatar
        src={item.avatarUrl}
        name={item.displayName || item.login}
        size={26}
        live={item.isLive}
        provider={showPlatform ? provider : undefined}
        sevenTvId={itemSevenTvId(item)}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-textSecondary">{item.displayName || item.login}</span>
        <span className="block truncate text-[11px] text-textMuted">{sub}</span>
      </span>
      <Plus size={13} className="flex-shrink-0 text-textSecondary" />
    </div>
  );
}

/**
 * Turn what was typed into a chat to dock. A link names its own platform; a
 * bare word is a Twitch login, which Rust resolves to its id and picture.
 */
async function resolveTyped(raw: string): Promise<Omit<DockedChat, 'light_on_new'> | null> {
  const s = raw.trim().replace(/^@/, '');
  if (!s) return null;
  const link = parseChannelInput(s);
  const provider: ProviderId | null = link ? link.provider : isTwitchLogin(s) ? 'twitch' : null;
  const login = link ? link.channel : s;
  if (!provider) return null;
  if (provider !== 'twitch') {
    return { provider, login, channel_id: '', display_name: login, avatar_url: null };
  }
  try {
    const user = await invoke<{ id: string; login: string; display_name: string; profile_image_url?: string | null }>(
      'get_user_by_login',
      { login: login.toLowerCase() },
    );
    return {
      provider: 'twitch',
      login: user.login,
      channel_id: user.id,
      display_name: user.display_name || user.login,
      avatar_url: user.profile_image_url ?? null,
    };
  } catch (e) {
    Logger.warn('[ChatDock] could not find that channel:', e);
    return null;
  }
}

/**
 * The chat list: a dropdown under the header capsule, as tall as its rows (up
 * to 70% of the chat, then it scrolls). Rendered inside the main chat (which
 * is `relative`) and placed under the capsule, or under the header when it
 * opens from the chat menu with nothing docked yet. A click anywhere else or
 * Escape closes it; the chat below stays as it is.
 */
export function ChatDockPanel({ top }: { top: number }) {
  const open = useChatDockStore((s) => s.panelOpen);
  return (
    <AnimatePresence>
      {open && <PanelBody key="dock-panel" top={top} />}
    </AnimatePresence>
  );
}

function PanelBody({ top }: { top: number }) {
  const t = useT();
  const { shown, others, live } = useDockView();
  const liveName = useAppStore((s) => s.currentStream?.user_name ?? '');
  // The app's channel finder (MultiNook's Add Stream, the preset and reminder
  // pickers): live follows first, then every channel on the chat platforms,
  // searched in Rust. Anything already open is left out.
  const excludeKeys = useMemo(() => {
    const keys = new Set(others.map(chatKey));
    if (live) keys.add(chatKey(live));
    return keys;
  }, [others, live]);
  // Offline channels too: an offline chat is the same room, so favorites and
  // follows that are not streaming are offered beside the live ones.
  const search = useChannelSearch({ excludeKeys, providers: CHAT_PROVIDERS, includeOffline: true });
  const query = search.searchInput;
  const setQuery = search.setSearchInput;
  const [focus, setFocus] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dragKey = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; maxHeight: number } | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Under the capsule, kept inside the chat; re-placed when the chat resizes.
  // The observer's first call does the initial placement.
  useLayoutEffect(() => {
    const el = panelRef.current;
    const root = el?.offsetParent as HTMLElement | null;
    if (!el || !root) return;
    const ro = new ResizeObserver(() => {
      const r = root.getBoundingClientRect();
      const cap = root.querySelector<HTMLElement>('[data-dock-capsule]')?.getBoundingClientRect();
      const placeTop = cap ? cap.bottom - r.top + 6 : top + 6;
      const left = Math.max(8, Math.min(cap ? cap.left - r.left : 8, r.width - el.offsetWidth - 8));
      setPlace({ left, top: placeTop, maxHeight: Math.max(160, Math.min(r.height * 0.7, r.height - placeTop - 8)) });
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, [top]);

  // A click outside the list (the capsule toggles on its own) closes it.
  const markInside = useOutsidePress(true, [panelRef, '[data-dock-capsule]'], () => setDockPanelOpen(false));

  const close = () => setDockPanelOpen(false);
  const show = (key: string | null) => {
    void showDockedChat(key);
    close();
  };

  const q = query.trim().toLowerCase().replace(/^@/, '');
  const docked = useMemo(
    () => (q ? others.filter((c) => c.login.toLowerCase().includes(q) || c.display_name.toLowerCase().includes(q)) : others),
    [others, q],
  );
  const following = search.followingItems.slice(0, 5);
  const offline = search.offlineItems;
  const channels = q ? search.searchItems : [];
  const results = [...following, ...offline, ...channels];
  // Platform marks only where platforms mix, and then on every row.
  const openMixed = new Set([...(live ? [live.provider] : []), ...others.map((c) => c.provider)]).size > 1;
  const resultsMixed = new Set(results.map((it) => it.provider ?? 'twitch')).size > 1;

  // One keyboard order: the watched stream (always at rest, and when the
  // search names it, since the results leave out what is already open), the
  // docked matches, then channels to add.
  const showWatching = !!live && (!q || live.login.toLowerCase().includes(q) || liveName.toLowerCase().includes(q));
  type Entry = { kind: 'watching' } | { kind: 'docked'; chat: DockedChat } | { kind: 'result'; item: ChannelItem };
  const entries: Entry[] = [
    ...(showWatching ? [{ kind: 'watching' } as const] : []),
    ...docked.map((chat) => ({ kind: 'docked', chat }) as const),
    ...results.map((item) => ({ kind: 'result', item }) as const),
  ];
  const focused = Math.min(focus, Math.max(entries.length - 1, 0));
  const resultBase = (showWatching ? 1 : 0) + docked.length;

  const addResult = async (item: ChannelItem) => {
    await dockChat(itemToChat(item), false);
    search.reset();
  };

  const addTyped = async () => {
    setBusy(true);
    setError(null);
    const chat = await resolveTyped(query);
    setBusy(false);
    if (!chat) {
      setError(t('chat-dock-panel-not-found'));
      return;
    }
    if (live && chatKey(chat) === chatKey(live)) {
      setError(t('chat-dock-panel-is-watching'));
      return;
    }
    await dockChat(chat, false);
    search.reset();
  };

  const activate = (e: Entry | undefined) => {
    if (!e) {
      if (q) void addTyped();
      return;
    }
    if (e.kind === 'watching') show(null);
    else if (e.kind === 'docked') show(chatKey(e.chat));
    else void addResult(e.item);
  };

  const onDrop = (target: DockedChat) => {
    const from = dragKey.current;
    dragKey.current = null;
    const to = chatKey(target);
    if (!from || from === to) return;
    const keys = others.map(chatKey).filter((k) => k !== from);
    keys.splice(keys.indexOf(to), 0, from);
    void reorderChatDock(keys);
  };

  const shownKey = shown ? chatKey(shown) : null;
  // A pasted link or exact name the search did not turn up.
  const canAddTyped = !!q && !search.isSearching && results.length === 0 && docked.length === 0;

  return (
    <motion.div
      ref={panelRef}
      onPointerDownCapture={markInside}
      role="listbox"
      aria-label={t('chat-dock-open-chats')}
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      // A flyout's base stays readable at every Glassiness: this opens over a
      // moving chat, which a see-through panel let show through its rows.
      className="glass-flyout absolute z-50 flex w-[min(calc(100%-16px),320px)] origin-top-left flex-col !px-0 !pb-1.5 !pt-1.5"
      style={{
        left: place?.left ?? 8,
        top: place?.top ?? top + 6,
        maxHeight: place?.maxHeight,
        visibility: place ? 'visible' : 'hidden',
      }}
      onKeyDown={(e) => {
        if (isImeComposing(e)) return;
        if (e.key === 'Escape') {
          e.stopPropagation();
          if (query) setQuery('');
          else close();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setFocus((f) => Math.min(f + 1, entries.length - 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setFocus((f) => Math.max(f - 1, 0));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          activate(entries[focused]);
        }
      }}
    >
      <label className="glass-input mx-1.5 mb-1 flex flex-shrink-0 items-center gap-2 px-2.5 py-1.5 focus-within:border-white/20">
        <MagnifyingGlass size={13} className="flex-shrink-0 text-textSecondary" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setFocus(0);
            setError(null);
          }}
          placeholder={t('chat-dock-panel-find-placeholder')}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-textPrimary outline-none placeholder:text-textSecondary/60"
          aria-label={t('chat-dock-panel-find-label')}
        />
      </label>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        {showWatching && (
          <>
            <div className={SECTION_LABEL}>{t('chat-dock-panel-watching')}</div>
            <WatchingRow active={!shown} focused={focused === 0} showPlatform={openMixed} onShow={() => show(null)} />
          </>
        )}

        {docked.length > 0 && (
          <>
            <div className={`${SECTION_LABEL} ${showWatching ? 'mt-2 border-t border-white/[0.06] pt-3' : ''}`}>
              {t('chat-dock-panel-docked')}
            </div>
            {docked.map((chat, i) => {
              const key = chatKey(chat);
              return (
                <DockRow
                  key={key}
                  chat={chat}
                  active={key === shownKey}
                  focused={focused === i + (showWatching ? 1 : 0)}
                  showPlatform={openMixed}
                  draggable={!q}
                  onShow={() => show(key)}
                  onDragStart={() => {
                    dragKey.current = key;
                  }}
                  onDropOn={() => onDrop(chat)}
                />
              );
            })}
          </>
        )}

        {others.length === 0 && !q && (
          <p className="px-3.5 pb-1 pt-2.5 text-[12px] leading-relaxed text-textSecondary">
            {t('chat-dock-panel-empty')}
          </p>
        )}

        {following.length > 0 && (
          <>
            <div className={`${SECTION_LABEL} ${docked.length > 0 ? SECTION_RULE : ''}`}>{t('chat-dock-panel-following-live')}</div>
            {following.map((item, i) => (
              <ResultRow
                key={`f-${item.provider ?? 'twitch'}:${item.login}`}
                item={item}
                focused={focused === resultBase + i}
                showPlatform={resultsMixed}
                onAdd={() => void addResult(item)}
              />
            ))}
          </>
        )}

        {offline.length > 0 && (
          <>
            <div className={`${SECTION_LABEL} ${docked.length + following.length > 0 ? SECTION_RULE : ''}`}>{t('chat-dock-panel-offline')}</div>
            {offline.map((item, i) => (
              <ResultRow
                key={`o-${item.provider ?? 'twitch'}:${item.login}`}
                item={item}
                focused={focused === resultBase + following.length + i}
                showPlatform={resultsMixed}
                onAdd={() => void addResult(item)}
              />
            ))}
          </>
        )}

        {q && (channels.length > 0 || search.isSearching) && (
          <>
            <div className={`${SECTION_LABEL} ${docked.length + following.length + offline.length > 0 ? SECTION_RULE : ''} flex items-center gap-1.5`}>
              {t('chat-dock-panel-all-channels')}
              {search.isSearching && <CircleNotch size={11} className="animate-spin text-textSecondary" />}
            </div>
            {channels.map((item, i) => (
              <ResultRow
                key={`s-${item.provider ?? 'twitch'}:${item.login}`}
                item={item}
                focused={focused === resultBase + following.length + offline.length + i}
                showPlatform={resultsMixed}
                onAdd={() => void addResult(item)}
              />
            ))}
            {channels.length === 0 && <p className="px-3.5 pb-1 text-[11px] text-textMuted">{t('chat-dock-panel-searching')}</p>}
          </>
        )}

        {canAddTyped && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void addTyped()}
            className="mx-1.5 mt-2 flex w-[calc(100%-12px)] items-center gap-2.5 rounded-lg border border-dashed border-white/15 px-2 py-2 text-left text-[12px] text-textSecondary transition-colors hover:border-white/25 hover:text-textPrimary disabled:opacity-60"
          >
            <Plus size={14} className="flex-shrink-0" />
            <span className="min-w-0 truncate">
              <Rich
                id="chat-dock-panel-dock-typed"
                args={{ name: query.trim() }}
                tags={{ name: (c) => <span className="font-semibold text-textPrimary">{c}</span> }}
              />
            </span>
          </button>
        )}
        {error && <p className="px-3.5 pt-2 text-[11px] text-error">{error}</p>}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Tab row
// ---------------------------------------------------------------------------

const TAB =
  'group relative inline-flex h-[26px] max-w-[9.5rem] flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-full pl-1 pr-2 text-[11.5px] font-semibold transition-colors';
// The tab on screen wears the header's own capsule (the flat glaze every
// chat header object uses); the rest stay quiet text with their face.
const tabTone = (active: boolean, lit: boolean) =>
  active
    ? 'chrome-glaze chrome-glaze--flat text-textPrimary'
    : `${lit ? 'text-textPrimary' : 'text-textSecondary'} hover:bg-white/[0.05] hover:text-textPrimary`;

/** The tab's face: the picture, then the platform's mark where the row mixes
 *  platforms (two chats of the same name on different platforms are told
 *  apart by it), then the name. Inline rather than on the picture's corner,
 *  where the row's sideways scroller would clip it. */
function TabFace({
  src,
  name,
  live,
  provider,
  sevenTvId,
}: {
  src: string | null | undefined;
  name: string;
  live?: boolean;
  provider?: ProviderId;
  sevenTvId?: string | null;
}) {
  return (
    <>
      <Avatar src={src} name={name} size={18} live={live} sevenTvId={sevenTvId} />
      {provider && <ProviderLogo provider={provider} size={11} className="flex-shrink-0" />}
      <span className="min-w-0 truncate">{name}</span>
    </>
  );
}

const platformName = (p: ProviderId) => PROVIDERS[p]?.label ?? p;

function DockTab({
  chat,
  active,
  showPlatform,
  onDragStart,
  onDropOn,
}: {
  chat: DockedChat;
  active: boolean;
  showPlatform: boolean;
  onDragStart: () => void;
  onDropOn: () => void;
}) {
  const t = useT();
  const activity = useChannelHeldActivity(chat.provider, chat.login);
  const mentions = useChannelHeldMentions(chat.provider, chat.login);
  const fresh = chat.light_on_new && activity >= 1;
  const [over, setOver] = useState(false);
  const name = chat.display_name || chat.login;
  const key = chatKey(chat);
  const live = !!useDockedLine(chat)?.live;
  return (
    <Tooltip content={t('chat-dock-tab-on-platform', { name, platform: platformName(chat.provider) })}>
      <div
        role="tab"
        aria-selected={active}
        aria-label={t('chat-dock-tab-on-platform', { name, platform: platformName(chat.provider) })}
        data-tab-key={key}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          onDragStart();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onDropOn();
        }}
        onMouseDown={(e) => {
          // Activate on left press so slight pointer drift on a `draggable` tab
          // never turns a tab click into a swallowed drag in WebView2 (SN-810).
          if (e.button === 0 && !(e.target as Element).closest('button') && !active) {
            void showDockedChat(key);
          }
        }}
        onClick={() => void showDockedChat(key)}
        onAuxClick={(e) => {
          // Middle click closes, as on any tab.
          if (e.button === 1) void undockChat(key);
        }}
        className={`${TAB} ${tabTone(active, fresh || mentions > 0)}`}
      >
        {over && <span aria-hidden className="absolute -left-0.5 top-1 bottom-1 w-0.5 rounded-full bg-accent" />}
        <TabFace src={chat.avatar_url} name={name} live={live} provider={showPlatform ? chat.provider : undefined} sevenTvId={dockSevenTvId(chat)} />
        {/* The mark, or a close button in its place while hovered, in one
            fixed-width slot: a tab that grew on hover reflowed every tab after
            it out from under the cursor. */}
        <span className="flex w-4 flex-shrink-0 items-center justify-center">
          <Mark mentions={mentions} fresh={fresh} className="group-hover:hidden" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void undockChat(key);
            }}
            className="hidden h-4 w-4 place-items-center rounded-full text-textSecondary hover:bg-white/10 hover:text-error group-hover:grid"
            aria-label={t('chat-dock-close-name', { name })}
          >
            <X size={10} weight="bold" />
          </button>
        </span>
      </div>
    </Tooltip>
  );
}

/** The watched stream's chat, first in the row. */
function WatchingTab({ active, showPlatform }: { active: boolean; showPlatform: boolean }) {
  const t = useT();
  const stream = useAppStore((s) => s.currentStream);
  const provider: ProviderId = stream ? streamProvider(stream) : 'twitch';
  const activity = useChannelHeldActivity(provider, stream?.user_login);
  const mentions = useChannelHeldMentions(provider, stream?.user_login);
  if (!stream) return null;
  const name = stream.user_name || stream.user_login;
  return (
    <Tooltip content={t('chat-dock-tab-watching', { name, platform: platformName(provider) })}>
      <div
        role="tab"
        aria-selected={active}
        data-tab-key="watching"
        aria-label={t('chat-dock-tab-watching', { name, platform: platformName(provider) })}
        onClick={() => void showDockedChat(null)}
        className={`${TAB} ${tabTone(active, activity >= 1 || mentions > 0)}`}
      >
        <TabFace src={stream.profile_image_url} name={name} live provider={showPlatform ? provider : undefined} sevenTvId={sevenTvIdForStream(stream)} />
        <Mark mentions={mentions} fresh={activity >= 1} />
      </div>
    </Tooltip>
  );
}

/**
 * The dock as a row of tabs under the chat header, for viewers who would
 * rather switch in one click than open the list. Same chats, order, marks and
 * actions as the list; the trailing "+" opens the list's search to add one.
 */
/** How far the unfolded row's surface reaches past the tabs on each side
 *  and below; the tabs themselves never move. */
const UNFOLD_PAD = 6;

export function ChatDockTabs() {
  const t = useT();
  const { held, shown, others, live } = useDockView();
  const open = useChatDockStore((s) => s.panelOpen);
  const dragKey = useRef<string | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  // More tabs than fit: hovering the row (or the button beside it) unfolds
  // the row itself. The same tabs stop scrolling and wrap downward over the
  // chat, from where they already sit, so nothing is drawn twice and nothing
  // under the pointer moves sideways.
  const [overflowing, setOverflowing] = useState(false);
  const [unfoldRaw, setUnfoldRaw] = useState<'hover' | 'pinned' | null>(null);
  // Nothing left to reveal (the tabs fit again): no reason to stay unfolded.
  const unfold = overflowing ? unfoldRaw : null;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clearTimer, []);
  const hoverOpen = () => {
    clearTimer();
    if (!overflowing || unfold) return;
    timer.current = setTimeout(() => setUnfoldRaw('hover'), 350);
  };
  const hoverClose = () => {
    clearTimer();
    if (unfold !== 'hover') return;
    timer.current = setTimeout(() => setUnfoldRaw(null), 250);
  };
  // Pinned open: Escape or a click outside the row folds it.
  const markInsideRow = useOutsidePress(unfold === 'pinned', [rowRef], () => setUnfoldRaw(null));
  useEffect(() => {
    if (unfold !== 'pinned') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUnfoldRaw(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [unfold]);
  if (!held) return null;
  const shownKey = shown ? chatKey(shown) : null;
  // Platform marks only where platforms mix, and then on every tab: the list's rule.
  const mixed = new Set([...(live ? [live.provider] : []), ...others.map((c) => c.provider)]).size > 1;
  const onDrop = (target: DockedChat) => {
    const from = dragKey.current;
    dragKey.current = null;
    const to = chatKey(target);
    if (!from || from === to) return;
    const keys = others.map(chatKey).filter((k) => k !== from);
    keys.splice(keys.indexOf(to), 0, from);
    void reorderChatDock(keys);
  };
  return (
    <div
      ref={rowRef}
      onPointerDownCapture={markInsideRow}
      className="pointer-events-auto flex min-w-0 items-center gap-1 pt-1.5"
      onPointerEnter={hoverOpen}
      onPointerLeave={hoverClose}
    >
      {/* The row's slot keeps one line's height, so the header (and the chat
          sized from it) never moves; unfolded, the tabs hang below it. */}
      <div className="relative h-[26px] min-w-0 flex-1">
        <TabScroller
          activeKey={shownKey ?? 'watching'}
          count={others.length}
          onOverflowChange={setOverflowing}
          unfolded={!!unfold}
          className={
            unfold
              ? 'sn-tabs-unfolded absolute inset-x-0 top-0 z-20'
              : 'h-full'
          }
        >
          <div
            role="tablist"
            aria-label={t('chat-dock-open-chats')}
            className={`flex items-center gap-1 ${unfold ? 'flex-wrap shadow-[0_12px_24px_-12px_rgba(0,0,0,0.7)]' : 'min-w-max'}`}
            style={
              unfold
                ? {
                    // The surface reaches past the tabs; the tabs stay put.
                    margin: `0 -${UNFOLD_PAD}px`,
                    padding: `0 ${UNFOLD_PAD}px ${UNFOLD_PAD}px`,
                    // The header's own material, so the unfolded lines are the
                    // header continuing: the same tint, ramped to opaque as
                    // Glassiness falls, and no blur over the live chat below.
                    backgroundColor:
                      'color-mix(in srgb, var(--color-background) calc(100% - 10% * var(--glass-strength, 1)), transparent)',
                    borderRadius: '0 0 12px 12px',
                  }
                : undefined
            }
            onClick={(e) => {
              // Picking a tab from the unfolded row folds it away.
              const target = e.target as Element;
              if (unfold && target.closest('[role="tab"]') && !target.closest('button')) setUnfoldRaw(null);
            }}
          >
            {live && <WatchingTab active={!shown} showPlatform={mixed} />}
            {others.map((c) => (
              <DockTab
                key={chatKey(c)}
                chat={c}
                active={shownKey === chatKey(c)}
                showPlatform={mixed}
                onDragStart={() => {
                  dragKey.current = chatKey(c);
                }}
                onDropOn={() => onDrop(c)}
              />
            ))}
          </div>
        </TabScroller>
      </div>
      {overflowing && (
        <Tooltip content={unfold === 'pinned' ? t('chat-dock-tabs-fold') : t('chat-dock-tabs-show-all')} side="bottom">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearTimer();
              setUnfoldRaw(unfold === 'pinned' ? null : 'pinned');
            }}
            aria-expanded={!!unfold}
            aria-label={t('chat-dock-tabs-show-all')}
            className={`grid h-[26px] w-[26px] flex-shrink-0 place-items-center rounded-full transition-colors hover:bg-white/[0.06] hover:text-textPrimary ${
              unfold === 'pinned' ? 'text-textPrimary' : 'text-textSecondary'
            }`}
          >
            <SquaresFour size={13} weight="bold" />
          </button>
        </Tooltip>
      )}
      <Tooltip content={t('chat-dock-tabs-add')} side="bottom">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDockPanelOpen(!open);
          }}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={t('chat-dock-tabs-add')}
          data-dock-capsule
          className="grid h-[26px] w-[26px] flex-shrink-0 place-items-center rounded-full text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
        >
          <Plus size={13} weight="bold" />
        </button>
      </Tooltip>
    </div>
  );
}
