// Stands in the player's band while a Cast device plays the stream: the phone
// is the remote here, and chat carries on below it as normal. Presentation only:
// everything shown is Rust's cast state (services/cast_session.rs).
import React, { useState } from 'react';
import { DeviceMobile, Pause, Play, Plus, Screencast, Stop, Television, SpeakerSimpleHigh } from 'phosphor-react';
import { Logger } from '../../utils/logger';
import type { TwitchStream } from '../../types';
import { CastSheet } from './CastSheet';
import { castControl, isCastable, type CastState } from './castState';
import { setTvScreenEnabled, tvControl, type TvScreenState } from './tvScreenState';
import { useT, type TranslateFn } from '../../i18n';

function statusLine(cast: CastState, t: TranslateFn): string {
  if (cast.error) return cast.error;
  if (!cast.target) return t('m-cast-card-pick');
  switch (cast.player) {
    case 'loading':
      return t('m-cast-card-starting');
    case 'buffering':
      return t('m-cast-card-buffering');
    case 'paused':
      return t('m-cast-card-paused');
    case 'playing':
      return cast.target.title ? `${cast.target.name}: ${cast.target.title}` : cast.target.name;
    default:
      return t('m-cast-card-waiting');
  }
}

export const CastCard: React.FC<{ cast: CastState; compact?: boolean }> = ({ cast, compact = false }) => {
  const t = useT();
  const castingTo = cast.device
    ? t('m-cast-card-casting-to', { device: cast.device })
    : cast.audioOnly
      ? t('m-cast-card-casting-to-speaker')
      : t('m-cast-card-casting-to-tv');
  const canToggle = cast.player === 'playing' || cast.player === 'paused';
  const paused = cast.player === 'paused';
  const Icon = cast.audioOnly ? SpeakerSimpleHigh : Television;

  const send = (action: 'play' | 'pause' | 'stop') =>
    castControl(action).catch((e) => Logger.warn(`[Cast] ${action}:`, e));

  if (compact) {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center text-white/80">
        <Icon size={28} weight="fill" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black overflow-hidden flex flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="w-12 h-12 rounded-full bg-accent/20 text-accent flex items-center justify-center">
        <Icon size={24} weight="fill" />
      </span>
      <div className="min-w-0 max-w-full">
        <div className="text-[15px] font-semibold text-white truncate">
          {castingTo}
        </div>
        <div className={`text-[12.5px] leading-snug truncate ${cast.error ? 'text-error' : 'text-white/70'}`}>
          {statusLine(cast, t)}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {canToggle && (
          <button
            onClick={() => void send(paused ? 'play' : 'pause')}
            className="chrome-glaze chrome-glaze--control chrome-glaze--frosted w-11 h-11 flex items-center justify-center text-white"
            aria-label={paused ? t('m-cast-card-play-tv') : t('m-cast-card-pause-tv')}
          >
            {paused ? <Play size={20} weight="fill" /> : <Pause size={20} weight="fill" />}
          </button>
        )}
        <button
          onClick={() => void send('stop')}
          className="chrome-glaze chrome-glaze--control chrome-glaze--frosted h-11 px-4 flex items-center gap-2 text-sm font-semibold text-white"
        >
          <Stop size={16} weight="fill" />
          {t('m-cast-card-stop')}
        </button>
      </div>
    </div>
  );
};

/**
 * After a cast ends the phone's player is not restarted on its own: the session
 * may have ended with the phone in a pocket, and sound out of nowhere is worse
 * than a tap. This offers the tap.
 */
export const CastEndedCard: React.FC<{ onWatchHere: () => void; compact?: boolean }> = ({
  onWatchHere,
  compact = false,
}) => {
  const t = useT();
  return (
    <div className="w-full h-full bg-black flex flex-col items-center justify-center gap-3 px-6 text-center">
      {!compact && <div className="text-[13.5px] text-white/75">{t('m-cast-card-ended')}</div>}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onWatchHere();
        }}
        className="chrome-glaze chrome-glaze--control chrome-glaze--frosted h-11 px-5 flex items-center gap-2 text-sm font-semibold text-white"
      >
        <Play size={16} weight="fill" />
        {t('m-cast-card-watch-here')}
      </button>
    </div>
  );
};

/**
 * TV screen mode: the stream is playing full-frame on the mirrored TV, so the
 * phone's band shows where it went and the controls, and chat carries on below.
 * "Show my phone" hands the TV back to plain mirroring.
 */
export const TvCard: React.FC<{ tv: TvScreenState; compact?: boolean; stream?: TwitchStream | null }> = ({
  tv,
  compact = false,
  stream = null,
}) => {
  const t = useT();
  const second = !!tv.display?.companion;
  // This card stands where the player and its multi-view button were, so on a
  // dual-screen handheld it has to offer the way to that menu itself.
  const [sheetOpen, setSheetOpen] = useState(false);
  const playingOn = second
    ? t('m-cast-card-playing-other')
    : tv.display?.name
      ? t('m-cast-card-playing-on', { name: tv.display.name })
      : t('m-cast-card-playing-on-tv');
  const paused = tv.player === 'paused';
  const canToggle = tv.player === 'playing' || tv.player === 'paused';
  const status = tv.error
    ? tv.error
    : tv.player === 'loading' || tv.player === 'buffering'
      ? t('m-cast-card-starting')
      : paused
        ? t('m-cast-card-paused')
        : second
          ? t('m-cast-card-filling-other')
          : t('m-cast-card-filling');

  if (compact) {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center text-white/80">
        <Screencast size={28} weight="fill" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black overflow-hidden flex flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="w-12 h-12 rounded-full bg-accent/20 text-accent flex items-center justify-center">
        <Screencast size={24} weight="fill" />
      </span>
      <div className="min-w-0 max-w-full">
        <div className="text-[15px] font-semibold text-white truncate">{playingOn}</div>
        <div className={`text-[12.5px] leading-snug truncate ${tv.error ? 'text-error' : 'text-white/70'}`}>
          {status}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {canToggle && (
          <button
            onClick={() => void tvControl(paused ? 'play' : 'pause').catch((e) => Logger.warn('[TvScreen] control:', e))}
            className="chrome-glaze chrome-glaze--control chrome-glaze--frosted w-11 h-11 flex items-center justify-center text-white"
            aria-label={paused ? t('m-cast-card-play-tv') : t('m-cast-card-pause-tv')}
          >
            {paused ? <Play size={20} weight="fill" /> : <Pause size={20} weight="fill" />}
          </button>
        )}
        <button
          onClick={() => void setTvScreenEnabled(false).catch((e) => Logger.warn('[TvScreen] off:', e))}
          className="chrome-glaze chrome-glaze--control chrome-glaze--frosted h-11 px-4 flex items-center gap-2 text-sm font-semibold text-white"
        >
          <DeviceMobile size={16} weight="fill" />
          {second ? t('m-cast-card-show-here') : t('m-cast-card-show-phone')}
        </button>
        {second && (
          <button
            onClick={() => setSheetOpen(true)}
            className="chrome-glaze chrome-glaze--control chrome-glaze--frosted h-11 px-4 flex items-center gap-2 text-sm font-semibold text-white"
          >
            <Plus size={16} weight="bold" />
            {t('m-cast-sheet-multi-view')}
          </button>
        )}
      </div>
      {second && (
        <CastSheet open={sheetOpen} onClose={() => setSheetOpen(false)} castable={isCastable(stream)} stream={stream} />
      )}
    </div>
  );
};
