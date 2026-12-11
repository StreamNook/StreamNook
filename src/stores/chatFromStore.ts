// Which platform's chat a streamer's chat panel shows ("Chat from").
// Rust owns the choice (`ChannelLinkGroup.chat_from`, validated by `channel_link_service::chat_from_of`);
// this store is only the page's copy of the ANSWER, so the app shell and the chat header's menu never disagree.
// Keyed by the channel the question was asked FROM, so a change re-asks every key it holds.

import { useEffect } from 'react';
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from './AppStore';
import { makeKey } from '../utils/providerKey';
import { Logger } from '../utils/logger';
import type { ProviderId } from '../types/providers';
import type { LinkMember } from '../types';

/** `channel` is verbatim (a YouTube id is case-sensitive). */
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

/** `member` null goes back to Combined. */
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

/** Null means Combined. Free while combined chat is off: nothing is asked of Rust. */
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
