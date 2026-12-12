// A Twitch badge image that switches to Penrose's sharp copy once Rust has it on
// disk. It draws Twitch's own image first and never puts the CDN URL in `src`: the
// sharp file is fetched by Rust (cache_streamnook_art) and drawn only from the disk
// copy, so a blocked or slow CDN can never leave a tile blank.
import { useState, useSyncExternalStore } from 'react';
import type { BadgeArt } from '../../services/badgeStanding';
import {
  forgetStreamnookArtCopy,
  requestStreamnookArt,
  streamnookArtCopyOf,
  subscribeStreamnookArt,
} from '../../services/streamnookArt';
import { pickSharp } from './sharpPick';
import { IMG_DECODING } from '../../utils/platform';

/** Disk copies that failed to load this session, by `failedKey` of the `src`
 *  tried. A copy in here is never drawn again, so an error can never loop. */
export const _failedSharpCopies = new Set<string>();

export function failedKey(drawn: string): string {
  return drawn;
}

/** Never the CDN URL itself. */
export function sharpSrc(twitch: string, picked: string | null, copy: string | null, failed: ReadonlySet<string>): string {
  if (!picked || !copy || failed.has(failedKey(copy))) return twitch;
  return copy;
}

/** Handed to the Twitch image's own load and error events, so a lazy tile off screen asks Rust for nothing. */
export function sharpRequestFor(
  drawn: string,
  src: string,
  picked: string | null,
  copy: string | null,
): (() => void) | undefined {
  return drawn === src && picked && !copy ? () => requestStreamnookArt(picked) : undefined;
}

/** The first tile to see a disk copy fail asks Rust to forget it, so the next session downloads the art again. */
export function sharpCopyFailed(drawn: string, picked: string): void {
  const key = failedKey(drawn);
  if (_failedSharpCopies.has(key)) return;
  _failedSharpCopies.add(key);
  forgetStreamnookArtCopy(picked);
}

export interface SharpBadgeImgProps {
  src: string;
  /** Used only when `art.i` is exactly `src`. */
  art?: BadgeArt | null;
  cssPx: number;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  draggable?: boolean;
}

export function SharpBadgeImg({ src, art, cssPx, alt, className, loading, decoding, draggable }: SharpBadgeImgProps) {
  const [, setFailures] = useState(0);
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const picked = pickSharp(cssPx, dpr, src, art);
  // Re-renders only when this tile's own disk copy changes. A server render
  // reads the same copy, so the first paint matches what the client draws.
  const read = () => (picked ? streamnookArtCopyOf(picked) : null);
  const copy = useSyncExternalStore(subscribeStreamnookArt, read, read);

  const drawn = sharpSrc(src, picked, copy, _failedSharpCopies);
  const ask = sharpRequestFor(drawn, src, picked, copy);
  const onError =
    drawn === src || !picked
      ? ask
      : () => {
          sharpCopyFailed(drawn, picked);
          setFailures((n) => n + 1);
        };

  return (
    <img
      src={drawn}
      alt={alt}
      className={className}
      loading={loading}
      decoding={decoding === 'async' ? IMG_DECODING : decoding}
      draggable={draggable}
      onLoad={ask}
      onError={onError}
    />
  );
}
