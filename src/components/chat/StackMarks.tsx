// The other cards of the top-of-chat stack as small icons at the end of the lead
// card: a tap opens that card under the lead, and the icons stay where they are.
// The lead card leaves them room with `--stack-marks` (MARKS_ROOM in its padding).
import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { At, ChartBar, Gift, PushPin, Train, Trophy } from 'phosphor-react';
import { HandHeart } from 'lucide-react';
import { useT } from '../../i18n';
import { Tooltip } from '../ui/Tooltip';
import { MARK_PX, marksWidth, type StackKind, type StackMark } from './chatTopStack';

const ICON: Record<StackKind, ReactNode> = {
  hype: <Train size={15} weight="fill" aria-hidden />,
  prediction: <Trophy size={15} weight="fill" aria-hidden />,
  poll: <ChartBar size={15} weight="fill" aria-hidden />,
  drop: <Gift size={15} weight="fill" aria-hidden />,
  channel_pin: <PushPin size={15} weight="fill" aria-hidden />,
  mention_context: <At size={15} weight="bold" aria-hidden />,
  charity: <HandHeart size={15} aria-hidden />,
  mention_pins: <PushPin size={15} weight="fill" aria-hidden />,
};

const NAME_KEY: Record<StackKind, string> = {
  hype: 'stack-marks-hype',
  prediction: 'stack-marks-prediction',
  poll: 'stack-marks-poll',
  drop: 'stack-marks-drop',
  channel_pin: 'stack-marks-channel-pin',
  mention_context: 'stack-marks-mention',
  charity: 'stack-marks-charity',
  mention_pins: 'stack-marks-mention-pins',
};

/** What the lead card adds to its right padding, as a CSS length. */
export const MARKS_ROOM = 'var(--stack-marks, 0px)';

/** The variable the lead card's own padding reads. */
export const marksStyle = (marks: readonly StackMark[] | undefined): CSSProperties =>
  marks && marks.length > 0 ? ({ '--stack-marks': `${marksWidth(marks.length)}px` } as CSSProperties) : {};

export function StackMarks({
  marks,
  className = 'top-0 h-[34px]',
}: {
  marks: readonly StackMark[] | undefined;
  /** Where the icons sit against the card: its head row unless said otherwise. */
  className?: string;
}) {
  const t = useT();
  if (!marks || marks.length === 0) return null;
  return (
    <div className={`pointer-events-none absolute right-1.5 z-10 flex items-center ${className}`} data-stack-marks={marks.length}>
      <span aria-hidden className="mr-1 h-4 w-px bg-textPrimary/15" />
      <AnimatePresence>
        {marks.map((mark) => (
          <motion.span
            key={mark.kind}
            className="pointer-events-auto flex"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, width: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Tooltip
              side="bottom"
              describe
              disabled={mark.active}
              content={
                <span className="block w-max max-w-[220px]">
                  <span className="block font-semibold">{t(NAME_KEY[mark.kind])}</span>
                  {mark.note && <span className="line-clamp-2 break-words text-textSecondary">{mark.note.text}</span>}
                </span>
              }
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  mark.onPress();
                }}
                aria-label={mark.note ? t('stack-marks-label', { name: t(NAME_KEY[mark.kind]), note: mark.note.text }) : t(NAME_KEY[mark.kind])}
                aria-expanded={mark.active}
                data-stack-mark={mark.kind}
                data-live={mark.note?.live ? '' : undefined}
                style={{ width: MARK_PX, height: MARK_PX }}
                className={`flex shrink-0 items-center justify-center rounded-full transition-colors active:bg-textPrimary/20 ${
                  mark.active ? 'bg-textPrimary/[0.14]' : 'hover:bg-textPrimary/10'
                } ${
                  mark.active ? 'text-textPrimary' : mark.note?.live ? 'text-accent-on-surface' : 'text-textSecondary hover:text-textPrimary'
                }`}
              >
                {ICON[mark.kind]}
              </button>
            </Tooltip>
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

export default StackMarks;
