import { type ReactNode } from 'react';
import { motion } from 'framer-motion';
import HypeTrainBanner from '../HypeTrainBanner';
import { StackCard } from './ChatOverlayStack';
import { LEAVE_VARIANTS, StackCardPresence } from './OverlayBanner';
import { drawsCard, givesItsPlace, useCardNote, useStackPresence, type StackCardControl, type StackKind } from './chatTopStack';
import { StackMarks } from './StackMarks';
import type { HypeTrainData } from '../../types';

/** The card's identity while a train runs: every running train's id. */
export const hypeStackId = (trains: readonly HypeTrainData[]): string | null =>
  trains.length > 0 ? trains.map((t) => t.id).join('|') : null;

/**
 * The hype train as the first card of the top-of-chat stack: one strip per
 * train (the combined feed can run several), above every other card. It has
 * one form, so a form change never remounts its level, its words or its clock;
 * the banner stays mounted even when Rust folds it into "N more cards" or the
 * view is not chat (Viewers, Mod Room, search), so it still expires and
 * levels up. The level-up confetti and its words are the banner's own. When the last
 * train ends the card fades where it is and folds away, as a poll does.
 */
export function HypeStackCard({
  trains,
  stack,
  measure,
  compact = false,
  onLevelUp,
  onExpire,
  confettiTarget,
  renderLabel,
}: {
  trains: readonly HypeTrainData[];
  stack: StackCardControl;
  measure?: (kind: StackKind, form: 'strip' | 'open' | 'line', height: number) => void;
  compact?: boolean;
  onLevelUp?: (golden: boolean, colors: string[]) => void;
  onExpire?: (train: HypeTrainData) => void;
  confettiTarget?: HTMLElement | null;
  /** A line above a train's strip (the combined feed names whose train it is). */
  renderLabel?: (train: HypeTrainData) => ReactNode;
}) {
  const id = hypeStackId(trains);
  const released = useStackPresence(stack, id);
  useCardNote(stack, trains.length > 0 ? `Level ${trains[0].level}` : null, true);
  const drawn = stack.placed && drawsCard(stack.form);
  return (
    <StackCardPresence onLeft={released} atOnce={givesItsPlace(stack)}>
    {trains.length > 0 && (
    <motion.div
      key="hype"
      className={drawn ? 'flex min-w-0 shrink-0 flex-col overflow-visible' : 'hidden'}
      style={{ order: stack.order }}
      initial={false}
      animate={{ opacity: 1, height: 'auto', marginBottom: 0 }}
      transition={{ duration: 0 }}
      variants={LEAVE_VARIANTS}
      custom={false}
      exit="leave"
    >
    <StackCard kind="hype" control={stack} measure={measure} ownMarks className="gap-1">
      {trains.map((train, i) => (
        <div key={train.id} className="flex flex-col">
          {renderLabel?.(train)}
          <HypeTrainBanner
            train={train}
            floating
            inStack
            compact={compact}
            onLevelUp={onLevelUp}
            onExpire={onExpire ? () => onExpire(train) : undefined}
            confettiTarget={onLevelUp ? undefined : confettiTarget}
            marks={i === 0 && stack.marks?.length ? <StackMarks marks={stack.marks} className="inset-y-0" /> : undefined}
          />
        </div>
      ))}
    </StackCard>
    </motion.div>
    )}
    </StackCardPresence>
  );
}

export default HypeStackCard;
