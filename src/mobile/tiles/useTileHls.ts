// A small muted hls.js player for a tile. Deliberately not useMobileHlsEngine:
// that one is the MAIN player's (the earning gate, link adaptation, the latency
// governor, the active video). A tile reports nothing and never makes sound, so
// all it needs is to play the relay's playlist and mend itself when it stalls.
import { useEffect, type RefObject } from 'react';
import Hls from 'hls.js';
import { Logger } from '../../utils/logger';

/** How many times a failing tile is rebuilt before it is left alone. */
const MAX_REBUILDS = 3;

export function useTileHls(videoRef: RefObject<HTMLVideoElement | null>, url: string | null): void {
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;
    let hls: Hls | null = null;
    let rebuilds = 0;
    let rebuildTimer: ReturnType<typeof setTimeout> | undefined;
    let destroyed = false;

    video.muted = true;
    // The relay tags a tile's URL when it serves the LL-HLS origin; hls.js has
    // to be told at construction (the desktop tile does the same).
    const lowLatency = url.includes('&ll=1');

    const build = () => {
      if (destroyed) return;
      hls?.destroy();
      if (!Hls.isSupported()) {
        video.src = url;
        void video.play().catch(() => {});
        return;
      }
      const h = new Hls({
        lowLatencyMode: lowLatency,
        // A tile is a thumbnail: keep little, stay near live.
        maxBufferLength: 6,
        backBufferLength: 4,
        liveSyncDurationCount: 3,
        enableWorker: true,
      });
      hls = h;
      h.on(Hls.Events.MANIFEST_PARSED, () => {
        rebuilds = 0;
        void video.play().catch(() => {});
      });
      h.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          h.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          h.recoverMediaError();
        } else if (rebuilds < MAX_REBUILDS) {
          rebuilds += 1;
          Logger.warn(`[PhoneTiles] rebuilding tile player (${rebuilds})`);
          rebuildTimer = setTimeout(build, 1000 * rebuilds);
        }
      });
      h.loadSource(url);
      h.attachMedia(video);
    };
    build();

    return () => {
      destroyed = true;
      if (rebuildTimer) clearTimeout(rebuildTimer);
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [videoRef, url]);
}
