// The player's cast button opens this: the two ways onto a TV.
//
// Cast hands the stream itself to a Google Cast device (the TV fetches it and
// the phone becomes the remote). Mirroring is the system's own screen cast,
// which reaches the TVs and sticks Cast does not (Roku, Fire TV, most Samsung
// and LG sets over Miracast). Cast is listed only when this phone can cast at
// all (it needs Google Play services) and the stream is one a TV can fetch.
import React, { useState } from 'react';
import { CaretRight, ChatCircle, Plus, Screencast, Television, X } from 'phosphor-react';
import type { TwitchStream } from '../../types';
import { streamProvider } from '../../utils/streamProvider';
import { useAppStore } from '../../stores/AppStore';
import { MobileSheet } from '../ui/MobileSheet';
import { Logger } from '../../utils/logger';
import { isTilable, MAX_PHONE_TILES, usePhoneTiles, type PhoneTile } from '../tiles/phoneTilesStore';
import { openCastPicker, openMirroring, useCastState } from './castState';
import {
  addTvTile,
  clearTvTiles,
  MAX_TV_TILES,
  removeTvTile,
  setTvChat,
  setTvScreenEnabled,
  useTvScreenState,
} from './tvScreenState';
import { Mixer } from '../dual/Mixer';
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

/** A tile over this screen's player: who, and the two things to do with it. */
const PhoneTileRow: React.FC<{ tile: PhoneTile }> = ({ tile }) => {
  const t = useT();
  const promote = usePhoneTiles((s) => s.promote);
  const remove = usePhoneTiles((s) => s.remove);
  const name = tile.stream.user_name || tile.stream.user_login;
  return (
    <div className="flex items-center gap-3 w-full px-1 py-2">
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-textPrimary truncate">{name}</span>
        <span className="block text-[12.5px] leading-snug text-textSecondary">
          {tile.url ? t('m-cast-sheet-tile-small-muted') : t('m-cast-sheet-tile-starting')}
        </span>
      </span>
      <button
        onClick={() => void promote(tile.key).catch((e) => Logger.warn('[PhoneTiles] promote:', e))}
        disabled={!tile.url}
        aria-label={t('m-cast-sheet-tile-make-main-aria', { name })}
        className="h-10 shrink-0 rounded-full bg-white/10 px-3 text-[13px] font-semibold text-textPrimary active:bg-white/20 disabled:opacity-40"
      >
        {t('multi-nook-cell-make-main')}
      </button>
      <button
        onClick={() => void remove(tile.key)}
        aria-label={t('m-cast-sheet-tile-close', { name })}
        className="w-10 h-10 shrink-0 rounded-full bg-white/10 text-textPrimary active:bg-white/20 flex items-center justify-center"
      >
        <X size={18} />
      </button>
    </div>
  );
};

