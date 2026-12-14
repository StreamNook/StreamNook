// Whether a live poll or prediction waits as one line at the top of chat until it is pressed.
import { useAppStore } from '../stores/AppStore';
import type { Settings } from '../types';
import { IS_MOBILE } from './platform';

export type VoteCard = 'polls' | 'predictions';

/** On desktop it waits; the phones open it. */
export const VOTE_CARD_WAITS = !IS_MOBILE;

export const voteCardWaits = (design: Settings['chat_design'], card: VoteCard): boolean =>
  design?.[`${card}_start_collapsed`] ?? VOTE_CARD_WAITS;

export const useVoteCardWaits = (card: VoteCard): boolean =>
  useAppStore((s) => voteCardWaits(s.settings.chat_design, card));
