// The two things the other screen needs from this page: the chat rows when it
// shows chat (it has no chat connection of its own), and putting a stream sent
// up from there back into the grid. Draws nothing.
import React, { useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from '../../stores/AppStore';
import { usemultiNookStore } from '../../stores/multiNookStore';
import { acquireChannel, releaseChannel, sliceLookupKey, useChannelChat } from '../../stores/chatConnectionStore';
import { parseMessage } from '../../services/twitchChat';
import { parseKey } from '../../utils/providerKey';
import { streamProvider } from '../../utils/streamProvider';
import { Logger } from '../../utils/logger';
import type { ProviderId } from '../../types/providers';
import { useTvScreenState } from '../cast/tvScreenState';
import { t } from '../../i18n';
import { openNook } from '../nook/MobileNook';

const ROWS = 60;

interface Room {
  provider: ProviderId;
  login: string;
  id: string | null;
  name: string;
}

/** The chat this screen would be showing: the grid's, else the watched stream's. */
function useRoom(): Room | null {
  const nook = usemultiNookStore((s) => s.isMultiNookActive);
  const activeKey = usemultiNookStore((s) => s.activeChatChannelId);
  const slots = usemultiNookStore((s) => s.slots);
  const stream = useAppStore((s) => s.currentStream);
  if (nook) {
    if (!activeKey) return null;
    const { provider, channel } = parseKey(activeKey);
    const slot = slots.find(
      (s) => (s.provider ?? 'twitch') === provider && s.channelLogin.toLowerCase() === channel.toLowerCase(),
    );
    return {
      provider,
      login: slot?.channelLogin ?? channel,
      id: slot?.channelId ?? null,
      name: slot?.channelName || channel,
    };
  }
  if (!stream) return null;
  return {
    provider: streamProvider(stream),
    login: stream.user_login,
    id: stream.user_id || null,
    name: stream.user_name || stream.user_login,
  };
}

const https = (url: string | undefined | null) => (url && url.startsWith('https://') ? url : null);

type Part = { text: string; img?: string };

/** One message as the other screen draws it, or null for a line it skips. */
function toRow(raw: unknown, roomId: string | null) {
  const parsed = parseMessage(raw as Parameters<typeof parseMessage>[0], roomId ?? undefined);
  const id = parsed.tags.get('id') ?? (raw as { id?: string }).id;
  if (!id || !parsed.username) return null;
  const segments = 'segments' in parsed ? parsed.segments : undefined;
  const parts: Part[] = segments?.length
    ? segments.map((s) => {
        const img =
          s.type === 'emote' ? s.emote_url
          : s.type === 'emoji' ? s.emoji_url
          : s.type === 'cheermote' ? s.cheermote_url
          : null;
        return img && https(img) ? { text: s.content, img } : { text: s.content };
      })
    : [{ text: parsed.content }];
  return {
    id,
    name: parsed.tags.get('display-name') || parsed.username,
    color: parsed.color,
    badges: parsed.badges
      .map((b) => https(b.info?.image_url_2x) ?? https(b.info?.image_url_1x))
      .filter(Boolean),
    parts,
  };
}

/** Mounted only while the other screen shows chat. */
const ChatFeed: React.FC = () => {
  const room = useRoom();
  const provider = room?.provider;
  const login = room?.login;
  const roomId = room?.id ?? null;
  const key = provider && login ? sliceLookupKey(provider, login) : null;
  const { messages, deletedMessageIds, renderToken } = useChannelChat(key);

  // Its own hold on the room: the grid's chat panel may be hidden or closed.
  useEffect(() => {
    if (!provider || !login) return;
    const held = acquireChannel(login, roomId, provider).catch((e) => Logger.warn('[BottomChat] join:', e));
    return () => {
      void held.then(() => releaseChannel(login, provider));
    };
  }, [provider, login, roomId]);

  const latest = useRef({ title: '', messages, deletedMessageIds, roomId });
  const timer = useRef<number | null>(null);
  useEffect(() => {
    latest.current = { title: room ? t('m-dual-bridge-chat-title', { name: room.name }) : t('m-dual-bridge-no-chat'), messages, deletedMessageIds, roomId };
    // At most a few sends a second however fast chat runs.
    if (timer.current !== null) return;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      const { title, messages, deletedMessageIds, roomId } = latest.current;
      const rows = messages
        .slice(-ROWS)
        .map((m) => toRow(m, roomId))
        .filter((r) => r !== null && !deletedMessageIds.has(r.id));
      const bridge = (window as Window & { SNInsets?: { pushBottomChat?(json: string): void } }).SNInsets;
      bridge?.pushBottomChat?.(JSON.stringify({ title, rows }));
    }, 200);
  }, [room, messages, deletedMessageIds, roomId, renderToken]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    },
    [],
  );

  return null;
};

interface MoveUp {
  provider: ProviderId;
  login: string;
  title: string;
  volume: number;
  muted: boolean;
}

/** A stream sent up from the other screen joins the grid, sounding as it did. */
async function moveUp({ provider, login, volume, muted }: MoveUp): Promise<void> {
  await openNook();
  await usemultiNookStore.getState().addSlot(login, provider);
  const slot = usemultiNookStore
    .getState()
    .slots.find(
      (s) => (s.provider ?? 'twitch') === provider && s.channelLogin.toLowerCase() === login.toLowerCase(),
    );
  if (slot) usemultiNookStore.getState().updateSlot(slot.id, { volume, muted, heldMuted: muted });
}

export const DualBridge: React.FC = () => {
  const chat = useTvScreenState().chat;

  useEffect(() => {
    const off = listen<MoveUp>('tv-screen://move-up', (e) => {
      void moveUp(e.payload).catch((err) => Logger.warn('[DualScreen] move up:', err));
    });
    return () => {
      void off.then((f) => f()).catch(() => {});
    };
  }, []);

  return chat ? <ChatFeed /> : null;
};
