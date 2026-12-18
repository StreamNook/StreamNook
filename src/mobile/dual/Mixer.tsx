// Every stream's sound in one place, both screens: a mute button and a slider
// each, and one button for all of them. Streams are independent, so any number
// of them can be heard at once.
import React, { useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { usemultiNookStore } from '../../stores/multiNookStore';
import { Logger } from '../../utils/logger';
import { setTvAudio, useTvScreenState } from '../cast/tvScreenState';
import { getLiveVideo, toggleLiveMute, useLiveVideoMuted } from '../player/liveVideo';

// A range input jumps to the finger the moment it lands, so scrolling a menu
// from on top of one changed that volume. A touch is held until it shows what it
// is: sideways or a tap sets the volume, up and down leaves it alone.
const VolumeSlider: React.FC<{ label: string; value: number; onChange: (value: number) => void }> = ({
  label,
  value,
  onChange,
}) => {
  const [draft, setDraft] = useState<number | null>(null);
  const touch = useRef<{ x: number; y: number; value: number | null } | null>(null);
  const moved = (e: React.PointerEvent) => {
    const t = touch.current!;
    return { dx: Math.abs(e.clientX - t.x), dy: Math.abs(e.clientY - t.y) };
  };
  const end = (apply: boolean) => {
    const held = touch.current?.value;
    touch.current = null;
    setDraft(null);
    if (apply && held != null) onChange(held);
  };
  return (
    <input
      type="range"
      min={0}
      max={1}
      step={0.05}
      value={draft ?? value}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') touch.current = { x: e.clientX, y: e.clientY, value: null };
      }}
      onPointerMove={(e) => {
        if (!touch.current) return;
        const { dx, dy } = moved(e);
        if (dx > 8 && dx > dy) end(true);
      }}
      onPointerUp={(e) => {
        if (!touch.current) return;
        const { dx, dy } = moved(e);
        end(!(dy > 8 && dy > dx));
      }}
      // The browser took the touch to scroll with.
      onPointerCancel={() => end(false)}
      onChange={(e) => {
        const next = Number(e.target.value);
        if (!touch.current) return onChange(next);
        touch.current.value = next;
        setDraft(next);
      }}
      className="w-full touch-pan-y accent-accent"
      aria-label={label}
    />
  );
};

