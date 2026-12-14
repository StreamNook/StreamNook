// Platform capability map. For SHARED services/stores that both shells import.
// Tree-level desktop-vs-mobile selection happens once in main.tsx (lazy route
// split); components inside either tree should NOT consult this map, because
// they only ever run on their own platform.
import { IS_MOBILE } from './utils/platform';

export const features = Object.freeze({
  /** Popout windows, tray, window sizing/fullscreen orchestration. */
  multiWindow: !IS_MOBILE,
  /** convertFileSrc + the local asset cache (services/asset_cache_queue.rs).
   *  If emotes ever render blank on Android, flip this first: consumers prefer
   *  `localUrl` over the CDN `url`, so a local URL that does not resolve fails
   *  to a broken image rather than falling back. */
  assetDiskCache: true,
  /** Per-row backdrop-filter atmosphere frost in chat (GPU-heavy on phones). */
  richAtmospheres: !IS_MOBILE,
  discordRpc: !IS_MOBILE,
  plugins: !IS_MOBILE,
  modTools: !IS_MOBILE,
});
