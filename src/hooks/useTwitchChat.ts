// Thin wrapper around the per-channel chatConnectionStore for the main chat widget.
// New code (MultiChat tabs, etc.) should call the store directly via
// `useChannelChat(channel)` + `acquireChannel` / `releaseChannel`.

import { useCallback, useEffect, useState } from 'react';
import {
  acquireChannel,
  releaseChannel,
  sendChannelMessage,
  setChannelPaused,
  throwIfLineRefused,
  useChannelChatMeta,
  type RoomState,
  type SendUserInfo,
  type SendAsAccount,
} from '../stores/chatConnectionStore';
import { Logger } from '../utils/logger';
import { throwIfSlowModeRefused } from '../stores/chatSlowModeStore';

export type { ModerationContext, ClearedUserEntry, RoomState } from '../stores/chatConnectionStore';

// The snapshot fields live in the self-subscribing ChatMessagesPanel and
// PausedNewCount, so the widget's parent does not re-render per chat flush. This
// hook returns actions + the low-frequency meta the chrome renders.
export interface UseTwitchChatReturn {
  connectChat: (channel: string, roomId?: string) => Promise<void>;
  // `userInfo` is optional only so this shares a call signature with the
  // provider send path (which needs no Twitch identity).
  // Resolves `false` when nothing went out (no channel, no identity, the room
  // not connected), so the composer keeps the text instead of losing it.
  sendMessage: (
    messageText: string,
    userInfo?: SendUserInfo,
    replyParentMsgId?: string,
    senderAccount?: SendAsAccount | null,
    options?: { restoreToComposer?: boolean },
  ) => Promise<boolean | void>;
  isConnected: boolean;
  error: string | null;
  setPaused: (paused: boolean) => void;
  roomState: RoomState;
  userBadges: string | null;
}

/**
 * The channel is owned BEFORE its acquire is awaited, so an unmount while the
 * first connect is still in flight (closing a stream or an offline room right
 * after opening it) releases it instead of leaking the slice at one reference,
 * which would make the next open take the store's "+1 ref" path and never
 * connect.
 *
 * Owning it early also means the unmount of StrictMode's replayed mount (setup,
 * cleanup, setup on the same instance, in dev) really lets go, and the widget
 * never asks for the channel a second time. `resume` takes back what that
 * cleanup let go.
 */
export function createChannelOwner() {
  let current: string | null = null;
  let currentRoomId: string | null = null;
  let parked: { channel: string; roomId: string | null } | null = null;
  const owner = {
    current: (): string | null => current,
    async connect(channel: string, roomId?: string): Promise<void> {
      const target = channel.toLowerCase();
      parked = null;
      const previous = current;
      if (previous === target) {
        // Acquiring again is idempotent (just bumps the ref count) but also
        // updates the channelId if it was null before, so it is paired with a
        // release to keep the ref count balanced.
        if (roomId) {
          currentRoomId = roomId;
          await acquireChannel(target, roomId);
          await releaseChannel(target);
        }
        return;
      }
      // Acquire the new channel first so the bridge stays up if it's the same Rust connection.
      current = target;
      currentRoomId = roomId ?? null;
      try {
        await acquireChannel(target, roomId ?? null);
      } finally {
        if (previous) await releaseChannel(previous);
      }
    },
    dispose(): void {
      const channel = current;
      current = null;
      if (!channel) return;
      parked = { channel, roomId: currentRoomId };
      Logger.debug(`[useTwitchChat] Unmount: releasing ${channel}`);
      void releaseChannel(channel, 'twitch', { linger: true });
    },
    resume(): Promise<void> | null {
      const held = parked;
      parked = null;
      if (!held || current) return null;
      return owner.connect(held.channel, held.roomId ?? undefined);
    },
  };
  return owner;
}

export const useTwitchChat = (): UseTwitchChatReturn => {
  const [owner] = useState(createChannelOwner);
  // Render-side mirror of the owned channel: the meta selector needs it during
  // render. Set as soon as a switch starts, so a connect that fails shows its
  // error on the channel it was for.
  const [activeChannel, setActiveChannel] = useState<string | null>(null);

  const meta = useChannelChatMeta(activeChannel);

  const connectChat = useCallback(
    async (channel: string, roomId?: string) => {
      const targetKey = channel.toLowerCase();
      if (owner.current() !== targetKey) setActiveChannel(targetKey);
      try {
        await owner.connect(targetKey, roomId);
      } catch (err) {
        Logger.error('[useTwitchChat] connectChat failed:', err);
        throw err;
      }
    },
    [owner],
  );

  const sendMessage = useCallback(
    async (
      messageText: string,
      userInfo?: SendUserInfo,
      replyParentMsgId?: string,
      senderAccount?: SendAsAccount | null,
      options?: { restoreToComposer?: boolean },
    ) => {
      const channel = owner.current();
      if (!channel) {
        Logger.warn('[useTwitchChat] sendMessage called with no active channel');
        return false;
      }
      if (!userInfo) {
        Logger.warn('[useTwitchChat] sendMessage called without user info');
        return false;
      }
      // `null` = refused before sending (empty text, room not connected).
      // A refused line throws (it is already back in the chat box or on its
      // Not sent row), so the caller never treats it as sent.
      const outcome = await sendChannelMessage(channel, messageText, userInfo, replyParentMsgId, senderAccount, options);
      throwIfSlowModeRefused(outcome);
      throwIfLineRefused(outcome);
      return outcome !== null;
    },
    [owner],
  );

  const setPaused = useCallback(
    (paused: boolean) => {
      const channel = owner.current();
      if (!channel) return;
      setChannelPaused(channel, paused);
    },
    [owner],
  );

  // StrictMode replays a mount on this same instance: the replayed setup takes back what
  // its cleanup let go, since the widget will not ask for the channel again.
  useEffect(() => {
    void owner.resume()?.catch((err: unknown) => Logger.error('[useTwitchChat] resume failed:', err));
    return () => owner.dispose();
  }, [owner]);

  return {
    connectChat,
    sendMessage,
    isConnected: meta.isConnected,
    error: meta.error,
    setPaused,
    roomState: meta.roomState,
    userBadges: meta.userBadges,
  };
};
