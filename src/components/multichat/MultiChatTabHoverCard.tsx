import React, { type ReactElement, useEffect, useRef, useState } from 'react';
import type { ProviderId } from '../../types/providers';
import type { SourceLive } from '../../utils/tabLive';
import { makeKey } from '../../utils/providerKey';
import { formatShortCount } from '../../utils/streamStats';
import { formatStreamUptime } from '../../utils/chatCommands';
import { thumbFitFor } from '../../utils/thumbFit';
import { videoDurationLabel } from '../../utils/vodProgress';
import { agoLabel } from '../../utils/lastLive';
import {
  hasTabHoverError,
  prefetchTabHover,
  twitchPreviewUrl,
  useTabHoverDetails,
  useTabHoverStatus,
} from '../../utils/tabHoverCache';
import { useTabLiveStore } from '../../stores/tabLiveStore';
import { useChannelState } from '../../stores/channelStateStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import { Tooltip, type TooltipChildProps } from '../ui/Tooltip';
import { HOVER_CARD_SKIN } from '../ui/hoverCardSkin';
import { CardChip } from '../ui/CardChip';
import { ProviderMark } from '../ProviderLogo';
import StreamTitleWithEmojis from '../StreamTitleWithEmojis';
import { CollabAvatarStack } from '../SharedViewers';
import { useT } from '../../i18n';

export interface TabHoverEntry {
  channel: string;
  channelId?: string | null;
  provider?: ProviderId;
}

export interface MultiChatTabHoverProps {
  entry: TabHoverEntry;
  live?: SourceLive;
  unread: number;
  isVisible: boolean;
  disabled?: boolean;
  children: ReactElement<
    TooltipChildProps &
      Pick<
        React.HTMLAttributes<HTMLElement>,
        'onDragStart' | 'onContextMenu' | 'onMouseDown'
      >
  >;
}

const HOVER_PREFETCH_DELAY_MS = 100;

interface TabHoverBodyProps {
  entry: TabHoverEntry;
  live?: SourceLive;
  unread: number;
  isVisible: boolean;
  thumbStamp: number;
}

