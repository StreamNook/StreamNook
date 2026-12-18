// The tiles over the left edge of the main player: up to three more live
// streams, small and muted. A tap trades places with the main stream (chat and
// sound follow it); the corner cross takes a tile away.
import React, { useRef } from 'react';
import { X } from 'phosphor-react';
import { useT } from '../../i18n';
import { usePhoneTiles, type PhoneTile } from './phoneTilesStore';
import { useTileHls } from './useTileHls';

const Tile: React.FC<{ tile: PhoneTile }> = ({ tile }) => {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const remove = usePhoneTiles((s) => s.remove);
  const promote = usePhoneTiles((s) => s.promote);
  useTileHls(videoRef, tile.url);
  const name = tile.stream.user_name || tile.stream.user_login;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t('m-phone-tile-watch', { name })}
      onClick={() => void promote(tile.key)}
      className="relative aspect-video w-full overflow-hidden rounded-md bg-black ring-1 ring-white/40 shadow-lg"
    >
      <video ref={videoRef} muted playsInline autoPlay className="w-full h-full object-contain pointer-events-none" />
      {!tile.url && (
        <div className="absolute inset-0 flex items-center justify-center text-[10px] text-white/70">{t('m-cast-sheet-tile-starting')}</div>
      )}
      {/* glass-exempt: a label over the picture */}
      <span className="absolute left-0 bottom-0 max-w-full truncate bg-black/60 px-1 text-[10px] leading-4 text-white">
        {name}
      </span>
      {/* glass-exempt: a button over the picture */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          void remove(tile.key);
        }}
        aria-label={t('m-cast-sheet-tile-close', { name })}
        className="absolute right-0 top-0 flex h-6 w-6 items-center justify-center bg-black/60 text-white"
      >
        <X size={12} weight="bold" />
      </button>
    </div>
  );
};

export const PhoneTileStrip: React.FC = () => {
  const tiles = usePhoneTiles((s) => s.tiles);
  if (tiles.length === 0) return null;
  return (
    // The band takes drags and taps of its own (the layer drag, the controls);
    // the strip is its own thing and keeps them to itself.
    <div
      className="absolute left-2 top-1/2 z-20 flex w-[24%] max-w-[150px] -translate-y-1/2 flex-col gap-1.5"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ touchAction: 'manipulation' }}
    >
      {tiles.map((t) => (
        <Tile key={t.key} tile={t} />
      ))}
    </div>
  );
};
