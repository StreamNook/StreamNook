import { t as translate } from '../../i18n';
import type { ProviderId } from '../../types/providers';
import { makeKey, parseKey, sliceLookupKey } from '../../utils/providerKey';
import type { ChatSearchJumpOutcome } from '../../stores/chatSearchJumpStore';
import type { GlobalSearchChannel } from './GlobalChatSearchModal';
import type { ChatSearchHit } from './ChatSearchBar';

export interface SearchJumpClassificationInput<T> {
  visRow: T | undefined;
  rawRow: T | undefined;
  drawn?: boolean;
  isRowHidden: (row: Exclude<T, string>) => boolean;
  hasActiveFilters: boolean;
  passesSavedFilter: (row: T) => boolean;
  passesLocalFilters: (row: T) => boolean;
}

export function classifySearchJumpOutcome<T>(
  input: SearchJumpClassificationInput<T>,
): ChatSearchJumpOutcome {
  const isVisible =
    input.visRow !== undefined
      ? typeof input.visRow === 'string' || !input.isRowHidden(input.visRow as Exclude<T, string>)
      : input.drawn === true;
  if (isVisible) {
    return 'landed';
  }
  if (input.rawRow !== undefined) {
    if (
      input.hasActiveFilters &&
      (!input.passesSavedFilter(input.rawRow) || !input.passesLocalFilters(input.rawRow))
    ) {
      return 'hidden_by_filter';
    }
    return 'collapsed_or_hidden';
  }
  return 'missing';
}

export interface MultiNookSlotLike {
  id: string;
  provider?: ProviderId;
  channelLogin: string;
  channelName?: string;
  isMinimized?: boolean;
}

export interface DockChatLike {
  provider: ProviderId;
  login: string;
  displayName?: string;
}

export interface AppSearchChannelsInput {
  isMultiNookActive: boolean;
  multiNookSlots: readonly MultiNookSlotLike[];
  streamUrl: string | null;
  currentMediaType: string | null;
  currentStream: { user_login?: string; user_name?: string; provider?: ProviderId } | null;
  watchedProvider: ProviderId;
  chatFromElsewhere: { provider: ProviderId; channel: string; name?: string } | null;
  activeBlendCompanions: readonly string[];
  dockChats: readonly DockChatLike[];
  channelsInPopouts: ReadonlySet<string>;
}

function providerFromSliceKey(key: string): ProviderId {
  if (key.startsWith('kick:')) return 'kick';
  if (key.startsWith('youtube:')) return 'youtube';
  if (key.startsWith('tiktok:')) return 'tiktok';
  return 'twitch';
}

function bareLabelFromSliceKey(key: string): string {
  return key.replace(/^[a-z]+:/, '');
}

export function collectAppOpenSearchChannels(
  input: AppSearchChannelsInput,
): GlobalSearchChannel[] {
  const out: GlobalSearchChannel[] = [];
  const seen = new Set<string>();
  const push = (provider: ProviderId, rawChannel: string, label?: string) => {
    const clean = rawChannel.trim().replace(/^#/, '');
    if (!clean) return;
    const key = sliceLookupKey(provider, clean);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ key, label: label || clean, provider });
  };

  if (input.isMultiNookActive) {
    for (const slot of input.multiNookSlots) {
      if (slot.isMinimized) continue;
      push(slot.provider ?? 'twitch', slot.channelLogin, slot.channelName || slot.channelLogin);
    }
    return out;
  }

  if (!input.streamUrl) {
    return out;
  }

  const mediaHasChat =
    input.currentMediaType === 'live' ||
    input.currentMediaType === 'offline_chat' ||
    ((input.currentMediaType === 'video' || input.currentMediaType === 'clip') &&
      Boolean(input.currentStream?.user_login));

  if (input.chatFromElsewhere) {
    push(
      input.chatFromElsewhere.provider,
      input.chatFromElsewhere.channel,
      input.chatFromElsewhere.name || input.chatFromElsewhere.channel,
    );
  } else if (mediaHasChat && input.currentStream?.user_login) {
    const login = input.currentStream.user_login;
    const popoutKey =
      input.watchedProvider === 'twitch'
        ? login.toLowerCase()
        : makeKey(input.watchedProvider, login);
    if (!input.channelsInPopouts.has(popoutKey)) {
      push(
        input.watchedProvider,
        login,
        input.currentStream.user_name || login,
      );
    }
  }

  for (const key of input.activeBlendCompanions) {
    const parsed = parseKey(key);
    push(
      providerFromSliceKey(key),
      parsed.channel || bareLabelFromSliceKey(key),
      bareLabelFromSliceKey(key),
    );
  }

  for (const dock of input.dockChats) {
    const popoutKey =
      dock.provider === 'twitch'
        ? dock.login.toLowerCase()
        : makeKey(dock.provider, dock.login);
    if (input.channelsInPopouts.has(popoutKey)) continue;
    push(dock.provider, dock.login, dock.displayName || dock.login);
  }

  return out;
}

