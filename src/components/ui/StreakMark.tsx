import type { HTMLAttributes } from 'react';
import { Fire } from 'phosphor-react';
import { streakWording } from '../../utils/streakWording';
import { useT } from '../../i18n';

const THEME_INK = 'text-[#fcd34d] [html[data-theme-tone=light]_&]:text-[#92400e]';
const DARK_INK = 'text-[#fcd34d]';

/** A watch streak as one mark: the flame, then the count. `ground="dark"` is
 *  for surfaces that stay dark in every theme (a card over its art, the
 *  notification panel); the default follows the theme's tone. */
export const StreakMark = ({
  count,
  size = 10,
  ground = 'theme',
  className = '',
  ...rest
}: {
  count: number;
  size?: number;
  ground?: 'theme' | 'dark';
  className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'className'>) => {
  const t = useT();
  return (
  <span
    role="img"
    aria-label={streakWording(count, t)}
    {...rest}
    className={`inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold leading-none tabular-nums ${
      ground === 'dark' ? DARK_INK : THEME_INK
    } ${className}`}
  >
    <Fire size={size} weight="fill" aria-hidden />
    {count}
  </span>
  );
};
