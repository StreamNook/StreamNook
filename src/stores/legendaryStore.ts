// This window's copy of the Emote Chests status (Rust `legendary_status`), so
// the emote menu's collection entry and the phones' chest strip are known from
// the first frame. Rust owns every value; this only keeps the newest answer:
// loaded at boot, replaced by each `legendary-emotes-updated` (a null payload
// asks again), and asked again when the app language changes. It also holds
// the one way into the Emote Collection from outside the emote menu
// (`openLegendaryCollection`): the chat that matches takes the ask and opens
// its menu on the collection; an ask no chat takes is dropped after a minute.
import { useEffect, useEffectEvent } from 'react';
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { APP_LOCALE_CHANGED_EVENT } from '../i18n';
import { LEGENDARY_UPDATED_EVENT, readLegendaryStatus, type LegendaryStatus } from '../services/legendaryChests';
import { streamProvider } from '../utils/streamProvider';
import { useAppStore } from './AppStore';
import { activeChatSlot, usemultiNookStore } from './multiNookStore';

export interface CollectionAsk {
  seq: number;
  channelId: string | null;
  login: string | null;
  at: number;
}

export interface CollectionHost {
  channelId: string | null;
  login: string;
}

export const COLLECTION_ASK_HOLD_MS = 60_000;

export const useLegendaryStore = create<{
  status: LegendaryStatus | null;
  collectionAsk: CollectionAsk | null;
  revealShown: number;
}>(() => ({
  status: null,
  collectionAsk: null,
  revealShown: 0,
}));

export function noteRevealShown(active: boolean): void {
  useLegendaryStore.setState((s) => ({
    revealShown: Math.max(0, s.revealShown + (active ? 1 : -1)),
  }));
}

let asked = 0;
let askSeq = 0;
let started: Promise<void> | null = null;

function activeNookTwitchSlot() {
  const nook = usemultiNookStore.getState();
  if (!nook.isMultiNookActive) return null;
  const slot = activeChatSlot(nook.slots, nook.activeChatChannelId);
  return slot && (slot.provider ?? 'twitch') === 'twitch' ? slot : null;
}

function mainTwitchStream() {
  const stream = useAppStore.getState().currentStream;
  return stream && streamProvider(stream) === 'twitch' ? stream : null;
}

export function watchedTwitchChannelId(): string | null {
  return activeNookTwitchSlot()?.channelId || mainTwitchStream()?.user_id || null;
}

export function watchedTwitchLogin(): string | null {
  return activeNookTwitchSlot()?.channelLogin || mainTwitchStream()?.user_login || null;
}

export function openLegendaryCollection(opts: { channelId?: string; login?: string } = {}): void {
  askSeq += 1;
  useLegendaryStore.setState({
    collectionAsk: {
      seq: askSeq,
      channelId: opts.channelId || (opts.login ? null : watchedTwitchChannelId()),
      login: opts.login ? opts.login.toLowerCase() : null,
      at: Date.now(),
    },
  });
}

export function takeCollectionAsk(here: CollectionHost): boolean {
  const ask = useLegendaryStore.getState().collectionAsk;
  if (!ask) return false;
  if (Date.now() - ask.at > COLLECTION_ASK_HOLD_MS) {
    useLegendaryStore.setState({ collectionAsk: null });
    return false;
  }
  const matches = ask.channelId
    ? ask.channelId === here.channelId
    : ask.login
      ? ask.login === here.login.toLowerCase()
      : true;
  if (!matches) return false;
  useLegendaryStore.setState({ collectionAsk: null });
  return true;
}

export function useLegendaryCollectionAsk(here: CollectionHost | null, onAsk: () => void): void {
  const seq = useLegendaryStore((s) => s.collectionAsk?.seq ?? 0);
  const channelId = here?.channelId ?? null;
  const login = here?.login ?? null;
  const show = useEffectEvent(onAsk);
  useEffect(() => {
    if (!login) return;
    if (takeCollectionAsk({ channelId, login })) show();
  }, [seq, channelId, login]);
}

export function refreshLegendaryStatus(): Promise<void> {
  const ask = ++asked;
  return invoke<unknown>('legendary_status')
    .then((raw) => {
      const status = readLegendaryStatus(raw);
      if (status && ask === asked) useLegendaryStore.setState({ status });
    })
    .catch(() => {});
}

function take(raw: unknown): void {
  const status = readLegendaryStatus(raw);
  if (!status) {
    void refreshLegendaryStatus();
    return;
  }
  asked += 1;
  useLegendaryStore.setState({ status });
}

export function startLegendaryStatus(): Promise<void> {
  started ??= (async () => {
    await Promise.all([
      listen<unknown>(LEGENDARY_UPDATED_EVENT, (event) => take(event.payload)).catch(() => undefined),
      listen(APP_LOCALE_CHANGED_EVENT, () => void refreshLegendaryStatus()).catch(() => undefined),
    ]);
    await refreshLegendaryStatus();
  })();
  return started;
}

export function __resetLegendaryStoreForTests(): void {
  asked = 0;
  askSeq = 0;
  started = null;
  useLegendaryStore.setState({ status: null, collectionAsk: null, revealShown: 0 });
}
