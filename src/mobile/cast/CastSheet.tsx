// The player's cast button opens this: the two ways onto a TV.
//
// Cast hands the stream itself to a Google Cast device (the TV fetches it and
// the phone becomes the remote). Mirroring is the system's own screen cast,
// which reaches the TVs and sticks Cast does not (Roku, Fire TV, most Samsung
// and LG sets over Miracast). Cast is listed only when this phone can cast at
// all (it needs Google Play services) and the stream is one a TV can fetch.
import React, { useState } from 'react';
import { CaretRight, Screencast, Television } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { Logger } from '../../utils/logger';
import { openCastPicker, openMirroring, useCastState } from './castState';
import { setTvScreenEnabled, useTvScreenState } from './tvScreenState';
import { useT } from '../../i18n';

const Row: React.FC<{
  icon: React.ReactNode;
  title: string;
  detail: string;
  onPress: () => void;
}> = ({ icon, title, detail, onPress }) => (
  <button
    onClick={onPress}
    className="flex items-center gap-3 w-full px-1 py-3 text-left active:bg-white/5 rounded-xl transition-colors"
  >
    <span className="w-10 h-10 shrink-0 rounded-full bg-accent/15 text-accent flex items-center justify-center">
      {icon}
    </span>
    <span className="flex-1 min-w-0">
      <span className="block text-[15px] font-semibold text-textPrimary">{title}</span>
      <span className="block text-[12.5px] text-textSecondary leading-snug">{detail}</span>
    </span>
    <CaretRight size={16} className="shrink-0 text-textMuted" />
  </button>
);

export const CastSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  /** Whether the stream on screen is one a TV can fetch (Twitch, Kick). */
  castable: boolean;
}> = ({ open, onClose, castable }) => {
  const t = useT();
  const cast = useCastState();
  const tv = useTvScreenState();
  const [mirrorHint, setMirrorHint] = useState(false);

  const close = () => {
    setMirrorHint(false);
    onClose();
  };

  const startCast = () => {
    close();
    openCastPicker().catch((e) => Logger.warn('[Cast] picker:', e));
  };

  const startMirror = () => {
    openMirroring()
      .then((opened) => {
        if (opened) close();
        else setMirrorHint(true);
      })
      .catch(() => setMirrorHint(true));
  };

  return (
    <MobileSheet open={open} onClose={close} title={t('m-cast-sheet-title')}>
      <div className="flex flex-col gap-1 pb-2">
        {cast.available && castable && (
          <Row
            icon={<Television size={20} weight="fill" />}
            title={t('m-cast-sheet-cast')}
            detail={t('m-cast-sheet-cast-detail')}
            onPress={startCast}
          />
        )}
        {tv.display && !tv.enabled && (
          <Row
            icon={<Screencast size={20} weight="fill" />}
            title={t('m-cast-sheet-fill', { name: tv.display.name })}
            detail={t('m-cast-sheet-fill-detail')}
            onPress={() => {
              close();
              void setTvScreenEnabled(true).catch((e) => Logger.warn('[TvScreen] on:', e));
            }}
          />
        )}
        <Row
          icon={<Screencast size={20} weight="fill" />}
          title={t('m-cast-sheet-mirror')}
          detail={t('m-cast-sheet-mirror-detail')}
          onPress={startMirror}
        />
        {mirrorHint && (
          <p className="px-1 pt-1 text-[12.5px] text-textSecondary leading-snug">
            {t('m-cast-sheet-mirror-hint')}
          </p>
        )}
        {!cast.available && (
          <p className="px-1 pt-1 text-[12.5px] text-textMuted leading-snug">
            {t('m-cast-sheet-no-play-services')}
          </p>
        )}
        {cast.available && !castable && (
          <p className="px-1 pt-1 text-[12.5px] text-textMuted leading-snug">
            {t('m-cast-sheet-not-castable')}
          </p>
        )}
      </div>
    </MobileSheet>
  );
};