export interface MultiChatChannelLike {
  channel: string;
  provider?: ProviderId;
  channelName?: string;
}

export interface MultiChatJumpDeps<T extends MultiChatChannelLike = MultiChatChannelLike> {
  isBlendedMode: boolean;
  channels: readonly T[];
  entryKey: (c: T) => string;
  setModsMode: (on: boolean) => void;
  setIsMentionsMode: (on: boolean) => void;
  selectChannel: (key: string) => void;
  requestSearchJump: (jump: {
    id: string;
    channel: string;
    targetSurface?: 'blended' | 'pane';
  }) => void;
}

export function routeMultiChatSearchHit<T extends MultiChatChannelLike>(
  hit: ChatSearchHit,
  deps: MultiChatJumpDeps<T>,
): void {
  const hitKey = hit.channel.trim().replace(/^#/, '').toLowerCase();
  deps.setModsMode(false);
  deps.setIsMentionsMode(false);

  const match = deps.channels.find(
    (c) => sliceLookupKey(c.provider ?? 'twitch', c.channel) === hitKey,
  );
  if (!match) return;

  if (deps.isBlendedMode) {
    deps.requestSearchJump({ id: hit.id, channel: hitKey, targetSurface: 'blended' });
    return;
  }

  deps.selectChannel(deps.entryKey(match));
  deps.requestSearchJump({ id: hit.id, channel: hitKey, targetSurface: 'pane' });
}

export interface AppJumpDeps {
  isHomeActive: boolean;
  toggleHome: () => void;
  isPlayerFullscreen: boolean;
  fsChatOpen: boolean;
  setFsChatOpen: (open: boolean) => void;
  autoHideActive: boolean;
  chatRevealed: boolean;
  revealChat: () => void;
  isMultiNookActive: boolean;
  userChatHidden: boolean;
  nookSlicesHaveChat: boolean;
  toggleChatHidden: () => void;
  chatPlacement: string;
  isTheaterMode: boolean;
  addToast: (message: string, type: 'info' | 'warning' | 'error' | 'success') => void;
  multiNookSlots: readonly MultiNookSlotLike[];
  setActiveChatChannelId: (id: string | null) => void;
  dockChats: readonly DockChatLike[];
  chatKey: (c: DockChatLike) => string;
  showDockedChat: (key: string | null) => void;
  requestSearchJump: (jump: {
    id: string;
    channel: string;
    targetSurface?: 'blended' | 'pane';
  }) => void;
}

export function routeAppSearchHit(hit: ChatSearchHit, deps: AppJumpDeps): boolean {
  const hitKey = hit.channel.trim().replace(/^#/, '').toLowerCase();
  if (deps.isHomeActive) deps.toggleHome();
  if (deps.chatPlacement === 'hidden' && !(deps.isMultiNookActive && deps.nookSlicesHaveChat)) {
    deps.addToast(translate('global-search-routing-chat-hidden'), 'info');
    return false;
  }
  if (deps.isPlayerFullscreen && !deps.fsChatOpen) {
    deps.setFsChatOpen(true);
  }
  if (deps.autoHideActive && !deps.chatRevealed) {
    deps.revealChat();
  }
  if (deps.isMultiNookActive && deps.userChatHidden && !deps.nookSlicesHaveChat) {
    deps.toggleChatHidden();
  }

  if (deps.isMultiNookActive) {
    const slot = deps.multiNookSlots.find(
      (s) => !s.isMinimized && sliceLookupKey(s.provider ?? 'twitch', s.channelLogin) === hitKey,
    );
    if (!slot) return false;
    deps.setActiveChatChannelId(makeKey(slot.provider ?? 'twitch', slot.channelLogin));
    deps.requestSearchJump({ id: hit.id, channel: hitKey, targetSurface: 'pane' });
    return true;
  }

  const dockMatch = deps.dockChats.find(
    (c) => sliceLookupKey(c.provider, c.login) === hitKey,
  );
  if (dockMatch) {
    deps.showDockedChat(deps.chatKey(dockMatch));
  } else {
    deps.showDockedChat(null);
  }
  deps.requestSearchJump({ id: hit.id, channel: hitKey, targetSurface: 'pane' });
  return true;
}

export function findSearchJumpClipHost(el: HTMLElement | null): HTMLElement | null {
  return el?.closest<HTMLElement>('[data-chat-clip-host]') ?? null;
}

export function isSearchJumpHostVisible(el: HTMLElement | null): boolean {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const clipHost = findSearchJumpClipHost(el);
  if (clipHost) {
    const clipRect = clipHost.getBoundingClientRect();
    if (clipRect.width <= 0 || clipRect.height <= 0) return false;
  }
  return true;
}
