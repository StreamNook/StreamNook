import { useId, useState } from 'react';
import { IMG_DECODING } from '../../utils/platform';
import { twitchChestImageUrl, type ChestKind } from '../chat/chestReelMath';

export interface EmoteChestGlyphProps {
  size?: number;
  className?: string;
  variant?: 'mono' | 'rich' | 'artwork';
  chestKind?: ChestKind;
  open?: boolean;
  active?: boolean;
}

// Emote Chest icon & official Twitch 3D Emote Chest artwork.
// - `mono` (default): crisp currentColor geometric chamfered vault mark readable from 11px to 48px.
// - `rich`: metallic obsidian & prismatic-core SVG emblem (also used as zero-glitch offline fallback).
// - `artwork`: official Twitch high-res 3D Emote Chest PNG optically cropped & centered to fill `size`,
//   falling back cleanly to `rich` if the CDN asset cannot load.
export function EmoteChestGlyph({
  size = 16,
  className = '',
  variant = 'mono',
  chestKind = 'paid',
  open = false,
  active = false,
}: EmoteChestGlyphProps) {
  const uid = useId();
  const [imgFailed, setImgFailed] = useState(false);

  if (variant === 'artwork' && !imgFailed) {
    const src = twitchChestImageUrl(chestKind, open);
    // Official closed PNGs (240x240) have opaque chest in (66,95)-(172,191); open PNG (260x260) in (45,31)-(225,230).
    // Optical crop centers the chest with crisp breathing room inside the exact `size x size` frame.
    const imgTransform = open
      ? 'scale(1.22) translate(-1.8%, -0.2%)'
      : 'scale(1.94) translate(0.4%, -9.6%)';

    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
        data-chest-glyph-variant="artwork"
      >
        <img
          src={src}
          alt=""
          draggable={false}
          decoding={IMG_DECODING}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full select-none object-contain"
          style={{
            transform: imgTransform,
            filter: active
              ? 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.36))'
              : 'drop-shadow(0 1px 4px rgba(0, 0, 0, 0.28))',
          }}
        />
      </span>
    );
  }

  if (variant === 'rich' || (variant === 'artwork' && imgFailed)) {
    const lidGrad = `${uid}-lid`;
    const crownGrad = `${uid}-crown`;
    const bodyGrad = `${uid}-body`;
    const ribGrad = `${uid}-rib`;
    const seamGrad = `${uid}-seam`;
    const gemGrad = `${uid}-gem`;
    const haloGrad = `${uid}-halo`;
    const bevelGrad = `${uid}-bevel`;

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        className={className}
        aria-hidden="true"
        data-chest-glyph-variant="rich"
      >
        <defs>
          <radialGradient id={haloGrad} cx="50%" cy="46%" r="48%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={active ? '0.68' : '0.32'} />
            <stop offset="38%" stopColor={active ? '#FFC46B' : '#7FE7FF'} stopOpacity={active ? '0.4' : '0.2'} />
            <stop offset="68%" stopColor={active ? '#FF7AD9' : '#B79CFF'} stopOpacity={active ? '0.18' : '0.08'} />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={crownGrad} x1="0" y1="0" x2="0.15" y2="1">
            <stop offset="0%" stopColor="#464652" />
            <stop offset="52%" stopColor="#2A2A32" />
            <stop offset="100%" stopColor="#1B1B21" />
          </linearGradient>

          <linearGradient id={lidGrad} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#32323B" />
            <stop offset="48%" stopColor="#1F1F25" />
            <stop offset="100%" stopColor="#141418" />
          </linearGradient>

          <linearGradient id={bodyGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#26262D" />
            <stop offset="55%" stopColor="#17171C" />
            <stop offset="100%" stopColor="#0F0F13" />
          </linearGradient>

          <linearGradient id={ribGrad} x1="0" y1="0" x2="0" y2="1">
            {active ? (
              <>
                <stop offset="0%" stopColor="#FFF0C4" />
                <stop offset="42%" stopColor="#E4B865" />
                <stop offset="100%" stopColor="#8E6728" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#E4E4EC" />
                <stop offset="45%" stopColor="#9A9AA8" />
                <stop offset="100%" stopColor="#4C4C57" />
              </>
            )}
          </linearGradient>

          <linearGradient id={seamGrad} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#7FE7FF" stopOpacity="0.15" />
            <stop offset="22%" stopColor="#7FE7FF" stopOpacity={active ? '0.95' : '0.78'} />
            <stop offset="44%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="56%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="78%" stopColor={active ? '#FFC46B' : '#FF7AD9'} stopOpacity={active ? '0.95' : '0.78'} />
            <stop offset="100%" stopColor={active ? '#FF7AD9' : '#B79CFF'} stopOpacity="0.15" />
          </linearGradient>

          <linearGradient id={gemGrad} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="32%" stopColor="#7FE7FF" />
            <stop offset="68%" stopColor={active ? '#FFC46B' : '#B79CFF'} />
            <stop offset="100%" stopColor="#FF7AD9" />
          </linearGradient>

          <linearGradient id={bevelGrad} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="32%" stopColor="#7FE7FF" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="68%" stopColor={active ? '#FFC46B' : '#FF7AD9'} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        <ellipse cx="24" cy="42.2" rx="16.5" ry="2.8" fill="rgba(0,0,0,0.42)" />
        <circle cx="24" cy="22" r="20" fill={`url(#${haloGrad})`} />

        <path
          d="M7.5 22.5 H40.5 V35.2 L36 39.8 H12 L7.5 35.2 Z"
          fill={`url(#${bodyGrad})`}
          stroke="#3E3E48"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M8.3 23.2 H13.2 V38.8 L12.3 39 L8.3 34.9 Z" fill="rgba(255,255,255,0.045)" />
        <path d="M39.7 23.2 H34.8 V38.8 L35.7 39 L39.7 34.9 Z" fill="rgba(0,0,0,0.28)" />

        <path
          d="M13 8.2 H35 L41.8 18.8 V22 H6.2 V18.8 Z"
          fill={`url(#${lidGrad})`}
          stroke="#4C4C58"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M13.6 9.1 H34.4 L39.2 16.6 H8.8 Z" fill={`url(#${crownGrad})`} />
        <path d="M7.1 17.5 H40.9 V21.2 H7.1 Z" fill="rgba(10,10,13,0.48)" />
        <path d="M13.8 9.1 H34.2" stroke={`url(#${bevelGrad})`} strokeWidth="1.35" strokeLinecap="round" />
        <path d="M9.6 16.8 H38.4" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" strokeLinecap="round" />

        <path d="M15.4 8.6 H18.2 L16.2 21.6 H13.1 Z" fill={`url(#${ribGrad})`} opacity="0.94" />
        <path d="M32.6 8.6 H29.8 L31.8 21.6 H34.9 Z" fill={`url(#${ribGrad})`} opacity="0.94" />
        <path d="M13.2 23.2 H16.1 V39.2 H13.2 Z" fill={`url(#${ribGrad})`} opacity="0.88" />
        <path d="M31.9 23.2 H34.8 V39.2 H31.9 Z" fill={`url(#${ribGrad})`} opacity="0.88" />

        <rect x="7" y="21.1" width="34" height="2.4" rx="1.2" fill={`url(#${seamGrad})`} />
        <rect x="13" y="21.7" width="22" height="1.15" rx="0.58" fill="#FFFFFF" opacity={active ? '0.96' : '0.82'} />

        <path
          d="M24 14.3 L31.6 22.3 L24 30.3 L16.4 22.3 Z"
          fill="#121216"
          stroke={`url(#${ribGrad})`}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M24 16.8 L29.2 22.3 L24 27.8 L18.8 22.3 Z" fill={`url(#${gemGrad})`} />
        <path d="M24 16.8 L29.2 22.3 L24 22.3 Z" fill="rgba(255,255,255,0.45)" />
        <path d="M24 16.8 L18.8 22.3 L24 22.3 Z" fill="rgba(255,255,255,0.78)" />
        <path d="M24 19.3 L25.2 22.3 L24 25.3 L22.8 22.3 Z" fill="#FFFFFF" />
        <path d="M21 22.3 L24 21.3 L27 22.3 L24 23.3 Z" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      data-chest-glyph-variant="mono"
    >
      <path d="M6.4 4.5 H17.6 L21 9.4 V16.9 L18.4 19.5 H5.6 L3 16.9 V9.4 Z" />
      <path d="M8.6 7.2 H15.4" strokeWidth={1.2} opacity={0.55} />
      <path d="M8.2 4.8 L7.4 10.6 M15.8 4.8 L16.6 10.6" strokeWidth={1.35} opacity={0.78} />
      <path d="M3.2 10.8 H8.9 M15.1 10.8 H20.8" />
      <path
        d="M12 7.7 L15.1 10.8 L12 13.9 L8.9 10.8 Z"
        fill="currentColor"
        fillOpacity={0.2}
        strokeWidth={1.55}
      />
      <path d="M12 9.4 L13.4 10.8 L12 12.2 L10.6 10.8 Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