export const CastSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  /** Whether the stream on screen is one a TV can fetch (Twitch, Kick). */
  castable: boolean;
  /** The stream on screen, so it can be put on the other screen. */
  stream?: TwitchStream | null;
}> = ({ open, onClose, castable, stream = null }) => {
  const t = useT();
  const cast = useCastState();
  const tv = useTvScreenState();
  // A dual-screen handheld's other screen, not a TV. Where the build does not
  // offer Cast and mirroring, that screen is all this sheet has to show.
  const secondScreen = !!tv.display?.companion;
  const tvOffered = cast.offered;
  const [mirrorHint, setMirrorHint] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const phoneTiles = usePhoneTiles((s) => s.tiles);
  const phoneError = usePhoneTiles((s) => s.error);
  // The stream on screen can also sit in a tile over THIS screen's player.
  const canTileHere =
    isTilable(stream) &&
    phoneTiles.length < MAX_PHONE_TILES &&
    !phoneTiles.some(
      (tile) => streamProvider(tile.stream) === streamProvider(stream) && tile.stream.user_login === stream.user_login,
    );

  // The stream on screen can join the other screen when it is a Twitch or Kick one
  // (the platforms the relay serves), is not there already, and there is room.
  const provider = streamProvider(stream);
  const onTiles = !!stream && tv.tiles.some((tile) => tile.provider === provider && tile.login === stream.user_login);
  const canAdd =
    secondScreen && !!stream && (provider === 'twitch' || provider === 'kick') && !onTiles && tv.tiles.length < MAX_TV_TILES;
  const addCurrent = () => {
    if (!stream) return;
    setAddError(null);
    addTvTile({ provider, login: stream.user_login, title: stream.user_name, watchUrl: stream.watch_url })
      // A move: this screen lets go only once the other one has taken it.
      .then(() => {
        close();
        return useAppStore.getState().stopStream();
      })
      .catch((e) => {
        Logger.warn('[TvScreen] add:', e);
        setAddError(typeof e === 'string' ? e : t('m-cast-sheet-add-error'));
      });
  };

  const close = () => {
    setMirrorHint(false);
    setAddError(null);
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
    <MobileSheet open={open} onClose={close} title={tvOffered ? t('m-cast-sheet-title') : t('m-cast-sheet-multi-view')}>
      <div className="flex flex-col gap-1 pb-2">
        {tvOffered && cast.available && castable && (
          <Row
            icon={<Television size={20} weight="fill" />}
            title={t('m-cast-sheet-cast')}
            detail={t('m-cast-sheet-cast-detail')}
            onPress={startCast}
          />
        )}
        {phoneTiles.map((tile) => (
          <PhoneTileRow key={tile.key} tile={tile} />
        ))}
        {canTileHere && (
          <Row
            icon={<Plus size={20} weight="bold" />}
            title={stream?.user_name ? t('m-cast-sheet-keep-in-tile', { name: stream.user_name }) : t('m-cast-sheet-keep-this-in-tile')}
            detail={
              phoneTiles.length > 0
                ? t('m-cast-sheet-keep-detail-more', { max: MAX_PHONE_TILES })
                : t('m-cast-sheet-keep-detail-first')
            }
            onPress={() => {
              void usePhoneTiles.getState().add(stream);
              close();
            }}
          />
        )}
        {phoneError && <p className="px-1 text-[12.5px] text-error leading-snug">{phoneError}</p>}
        {phoneTiles.length > 1 && (
          <Row
            icon={<X size={20} />}
            title={t('m-cast-sheet-close-tiles')}
            detail={t('m-cast-sheet-close-tiles-detail')}
            onPress={() => {
              close();
              void usePhoneTiles.getState().clear();
            }}
          />
        )}
        {secondScreen && (tv.tiles.length > 0 || tv.active) && (
          <div className="px-1 py-1">
            <Mixer />
          </div>
        )}
        {secondScreen &&
          tv.tiles.map((tile) => (
            <Row
              key={tile.id}
              icon={<X size={20} />}
              title={t('m-cast-sheet-take-off', { name: tile.title || tile.login })}
              detail={tile.error ?? t('m-cast-sheet-take-off-detail')}
              onPress={() => void removeTvTile(tile.id).catch((e) => Logger.warn('[TvScreen] remove:', e))}
            />
          ))}
        {secondScreen && (
          <Row
            icon={<ChatCircle size={20} weight="fill" />}
            title={tv.chat ? t('m-cast-sheet-chat-close') : t('m-cast-sheet-chat-open')}
            detail={tv.chat ? t('m-cast-sheet-chat-close-detail') : t('m-cast-sheet-chat-open-detail')}
            onPress={() => {
              close();
              void setTvChat(!tv.chat).catch((e) => Logger.warn('[TvScreen] chat:', e));
            }}
          />
        )}
        {canAdd && (
          <Row
            icon={<Plus size={20} weight="bold" />}
            title={stream?.user_name ? t('m-cast-sheet-move', { name: stream.user_name }) : t('m-cast-sheet-move-this')}
            detail={
              tv.tiles.length > 0
                ? t('m-cast-sheet-move-detail-more', { max: MAX_TV_TILES })
                : t('m-cast-sheet-move-detail-first')
            }
            onPress={addCurrent}
          />
        )}
        {addError && <p className="px-1 text-[12.5px] text-error leading-snug">{addError}</p>}
        {secondScreen && tv.tiles.length > 1 && (
          <Row
            icon={<X size={20} />}
            title={t('m-cast-sheet-clear')}
            detail={t('m-cast-sheet-clear-detail')}
            onPress={() => {
              close();
              void clearTvTiles().catch((e) => Logger.warn('[TvScreen] clear:', e));
            }}
          />
        )}
        {tv.display && !tv.enabled && !tv.chat && tv.tiles.length === 0 && (
          <Row
            icon={<Screencast size={20} weight="fill" />}
            title={secondScreen ? t('m-cast-sheet-fill-other') : t('m-cast-sheet-fill', { name: tv.display.name })}
            detail={
              secondScreen
                ? t('m-cast-sheet-fill-other-detail')
                : t('m-cast-sheet-fill-detail')
            }
            onPress={() => {
              close();
              void setTvScreenEnabled(true).catch((e) => Logger.warn('[TvScreen] on:', e));
            }}
          />
        )}
        {secondScreen && tv.enabled && !tv.chat && tv.tiles.length === 0 && (
          <Row
            icon={<Screencast size={20} weight="fill" />}
            title={t('m-cast-sheet-show-here')}
            detail={t('m-cast-sheet-show-here-detail')}
            onPress={() => {
              close();
              void setTvScreenEnabled(false).catch((e) => Logger.warn('[TvScreen] off:', e));
            }}
          />
        )}
        {tvOffered && (
        <Row
          icon={<Screencast size={20} weight="fill" />}
          title={t('m-cast-sheet-mirror')}
          detail={t('m-cast-sheet-mirror-detail')}
          onPress={startMirror}
        />
        )}
        {mirrorHint && (
          <p className="px-1 pt-1 text-[12.5px] text-textSecondary leading-snug">
            {t('m-cast-sheet-mirror-hint')}
          </p>
        )}
        {tvOffered && !cast.available && (
          <p className="px-1 pt-1 text-[12.5px] text-textMuted leading-snug">
            {t('m-cast-sheet-no-play-services')}
          </p>
        )}
        {tvOffered && cast.available && !castable && (
          <p className="px-1 pt-1 text-[12.5px] text-textMuted leading-snug">
            {t('m-cast-sheet-not-castable')}
          </p>
        )}
      </div>
    </MobileSheet>
  );
};
