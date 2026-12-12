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
  const promote = usePhoneTiles((s) => s.promote);
  const remove = usePhoneTiles((s) => s.remove);
  const name = tile.stream.user_name || tile.stream.user_login;
  return (
    <div className="flex items-center gap-3 w-full px-1 py-2">
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-textPrimary truncate">{name}</span>
        <span className="block text-[12.5px] leading-snug text-textSecondary">
          {tile.url ? 'Small and muted over the main stream' : 'Starting…'}
        </span>
      </span>
      <button
        onClick={() => void promote(tile.key).catch((e) => Logger.warn('[PhoneTiles] promote:', e))}
        disabled={!tile.url}
        aria-label={`Make ${name} the main stream`}
        className="h-10 shrink-0 rounded-full bg-white/10 px-3 text-[13px] font-semibold text-textPrimary active:bg-white/20 disabled:opacity-40"
      >
        Make main
      </button>
      <button
        onClick={() => void remove(tile.key)}
        aria-label={`Close ${name}`}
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
      (t) => streamProvider(t.stream) === streamProvider(stream) && t.stream.user_login === stream.user_login,
    );

  // The stream on screen can join the other screen when it is a Twitch or Kick one
  // (the platforms the relay serves), is not there already, and there is room.
  const provider = streamProvider(stream);
  const onTiles = !!stream && tv.tiles.some((t) => t.provider === provider && t.login === stream.user_login);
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
        setAddError(typeof e === 'string' ? e : "Couldn't put that stream on the other screen.");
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
    <MobileSheet open={open} onClose={close} title={tvOffered ? 'Watch on a TV' : 'Multi-view'}>
      <div className="flex flex-col gap-1 pb-2">
        {tvOffered && cast.available && castable && (
          <Row
            icon={<Television size={20} weight="fill" />}
            title="Cast"
            detail="Plays on a TV or speaker with Google Cast. Your phone is the remote."
            onPress={startCast}
          />
        )}
        {phoneTiles.map((t) => (
          <PhoneTileRow key={t.key} tile={t} />
        ))}
        {canTileHere && (
          <Row
            icon={<Plus size={20} weight="bold" />}
            title={`Keep ${stream?.user_name ?? 'this stream'} in a tile`}
            detail={
              phoneTiles.length > 0
                ? `Plays small over the main stream. Up to ${MAX_PHONE_TILES} tiles.`
                : 'Plays small over the main stream. Switch channels, then add more: up to 4 streams on screen.'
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
            title="Close all tiles"
            detail="Keeps only the main stream on this screen."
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
          tv.tiles.map((t) => (
            <Row
              key={t.id}
              icon={<X size={20} />}
              title={`Take ${t.title || t.login} off the other screen`}
              detail={t.error ?? 'Tap that screen for its own controls.'}
              onPress={() => void removeTvTile(t.id).catch((e) => Logger.warn('[TvScreen] remove:', e))}
            />
          ))}
        {secondScreen && (
          <Row
            icon={<ChatCircle size={20} weight="fill" />}
            title={tv.chat ? 'Close the chat on the other screen' : 'Chat on the other screen'}
            detail={tv.chat ? 'Frees it for streams again.' : 'Shows only chat there, in place of any streams.'}
            onPress={() => {
              close();
              void setTvChat(!tv.chat).catch((e) => Logger.warn('[TvScreen] chat:', e));
            }}
          />
        )}
        {canAdd && (
          <Row
            icon={<Plus size={20} weight="bold" />}
            title={`Move ${stream?.user_name ?? 'this stream'} to the other screen`}
            detail={
              tv.tiles.length > 0
                ? `Plays beside the others, and stops here. Up to ${MAX_TV_TILES}.`
                : 'Stops here and plays there. Open another stream to watch both.'
            }
            onPress={addCurrent}
          />
        )}
        {addError && <p className="px-1 text-[12.5px] text-error leading-snug">{addError}</p>}
        {secondScreen && tv.tiles.length > 1 && (
          <Row
            icon={<X size={20} />}
            title="Clear the other screen"
            detail="Takes every stream off it."
            onPress={() => {
              close();
              void clearTvTiles().catch((e) => Logger.warn('[TvScreen] clear:', e));
            }}
          />
        )}
        {tv.display && !tv.enabled && !tv.chat && tv.tiles.length === 0 && (
          <Row
            icon={<Screencast size={20} weight="fill" />}
            title={secondScreen ? 'Fill the other screen' : `Fill ${tv.display.name}`}
            detail={
              secondScreen
                ? 'Plays the stream full-screen on your other screen. This screen keeps chat.'
                : "Plays the stream full-screen on the TV you're mirroring to. Your phone keeps chat."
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
            title="Show it here instead"
            detail="Brings the stream back to this screen."
            onPress={() => {
              close();
              void setTvScreenEnabled(false).catch((e) => Logger.warn('[TvScreen] off:', e));
            }}
          />
        )}
        {tvOffered && (
        <Row
          icon={<Screencast size={20} weight="fill" />}
          title="Mirror screen"
          detail="Shows your phone screen on any TV with screen mirroring."
          onPress={startMirror}
        />
        )}
        {mirrorHint && (
          <p className="px-1 pt-1 text-[12.5px] text-textSecondary leading-snug">
            This phone doesn&apos;t have a shortcut to mirroring. Swipe down from the top of the screen and look for
            Screen cast, Smart View or Screen mirroring in quick settings.
          </p>
        )}
        {tvOffered && !cast.available && (
          <p className="px-1 pt-1 text-[12.5px] text-textMuted leading-snug">
            Cast needs Google Play services, which this phone doesn&apos;t have. Mirroring still works.
          </p>
        )}
        {tvOffered && cast.available && !castable && (
          <p className="px-1 pt-1 text-[12.5px] text-textMuted leading-snug">
            Cast works with Twitch and Kick streams. Mirror your screen to watch this one on a TV.
          </p>
        )}
      </div>
    </MobileSheet>
  );
};
