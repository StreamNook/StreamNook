// Holding a channel's card offers what else you can do with it: open its chat
// without watching, watch it, or favorite it. The sheet is hosted once
// (ChannelHoldSheet, mounted in MobileApp), so a card that moves after a press
// or unmounts never takes the sheet with it.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ChatsCircle, Play, Queue } from 'phosphor-react';
import type { TwitchStream } from '../../types';
import { MobileSheet } from './MobileSheet';
import { useChatTabsStore } from '../chat/chatTabsStore';
import { useMobileNavStore } from '../navStore';
import { streamProvider } from '../../utils/streamProvider';
import { hapticCommit } from './haptics';
import { createHoldFlag } from './holdFlag';
import { useChannelHoldSheet } from './channelHoldStore';
import { GlassHeart, favoriteLabel } from './menuIcons';
import { favoriteRefOf, setFavoriteChannel, useIsFavorite } from '../../utils/favoriteDoor';
import { useAppStore } from '../../stores/AppStore';
import { t as translate, useT } from '../../i18n';
import {
  isChannelQueued,
  isCurrentlyPlayingSoloStream,
  isMobilePlayableQueueProvider,
  queuedFromStream,
  useStreamQueueStore,
} from '../../stores/streamQueueStore';

const HOLD_MS = 450;
const SLOP_PX = 10;

export function openChatOnly(stream: TwitchStream): void {
  useChatTabsStore
    .getState()
    .addTab(
      stream.user_login,
      stream.user_id || null,
      stream.user_name || stream.user_login,
      stream.profile_image_url ?? null,
      streamProvider(stream),
    );
  useMobileNavStore.getState().setTab('chats');
}

export function useChannelHold(stream: TwitchStream, onPress: (stream: TwitchStream) => void) {
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [held] = useState(createHoldFlag);

  const clear = useCallback(() => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  }, []);

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      held.clear();
      clear();
      press.current = {
        x: e.clientX,
        y: e.clientY,
        timer: setTimeout(() => {
          press.current = null;
          held.set();
          hapticCommit();
          useChannelHoldSheet.getState().open({ stream, onPress });
        }, HOLD_MS),
      };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP_PX) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    // The hold owns the long press; the WebView's own menu would open over it.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      // The finger lifting after a hold is not a tap.
      if (held.consume()) return;
      onPress(stream);
    },
  };

  return { handlers, consumeHeld: held.consume };
}

const ROW = 'sn-touch flex items-center gap-3 px-2 text-[15px] text-textPrimary active:opacity-70';

export const ChannelHoldSheet: React.FC = () => {
  const t = useT();
  const held = useChannelHoldSheet((s) => s.held);
  const close = useChannelHoldSheet((s) => s.close);
  // Until Rust's lists land the row holds its place and ignores a press.
  const followingApplied = useAppStore((s) => s.followingApplied);
  const stream = held?.stream ?? null;
  const provider = stream ? streamProvider(stream) : null;
  // Favorites on the phone are Twitch and Kick channels, named by an id or a login.
  const favoriteRef = useMemo(
    () =>
      stream && (provider === 'twitch' || provider === 'kick') && (stream.user_id || stream.user_login)
        ? favoriteRefOf(stream)
        : null,
    [stream, provider],
  );
  const isFavorite = useIsFavorite(favoriteRef);
  const queueItems = useStreamQueueStore((s) => s.items);
  const canQueue = Boolean(stream && isMobilePlayableQueueProvider(provider));
  const inQueue = Boolean(canQueue && stream && isChannelQueued(queueItems, stream));
  const isPlayingNow = Boolean(canQueue && !inQueue && stream && isCurrentlyPlayingSoloStream(stream));

  return (
    <MobileSheet
      open={held !== null}
      onClose={close}
      title={stream ? stream.user_name || stream.user_login : ''}
      maxHeightFraction={0.5}
    >
      {held && stream && (
        <div className="flex flex-col">
          <button
            className={ROW}
            onClick={() => {
              close();
              openChatOnly(stream);
            }}
          >
            <span className="flex w-6 h-6 items-center justify-center">
              <ChatsCircle size={22} className="text-textSecondary" />
            </span>
            <span className="flex-1 text-left">{t('channel-hold-open-chat')}</span>
          </button>
          <button
            className={ROW}
            onClick={() => {
              close();
              held.onPress(stream);
            }}
          >
            <span className="flex w-6 h-6 items-center justify-center">
              <Play size={22} className="text-textSecondary" />
            </span>
            <span className="flex-1 text-left">{t('common-watch')}</span>
          </button>
          {canQueue && (
            <button
              type="button"
              disabled={isPlayingNow}
              className={`${ROW} ${isPlayingNow ? 'opacity-50' : ''}`}
              onClick={() => {
                if (isPlayingNow) return;
                const item = queuedFromStream(stream);
                const queueStore = useStreamQueueStore.getState();
                close();
                if (inQueue) {
                  void queueStore.remove(item.provider, item.login, item.userId);
                  useAppStore.getState().addToast(translate('channel-hold-removed', { name: stream.user_name || stream.user_login }), 'info');
                } else {
                  void queueStore.add(item).then((ok) => {
                    if (ok) {
                      useAppStore.getState().addToast(translate('channel-hold-added', { name: stream.user_name || stream.user_login }), 'info');
                    }
                  });
                }
              }}
            >
              <span className="flex w-6 h-6 items-center justify-center">
                <Queue size={22} className={inQueue ? 'text-accent' : 'text-textSecondary'} />
              </span>
              <span className="flex-1 text-left">{inQueue ? t('channel-hold-remove-from-queue') : t('channel-hold-add-to-queue')}</span>
              {isPlayingNow && <span className="text-[12px] text-textMuted">{t('channel-hold-playing')}</span>}
            </button>
          )}
          {favoriteRef && (
            <button
              className={ROW}
              aria-disabled={followingApplied ? undefined : true}
              onClick={() => {
                if (!followingApplied) return;
                close();
                void setFavoriteChannel(favoriteRef, !isFavorite);
              }}
            >
              <span className="flex w-6 h-6 items-center justify-center">
                <GlassHeart on={isFavorite} size={22} />
              </span>
              <span className="flex-1 text-left">{favoriteLabel(isFavorite, t)}</span>
            </button>
          )}
        </div>
      )}
    </MobileSheet>
  );
};
