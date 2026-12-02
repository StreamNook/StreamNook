// Which platform's chat a streamer's chat panel shows ("Chat from").
//
// Rust owns the choice (`ChannelLinkGroup.chat_from`) and validates it
// (`channel_link_service::chat_from_of`: combined chat on, the member still in
// the group, its platform not switched off in Settings). This store is only the
// page's copy of the ANSWER, per channel it was asked from, so the app shell
// (which picks the chat pane) and the chat header's menu read one value and
// never disagree.
//
// Keyed by the channel the question was asked FROM, because the streamer is
// addressed by any of their channels: asking from Twitch and from YouTube are
// two entries with one answer. A change therefore re-asks every key it holds,
// rather than patching only the one the click came from.

import { useEffect } from 'react';
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from './AppStore';
import { makeKey } from '../utils/providerKey';
import { Logger } from '../utils/logger';
import type { ProviderId } from '../types/providers';
import type { LinkMember } from '../types';

/** The room the panel shows for this streamer, as Rust stored it. `channel` is
 *  verbatim (a YouTube id is case-sensitive). */
export interface ChatFromChoice {
  provider: ProviderId;
  channel: string;
  name: string;
  avatar?: string;
}

interface ChatFromView {
  chat_from: LinkMember | null;
}

interface ChatFromState {
  /** `undefined` = not asked yet, `null` = Combined. */
  byKey: Record<string, ChatFromChoice | null | undefined>;
}

export const useChatFromStore = create<ChatFromState>(() => ({ byKey: {} }));

const toChoice = (m: LinkMember | null | undefined): ChatFromChoice | null =>
  m
    ? { provider: m.provider, channel: m.channel, name: m.display_name || m.channel, avatar: m.avatar }
    : null;

/** A new object only when the answer changed, so a re-ask that finds nothing
 *  new re-renders nobody. */
const sameChoice = (a: ChatFromChoice | null | undefined, b: ChatFromChoice | null) =>
  a !== undefined &&
  (a === null || b === null
    ? a === b
    : a.provider === b.provider && a.channel === b.channel && a.name === b.name && a.avatar === b.avatar);

async function ask(provider: ProviderId, channel: string): Promise<void> {
  const key = makeKey(provider, channel);
  try {
    const view = await invoke<ChatFromView>('get_channel_links', { provider, channel });
    const next = toChoice(view.chat_from);
    if (sameChoice(useChatFromStore.getState().byKey[key], next)) return;
    useChatFromStore.setState((s) => ({ byKey: { ...s.byKey, [key]: next } }));
  } catch (err) {
    Logger.warn('[ChatFrom] could not read the choice:', err);
  }
}

/** Ask again for every channel this store has been asked about. */
export function refreshChatFrom(): void {
  for (const key of Object.keys(useChatFromStore.getState().byKey)) {
    const i = key.indexOf(':');
    void ask(key.slice(0, i) as ProviderId, key.slice(i + 1));
  }
}

// Rust drops the choice while combined chat, or that one platform, is switched
// off in Settings, and brings it back when it is switched on again. Re-ask when
// those switches change; held a beat so the save has reached Rust first.
let settingsTimer: ReturnType<typeof setTimeout> | undefined;
useAppStore.subscribe((s, prev) => {
  if (s.settings?.chat_blend === prev.settings?.chat_blend) return;
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(refreshChatFrom, 400);
});

/** Choose which linked platform's chat the panel shows for the streamer that
 *  owns (provider, channel); null goes back to Combined. */
export async function setChatFrom(
  provider: ProviderId,
  channel: string,
  member: { provider: ProviderId; channel: string } | null,
): Promise<void> {
  try {
    await invoke('set_chat_from', {
      provider,
      channel,
      member: member ? { display_name: null, avatar: null, ...member } : null,
    });
    refreshChatFrom();
  } catch (err) {
    Logger.error('[ChatFrom] could not save the choice:', err);
  }
}

/** The room to show for the streamer behind (provider, channel), or null for
 *  Combined. Free while combined chat is off: nothing is asked of Rust. */
export function useChatFrom(provider: ProviderId, channel: string | null | undefined): ChatFromChoice | null {
  const enabled = useAppStore((s) => s.settings.chat_blend?.enabled === true);
  const key = enabled && channel ? makeKey(provider, channel) : '';
  const known = useChatFromStore((s) => (key ? s.byKey[key] : null));
  useEffect(() => {
    if (!key || !channel || known !== undefined) return;
    // Seeded first so a second reader of the same key does not ask again while
    // the first answer is in flight.
    useChatFromStore.setState((s) => (key in s.byKey ? s : { byKey: { ...s.byKey, [key]: null } }));
    void ask(provider, channel);
  }, [key, provider, channel, known]);
  return known ?? null;
}