export function TabHoverBody({
  entry,
  live,
  unread,
  isVisible,
  thumbStamp,
}: TabHoverBodyProps) {
  const t = useT();
  const provider: ProviderId = entry.provider ?? 'twitch';
  const key = makeKey(provider, entry.channel);

  const tabLiveRow = useTabLiveStore((s) => s.live[key]);
  const channelState = useChannelState(provider === 'twitch' ? entry.channel : null);
  const knownLive = tabLiveRow ? tabLiveRow.live : live?.known ? live.isLive : undefined;
  const details = useTabHoverDetails(provider, entry.channel, knownLive);
  const hoverStatus = useTabHoverStatus(provider, entry.channel, knownLive);

  const [failedThumbUrl, setFailedThumbUrl] = useState<string | null>(null);
  const [failedVodThumbUrl, setFailedVodThumbUrl] = useState<string | null>(null);
  const [mountStamp] = useState(() => Math.floor(Date.now() / 60_000));

  const sourceTitle = tabLiveRow?.live
    ? tabLiveRow.title?.trim() || undefined
    : live?.isLive
      ? live.title
      : undefined;
  const sourceCategory = tabLiveRow?.live
    ? tabLiveRow.category?.trim() || undefined
    : live?.isLive
      ? live.category
      : undefined;
  const sourceViewers = tabLiveRow?.live
    ? tabLiveRow.viewer_count
    : live?.isLive
      ? live.count
      : null;

  useEffect(() => {
    if (details !== null || hoverStatus === 'error') return;
    void prefetchTabHover(provider, entry.channel, {
      channelId: entry.channelId,
      knownLive,
      sourceTitle,
      sourceCategory,
      sourceViewers,
    });
  }, [
    details,
    hoverStatus,
    provider,
    entry.channel,
    entry.channelId,
    knownLive,
    sourceTitle,
    sourceCategory,
    sourceViewers,
  ]);

  const isKnown = Boolean(tabLiveRow) || Boolean(live?.known) || details !== null;
  const isLive = details !== null ? details.live : tabLiveRow ? tabLiveRow.live : Boolean(live?.isLive);
  const showUnread = unread > 0 && !isVisible;
  const unreadText = t('multi-chat-tab-hover-card-unread', { count: unread });

  if (isLive) {
    const effectiveThumbStamp = Math.max(thumbStamp, mountStamp);
    const previewUrl =
      provider === 'twitch'
        ? twitchPreviewUrl(entry.channel, effectiveThumbStamp)
        : details?.thumbnailUrl;
    const showPreview = Boolean(previewUrl) && failedThumbUrl !== previewUrl;

    const title =
      channelState?.title?.trim() ||
      details?.title ||
      sourceTitle ||
      undefined;
    const category =
      channelState?.game_name?.trim() ||
      details?.category ||
      sourceCategory ||
      undefined;
    const viewers =
      channelState?.viewer_count ??
      sourceViewers ??
      details?.viewers ??
      null;
    const startedAt =
      channelState?.started_at?.trim() ||
      details?.startedAt ||
      undefined;
    const uptime = formatStreamUptime(startedAt, t);
    const viewerText =
      viewers !== null && viewers !== undefined
        ? formatShortCount(viewers)
        : t('multi-chat-tab-hover-card-live');
    const channelGroup = channelState?.collab ?? channelState?.shared_chat ?? undefined;
    const isPillar = thumbFitFor(provider, false) === 'pillar';
    const hasMetaRow = provider !== 'twitch' || Boolean(category) || Boolean(channelGroup);
    const hasFooter = !showPreview || Boolean(title) || hasMetaRow || showUnread;

    return (
      <div className="w-72 max-w-[calc(100vw-24px)] overflow-hidden">
        {showPreview && previewUrl && (
          <div className="p-1.5 pb-0">
            <div className="relative aspect-video w-full overflow-hidden rounded-[8px] bg-white/5">
              {isPillar ? (
                <>
                  <img
                    src={previewUrl}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl"
                  />
                  <img
                    src={previewUrl}
                    alt=""
                    draggable={false}
                    onError={() => setFailedThumbUrl(previewUrl)}
                    className="relative h-full w-full object-contain"
                  />
                </>
              ) : (
                <img
                  src={previewUrl}
                  alt=""
                  draggable={false}
                  onError={() => setFailedThumbUrl(previewUrl)}
                  className="h-full w-full object-cover"
                />
              )}

              <CardChip kind="neutral" className="absolute bottom-1.5 left-1.5 tabular-nums">
                <span className="blend-live-dot" aria-hidden />
                <span>{viewerText}</span>
              </CardChip>
              {uptime && (
                <CardChip kind="neutral" className="absolute bottom-1.5 right-1.5 tabular-nums">
                  {uptime}
                </CardChip>
              )}
            </div>
          </div>
        )}

        {hasFooter ? (
          <div className="px-3 py-2.5">
            {!showPreview && (
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-textSecondary tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-textPrimary">
                  <span className="blend-live-dot" aria-hidden />
                  <span>{viewerText}</span>
                </span>
                {uptime && <span className="text-textMuted">{uptime}</span>}
              </div>
            )}

            {title && (
              <div className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-textPrimary [&_img]:h-3.5 [&_img]:w-3.5">
                <StreamTitleWithEmojis title={title} />
              </div>
            )}

            {hasMetaRow && (
              <div
                className={`${title ? 'mt-1' : ''} flex min-w-0 items-center gap-1.5 text-[11.5px] text-textSecondary`}
              >
                {provider !== 'twitch' && <ProviderMark provider={provider} size={12} onDark />}
                {category && <span className="truncate">{category}</span>}
                {channelGroup && (
                  <span className="ml-auto shrink-0">
                    <CollabAvatarStack
                      collab={channelGroup}
                      size={14}
                      ringClass="ring-[color:var(--color-background-tertiary)]"
                    />
                  </span>
                )}
              </div>
            )}

            {showUnread && (
              <div className="mt-2">
                <span className="inline-flex items-center rounded-full bg-[var(--color-unread,#ef4444)] px-2 py-0.5 text-[10.5px] font-semibold text-white">
                  {unreadText}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="h-1.5" />
        )}
      </div>
    );
  }

  if (isKnown) {
    const vod = details?.recentVod;
    const showVodThumb = Boolean(vod?.thumbnailUrl) && failedVodThumbUrl !== vod?.thumbnailUrl;
    const vodAgo = vod ? agoLabel(vod.createdAt, t) : null;
    const vodMatchesTitle = Boolean(
      vod?.title &&
        details?.title &&
        vod.title.trim().toLowerCase() === details.title.trim().toLowerCase(),
    );

    return (
      <div className="w-64 max-w-[calc(100vw-24px)] overflow-hidden px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-textSecondary">
            <span className="h-2 w-2 shrink-0 rounded-full bg-textMuted/60" aria-hidden />
            <span>{t('multi-chat-tab-hover-card-offline')}</span>
            {provider !== 'twitch' && <ProviderMark provider={provider} size={12} onDark />}
          </div>
          {showUnread && (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--color-unread,#ef4444)] px-2 py-0.5 text-[10.5px] font-semibold text-white">
              {unreadText}
            </span>
          )}
        </div>

        {details?.title && (
          <div className="mt-1.5 line-clamp-2 text-[12px] font-semibold leading-snug text-textPrimary [&_img]:h-3.5 [&_img]:w-3.5">
            <StreamTitleWithEmojis title={details.title} />
          </div>
        )}
        {details?.category && (
          <div className="mt-0.5 truncate text-[11px] text-textSecondary">
            {details.category}
          </div>
        )}

        {vod && (
          <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-2">
            {showVodThumb && vod.thumbnailUrl && (
              <img
                src={vod.thumbnailUrl}
                alt=""
                draggable={false}
                onError={() => setFailedVodThumbUrl(vod.thumbnailUrl ?? null)}
                className="h-9 w-16 shrink-0 rounded bg-white/5 object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-textMuted">
                {t('multi-chat-tab-hover-card-latest-vod')}
              </div>
              {!vodMatchesTitle && (
                <div className="line-clamp-1 text-[11.5px] font-medium text-textSecondary">
                  {vod.title}
                </div>
              )}
              <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-textSecondary tabular-nums">
                <span>{videoDurationLabel(vod)}</span>
                {vodAgo && (
                  <>
                    <span aria-hidden>·</span>
                    <span>{vodAgo}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-64 max-w-[calc(100vw-24px)] overflow-hidden px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11.5px] text-textSecondary">
          {provider !== 'twitch' && <ProviderMark provider={provider} size={12} onDark />}
          <span>{hoverStatus === 'error' ? t('multi-chat-tab-hover-card-check-failed') : t('multi-chat-tab-hover-card-checking')}</span>
        </div>
        {showUnread && (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--color-unread,#ef4444)] px-2 py-0.5 text-[10.5px] font-semibold text-white">
            {unreadText}
          </span>
        )}
      </div>
    </div>
  );
}

export function MultiChatTabHover({
  entry,
  live,
  unread,
  isVisible,
  disabled = false,
  children,
}: MultiChatTabHoverProps) {
  const provider: ProviderId = entry.provider ?? 'twitch';
  const [thumbStamp, setThumbStamp] = useState(0);
  const prefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPrefetchTimer = () => {
    if (prefetchTimerRef.current !== null) {
      clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (disabled && prefetchTimerRef.current !== null) {
      clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  }, [disabled]);

  useEffect(() => {
    return () => {
      if (prefetchTimerRef.current !== null) {
        clearTimeout(prefetchTimerRef.current);
        prefetchTimerRef.current = null;
      }
    };
  }, []);

  const handleMouseEnter = (e: React.MouseEvent) => {
    children.props.onMouseEnter?.(e);
    if (disabled) return;
    setThumbStamp(Math.floor(Date.now() / 60_000));
    clearPrefetchTimer();
    prefetchTimerRef.current = setTimeout(() => {
      prefetchTimerRef.current = null;
      const tabLiveRow = useTabLiveStore.getState().live[makeKey(provider, entry.channel)];
      const knownLive = tabLiveRow ? tabLiveRow.live : live?.known ? live.isLive : undefined;
      if (hasTabHoverError(provider, entry.channel, knownLive)) return;
      const sourceTitle = tabLiveRow?.live
        ? tabLiveRow.title?.trim() || undefined
        : live?.isLive
          ? live.title
          : undefined;
      const sourceCategory = tabLiveRow?.live
        ? tabLiveRow.category?.trim() || undefined
        : live?.isLive
          ? live.category
          : undefined;
      const sourceViewers = tabLiveRow?.live
        ? tabLiveRow.viewer_count
        : live?.isLive
          ? live.count
          : null;
      void prefetchTabHover(provider, entry.channel, {
        channelId: entry.channelId,
        knownLive,
        sourceTitle,
        sourceCategory,
        sourceViewers,
      });
    }, HOVER_PREFETCH_DELAY_MS);
  };

  const handleMouseLeave = (e: React.MouseEvent) => {
    clearPrefetchTimer();
    children.props.onMouseLeave?.(e);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    clearPrefetchTimer();
    children.props.onMouseDown?.(e);
  };

  const handleDragStart = (e: React.DragEvent<HTMLElement>) => {
    clearPrefetchTimer();
    useTooltipStore.getState().hideTooltip();
    children.props.onDragStart?.(e);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    clearPrefetchTimer();
    useTooltipStore.getState().hideTooltip();
    children.props.onContextMenu?.(e);
  };

  const handleFocus = (e: React.FocusEvent) => {
    children.props.onFocus?.(e);
    if (disabled) return;
    setThumbStamp(Math.floor(Date.now() / 60_000));
  };

  const childWithHandlers = React.cloneElement(children, {
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    onMouseDown: handleMouseDown,
    onDragStart: handleDragStart,
    onContextMenu: handleContextMenu,
    onFocus: handleFocus,
  });

  return (
    <Tooltip
      content={
        <TabHoverBody
          entry={entry}
          live={live}
          unread={unread}
          isVisible={isVisible}
          thumbStamp={thumbStamp}
        />
      }
      containerClassName={`rounded-[14px] ${HOVER_CARD_SKIN}`}
      side="bottom"
      delay={300}
      disabled={disabled}
      suppressPointerFocus
    >
      {childWithHandlers}
    </Tooltip>
  );
}
