import { useState } from 'react';
import { LayoutGrid, Star } from 'lucide-react';
import type { ProviderId } from '../../types/providers';
import type { PaletteItem } from '../../utils/commandPaletteSources';
import { IMG_DECODING, IS_MAC } from '../../utils/platform';
import { formatLiveFor, formatShortCount } from '../../utils/streamStats';
import { ProviderMark } from '../ProviderLogo';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { Tooltip } from '../ui/Tooltip';
import { TwitchVerifiedMark } from '../ui/TwitchGlyph';
import { Rich } from '../../i18n/Rich';
import { useT } from '../../i18n';

function channelPreviewUrl(login: string, stamp: number): string {
  return `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login.toLowerCase()}-192x108.jpg?sn=${stamp}`;
}

interface ChannelResultRowProps {
  item: PaletteItem;
  active: boolean;
  details?: string;
  stamp: number;
  rowIndex: number;
  id?: string;
  onHover: () => void;
  onPick: () => void;
  onAddMultiNook?: () => void;
}

export function ChannelResultRow({
  item,
  active,
  details,
  stamp,
  rowIndex,
  id,
  onHover,
  onPick,
  onAddMultiNook,
}: ChannelResultRowProps) {
  const t = useT();
  const ch = item.channel;
  if (!ch) return null;
  const liveFor = ch.live ? formatLiveFor(ch.startedAt) : '';
  const showMultiNook = Boolean(ch.live && ch.onAddToMultiNook && onAddMultiNook);

  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      tabIndex={-1}
      data-row-index={rowIndex}
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={onHover}
      onClick={onPick}
      className={`relative mx-2 flex cursor-pointer items-center gap-3.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
        active ? 'bg-textPrimary/[0.08]' : 'hover:bg-textPrimary/[0.04]'
      }`}
    >
      {active && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-1 top-2 bottom-2 w-[3px] rounded-full bg-accent/85"
        />
      )}
      <ChannelFace item={item} live={ch.live} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          {ch.provider !== 'twitch' && <ProviderMark provider={ch.provider} size={12} className="shrink-0" />}
          <span className="truncate text-[14px] font-semibold text-textPrimary">{item.title}</span>
          {ch.provider === 'twitch' && ch.verified && (
            <TwitchVerifiedMark size={12} className="shrink-0 text-[#9146FF]" />
          )}
          {item.favorite && <Star size={11} className="shrink-0 fill-amber-400 text-amber-400" aria-label={t('common-favorite')} />}
        </div>
        {ch.streamTitle && (
          <div className={`truncate text-[12px] leading-snug ${ch.live ? 'text-textSecondary' : 'text-textMuted'}`}>
            {ch.streamTitle}
          </div>
        )}
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11.5px] text-textMuted">
          {ch.live ? (
            <>
              <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
              {ch.viewers > 0 ? (
                <span className="shrink-0 font-semibold tabular-nums text-textSecondary">
                  <Rich
                    id="channel-result-row-watching"
                    args={{ shown: formatShortCount(ch.viewers) }}
                    tags={{ rest: (c) => <span className="font-normal text-textMuted">{c}</span> }}
                  />
                </span>
              ) : (
                <span className="shrink-0 font-semibold text-textSecondary">{t('channel-result-row-live')}</span>
              )}
              {liveFor && (
                <>
                  <span aria-hidden className="shrink-0">·</span>
                  <span className="shrink-0 tabular-nums">{liveFor}</span>
                </>
              )}
            </>
          ) : (
            <span className="shrink-0">{t('channel-result-row-offline')}</span>
          )}
          {ch.game && (
            <>
              <span aria-hidden className="shrink-0">·</span>
              <span className="truncate">{ch.game}</span>
            </>
          )}
        </div>
        {active && details && (
          <div className="mt-1.5 line-clamp-2 whitespace-pre-line text-[11.5px] leading-relaxed text-textSecondary">
            {details}
          </div>
        )}
      </div>
      {ch.live && (
        <div className="flex shrink-0 items-center gap-3">
          {showMultiNook && (
            <Tooltip content={t('channel-result-row-add-multinook-tip', { shortcut: IS_MAC ? '⌘↵' : 'Ctrl+Enter' })}>
              <button
                type="button"
                tabIndex={-1}
                aria-label={t('channel-result-row-add-multinook')}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddMultiNook?.();
                }}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-borderSubtle bg-textPrimary/[0.04] text-textSecondary transition-colors hover:bg-textPrimary/[0.10] hover:text-textPrimary"
              >
                <LayoutGrid size={14} aria-hidden />
              </button>
            </Tooltip>
          )}
          <LivePreview
            key={`${ch.login}:${ch.provider}:${stamp}`}
            login={ch.login}
            provider={ch.provider}
            thumbnailUrl={ch.thumbnailUrl}
            stamp={stamp}
            active={active}
          />
        </div>
      )}
    </div>
  );
}

function ChannelFace({ item, live }: { item: PaletteItem; live: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const ring = live ? 'ring-2 ring-live/80' : 'opacity-70';
  if (item.avatarUrl && failedUrl !== item.avatarUrl) {
    return (
      <SevenTvAvatar
        key={item.avatarUrl}
        cosmeticsId={item.sevenTvId}
        px={40}
        src={item.avatarUrl}
        alt=""
        className={`h-10 w-10 shrink-0 rounded-full bg-surface object-cover ${ring}`}
        onError={() => setFailedUrl(item.avatarUrl ?? null)}
      />
    );
  }
  return (
    <div
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-textPrimary/[0.10] text-[14px] font-semibold text-textPrimary ${ring}`}
    >
      {item.initial ?? item.title.slice(0, 1).toUpperCase()}
    </div>
  );
}

function LivePreview({
  login,
  provider,
  thumbnailUrl,
  stamp,
  active,
}: {
  login: string;
  provider: ProviderId;
  thumbnailUrl?: string;
  stamp: number;
  active: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  const candidates: string[] = [];
  if (provider === 'twitch') {
    candidates.push(channelPreviewUrl(login, stamp));
    if (thumbnailUrl) candidates.push(thumbnailUrl);
  } else if (thumbnailUrl) {
    candidates.push(thumbnailUrl);
  }

  const activeUrl = candidates[attempt];
  if (!activeUrl) return null;

  return (
    <div
      aria-hidden
      className={`sn-channel-preview relative h-[54px] w-[96px] shrink-0 overflow-hidden rounded-lg bg-black/40 ring-1 ring-textPrimary/10 transition-transform duration-200 ease-out ${
        active ? 'scale-[1.06]' : ''
      }`}
    >
      <img
        key={activeUrl}
        src={activeUrl}
        alt=""
        loading="lazy"
        decoding={IMG_DECODING}
        draggable={false}
        onLoad={(e) => {
          e.currentTarget.dataset.loaded = 'true';
        }}
        onError={() => setAttempt((n) => n + 1)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
