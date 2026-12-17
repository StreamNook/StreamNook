import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { BreakableName } from './BreakableName';
import { Tooltip } from '../ui/Tooltip';

export type CollectionTileState = 'owned' | 'available' | 'coming-soon' | 'locked' | 'default';

/** One square tile in the Twitch Badges and Emotes grids. Accepts the image
 *  as a slot so Badges keeps `SharpBadgeImg` and Emotes draws its CDN image. */
export const CollectionTile = ({
  tooltip,
  title,
  image,
  state,
  onClick,
}: {
  tooltip: string;
  title: string;
  image: ReactNode;
  state: CollectionTileState;
  onClick?: () => void;
}) => {
  const hasCollected = state === 'owned';
  const isAvailable = state === 'available';
  const isComingSoon = state === 'coming-soon';
  const isLocked = state === 'locked';

  return (
    <Tooltip content={tooltip} side="bottom">
      <button
        // glass-exempt: a collection tile in the overlay's solid grid; its gradient is the fill.
        onClick={onClick}
        className={`flex flex-col items-center gap-2 p-3 transition-all duration-300 group relative ${
          hasCollected
            ? 'rounded-xl bg-gradient-to-br from-[#d4a84b]/15 to-[#b8860b]/5 border border-[#d4a84b]/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_4px_20px_rgba(212,168,75,0.15)] backdrop-blur-md hover:bg-[#d4a84b]/20 hover:border-[#d4a84b]/50'
            : isAvailable
              ? 'rounded-lg hover:bg-white/5 ring-2 ring-green-500/50'
              : isComingSoon
                ? 'rounded-lg hover:bg-white/5 ring-2 ring-blue-500/50'
                : isLocked
                  ? 'rounded-lg hover:bg-white/5 opacity-60 hover:opacity-85'
                  : 'rounded-lg hover:bg-white/5'
        }`}
      >
        <div
          className={`w-18 h-18 flex items-center justify-center bg-transparent group-hover:scale-110 transition-transform duration-300 relative ${
            hasCollected
              ? 'drop-shadow-[0_0_15px_rgba(212,168,75,0.4)]'
              : isAvailable
                ? 'drop-shadow-[0_0_15px_rgba(34,197,94,0.4)]'
                : isComingSoon
                  ? 'drop-shadow-[0_0_15px_rgba(59,130,246,0.4)]'
                  : ''
          }`}
        >
          {image}
        </div>
        {hasCollected && (
          <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center bg-glass-ink/40 backdrop-blur-md border border-[#d4a84b]/60 shadow-[0_0_15px_rgba(212,168,75,0.4)] overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-[#d4a84b]/30 to-transparent pointer-events-none" />
            <Check size={13} className="text-[#f0d78c] drop-shadow-[0_0_3px_rgba(212,168,75,0.8)] z-10" strokeWidth={2.5} />
          </div>
        )}
        {!hasCollected && isAvailable && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse sn-decor"></span>
        )}
        {!hasCollected && isComingSoon && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-blue-500 rounded-full animate-pulse sn-decor"></span>
        )}
        <span
          className={`w-full text-xs text-center line-clamp-2 [overflow-wrap:anywhere] transition-all duration-300 font-medium ${
            hasCollected
              ? 'text-[#f0d78c] drop-shadow-[0_0_8px_rgba(212,168,75,0.3)]'
              : 'text-textSecondary group-hover:text-textPrimary'
          }`}
        >
          <BreakableName name={title} />
        </span>
      </button>
    </Tooltip>
  );
};
