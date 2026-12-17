import type { ReactNode } from 'react';

/** One square tile in the phone Rewards grids (Badges and Emotes). */
export const MobileCollectionTile = ({
  image,
  title,
  word,
  wordClassName = 'text-textMuted',
  ringClassName = '',
  lit = true,
  onClick,
}: {
  image: ReactNode;
  title: string;
  word?: string;
  wordClassName?: string;
  ringClassName?: string;
  lit?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`glass-panel p-2 flex flex-col items-center gap-1.5 relative active:opacity-80 w-full h-full ${ringClassName}`}
  >
    {image}
    <span
      className={`w-full min-h-[28px] text-[11px] text-center line-clamp-2 leading-[14px] [overflow-wrap:anywhere] ${
        lit ? 'text-textPrimary' : 'text-textMuted'
      }`}
    >
      {title}
    </span>
    {word && <span className={`text-[11px] font-semibold leading-none ${wordClassName}`}>{word}</span>}
  </button>
);
