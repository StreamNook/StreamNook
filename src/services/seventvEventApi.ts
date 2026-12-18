// Frontend side of the 7TV EventAPI bridge.
//
// Rust emits `7tv://emote-set-update` to every window when a channel's 7TV
// emote set changes live; each window patches its own emote cache and injects
// the in-chat notice into its own chat store.

import {
  applyChannelEmoteDelta,
  getChannelEmotes,
  injectSystemMessage,
  refreshChannelEmotes,
  systemSourceFor,
} from '../stores/chatConnectionStore';
import type { Emote } from '../services/emoteService';
import { seventvEmoteChanges } from './seventvEmoteChanges';
import type { ProviderId } from '../types/providers';
import { forceRefreshCosmetics } from '../services/cosmeticsCache';
import { useAppStore } from '../stores/AppStore';
import { Logger } from '../utils/logger';
import { t as translate } from '../i18n';

export interface EmoteSetUpdatePayload {
  channel: string; // lowercase channel key (login / slug / identifier)
  channel_id: string;
  platform?: string; // 'twitch' (default) | 'kick' | 'youtube'
  actor_name: string;
  added: string[];
  removed: string[];
  renamed: { old: string; new: string }[];
  /** Composed dictionary delta from Rust: rows to drop (by id AND name) then
   *  rows to add, including any global a removal stopped shadowing. Null when
   *  Rust holds no copy of the set (no chat open on it there); the window then
   *  refetches, and the Rust cache was invalidated for that. */
  composed?: { added: Emote[]; removed: { id: string; name: string }[] } | null;
  /** Present when the channel switched to a different set altogether: that
   *  set's name (empty when 7TV did not say). The whole set is refetched. */
  switched_to?: string;
}

/** Incoming chat needs nothing here: Rust tokenizes it against a dictionary it already patched. */
export async function handleSeventvEmoteSetUpdate(payload: EmoteSetUpdatePayload): Promise<void> {
  const { channel, channel_id, actor_name } = payload;
  // 7TV supports all three platforms, so an update can be for any of them. The
  // chat slice is keyed by the composite key for a provider and by the bare
  // login for Twitch; the emote cache is keyed by emoteCacheKey, which the store
  // helpers derive from (channel, platform) themselves.
  const platform = (payload.platform || 'twitch') as ProviderId;
  const chatKey = platform === 'twitch' ? channel : `${platform}:${channel}`;

  // Read before the patch below drops them: a removed or renamed emote's image
  // comes from the set as it was.
  const before = getChannelEmotes(channel, platform)?.['7tv'] ?? [];

  let patched = false;
  if (payload.composed) {
    try {
      patched = applyChannelEmoteDelta(channel, platform, payload.composed);
    } catch (e) {
      Logger.warn('[7TV EventAPI] failed to patch emotes for', channel, e);
    }
  }
  // No composed delta (Kick and YouTube refetch in Rust; or Rust held no copy)
  // and this window has a set cached: that set is stale, refetch it. The Rust
  // cache was refreshed or invalidated, so this is one round trip to it. A
  // window with nothing cached has nothing to update.
  if (!patched && getChannelEmotes(channel, platform)) {
    try {
      await refreshChannelEmotes(channel, channel_id, platform);
    } catch (e) {
      Logger.warn('[7TV EventAPI] failed to refresh emotes for', channel, e);
    }
  }

  const noticesEnabled =
    useAppStore.getState().settings.chat_design?.seventv_emote_notices ?? true;
  if (!noticesEnabled) return;

  const actor = actor_name || 'Someone';
  const source = systemSourceFor(chatKey);
  if (payload.switched_to !== undefined) {
    const text = payload.switched_to
      ? translate('seventv-event-switched-set-to', { actor, set: payload.switched_to })
      : translate('seventv-event-switched-set', { actor });
    injectSystemMessage(chatKey, text, undefined, source);
  }
  for (const change of seventvEmoteChanges(payload, before)) {
    const text =
      change.action === 'renamed'
        ? translate('seventv-event-renamed-emote', { actor, old: change.oldName ?? '', name: change.name })
        : change.action === 'added'
          ? translate('seventv-event-added-emote', { actor, name: change.name })
          : translate('seventv-event-removed-emote', { actor, name: change.name });
    injectSystemMessage(chatKey, text, undefined, source, change);
  }
}

export interface CosmeticUpdatePayload {
  twitch_id: string;
  // 'create' | 'update' | 'delete' from 7TV, or 'settle': Rust asking again
  // after 7TV's read lag, once a real badge or paint change came in.
  action: string;
}

/** The WS is the trigger; the v4 GQL path is the resolver. */
export async function handleSeventvCosmeticUpdate(payload: CosmeticUpdatePayload): Promise<void> {
  const { twitch_id } = payload;
  if (!twitch_id) return;

  // Force a fresh resolve (clears BOTH cache layers, incl. the lower-level 7TV
  // userCache) for every action: a 'create' can race a poisoned success-empty
  // from an earlier fetch, and 'update'/'delete' changed the selection.
  try {
    await forceRefreshCosmetics(twitch_id);
  } catch (e) {
    Logger.warn('[7TV EventAPI] cosmetics resolve failed for', twitch_id, e);
  }
}
