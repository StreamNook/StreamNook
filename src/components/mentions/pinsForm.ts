import type { PinsForm } from './MentionPins';
import type { StackForm } from '../chat/chatTopStack';

/** A folded or unplaced card draws nothing (the host never mounts the block then); a strip is their floor. */
export function pinsFormOf(form: StackForm | null): PinsForm {
  if (form === 'full') return 'full';
  if (form === 'count_line') return 'count_line';
  return 'floor';
}

export function pinsMeasureForm(form: PinsForm): 'strip' | 'open' | 'line' {
  if (form === 'full') return 'open';
  if (form === 'count_line') return 'line';
  return 'strip';
}