const Row: React.FC<{
  name: string;
  volume: number;
  muted: boolean;
  onMute: (muted: boolean) => void;
  onVolume: (volume: number) => void;
}> = ({ name, volume, muted, onMute, onVolume }) => {
  const t = useT();
  return (
  <div className="flex items-center gap-2 py-1">
    <button
      aria-label={muted ? t('m-mixer-unmute-name', { name }) : t('m-mixer-mute-name', { name })}
      onClick={() => onMute(!muted)}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${muted ? 'text-error' : 'text-textPrimary'}`}
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </button>
    <div className="min-w-0 flex-1">
      <div className="truncate text-[12px] text-textSecondary">{name}</div>
      <VolumeSlider label={t('m-mixer-volume-name', { name })} value={volume} onChange={onVolume} />
    </div>
  </div>
  );
};

const HEADING_CLASS = 'mt-1 text-[11px] font-semibold uppercase tracking-wider text-textMuted';

export const Mixer: React.FC = () => {
  const t = useT();
  const nook = usemultiNookStore((s) => s.isMultiNookActive);
  const slots = usemultiNookStore((s) => s.slots);
  const isAllMuted = usemultiNookStore((s) => s.isAllMuted);
  const updateSlot = usemultiNookStore((s) => s.updateSlot);
  const setAllMuted = usemultiNookStore((s) => s.setAllMuted);
  const tv = useTvScreenState();
  // The one stream playing on this screen outside the grid, once another has
  // been moved to the other screen.
  const soloUrl = useAppStore((s) => s.streamUrl);
  const soloName = useAppStore((s) => s.currentStream?.user_name);
  const soloMuted = useLiveVideoMuted();
  const [soloLevel, setSoloLevel] = useState(() => getLiveVideo()?.volume ?? 1);
  const solo = !nook && !!soloUrl && !tv.active;
  const setSoloVolume = (volume: number) => {
    const video = getLiveVideo();
    if (!video) return;
    video.volume = volume;
    setSoloLevel(volume);
    if (soloMuted && volume > 0) toggleLiveMute();
  };

  const top = nook ? slots : [];
  // The other screen's streams: its own tiles, or this page's one stream while
  // it is playing over there. Nothing is listed while no screen is there (the
  // second screen switched off, or a TV gone): those streams stay parked.
  const bottom = !tv.display
    ? []
    : tv.tiles.length
    ? tv.tiles.map((tile) => ({ id: tile.id, name: tile.title || tile.login, volume: tile.volume, muted: tile.muted }))
    : tv.active
      ? [{ id: 'solo', name: t('m-mixer-main-stream'), volume: tv.soloVolume, muted: tv.soloMuted }]
      : [];

  const send = (id: string, volume: number, muted: boolean) =>
    void setTvAudio(id, volume, muted).catch((e) => Logger.warn('[TvScreen] audio:', e));

  const topSilent = top.every((s) => s.muted || isAllMuted) && (!solo || soloMuted);
  const allSilent = topSilent && bottom.every((t) => t.muted);

  // Unmuting one grid stream while everything is muted lifts mute-all and
  // leaves the others muted, so only the one you touched is heard.
  const setSlotMuted = (id: string, muted: boolean) => {
    if (!muted && isAllMuted) {
      for (const s of slots) if (s.id !== id) updateSlot(s.id, { muted: true, heldMuted: true });
      setAllMuted(false);
    }
    updateSlot(id, { muted, heldMuted: muted });
  };

  const muteEverything = () => {
    const muted = !allSilent;
    if (top.length) {
      setAllMuted(muted);
      if (!muted) for (const s of top) updateSlot(s.id, { muted: false, heldMuted: false });
    }
    if (solo && soloMuted !== muted) toggleLiveMute();
    for (const t of bottom) send(t.id, t.volume, muted);
  };

  if (!top.length && !solo && !bottom.length) {
    return <p className="py-2 text-[12px] text-textSecondary">{t('m-mixer-empty')}</p>;
  }

  return (
    <>
      <button
        onClick={muteEverything}
        className="mb-1 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-surface text-[13px] font-semibold text-textPrimary"
      >
        {allSilent ? <VolumeX size={16} /> : <Volume2 size={16} />}
        {allSilent ? t('m-mixer-unmute-all') : t('m-mixer-mute-all')}
      </button>
      {(top.length > 0 || solo) && bottom.length > 0 && <div className={HEADING_CLASS}>{t('m-mixer-top-screen')}</div>}
      {solo && (
        <Row
          name={soloName || t('m-mixer-this-screen')}
          volume={soloLevel}
          muted={soloMuted}
          onMute={() => toggleLiveMute()}
          onVolume={setSoloVolume}
        />
      )}
      {top.map((s) => {
        const muted = s.muted || isAllMuted;
        return (
          <Row
            key={s.id}
            name={s.channelName || s.channelLogin}
            volume={s.volume}
            muted={muted}
            onMute={(m) => setSlotMuted(s.id, m)}
            onVolume={(volume) => {
              updateSlot(s.id, { volume });
              if (muted && volume > 0) setSlotMuted(s.id, false);
            }}
          />
        );
      })}
      {bottom.length > 0 && <div className={HEADING_CLASS}>{t('m-mixer-bottom-screen')}</div>}
      {bottom.map((t) => (
        <Row
          key={t.id}
          name={t.name}
          volume={t.volume}
          muted={t.muted}
          onMute={(muted) => send(t.id, t.volume, muted)}
          onVolume={(volume) => send(t.id, volume, volume > 0 ? false : t.muted)}
        />
      ))}
    </>
  );
};
