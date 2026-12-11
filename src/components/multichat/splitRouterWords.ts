// The words the shared composer shows about where a send goes and why one did not go.

import { SourceSendRefused } from '../../utils/sendToSource';

const UNKNOWN_REFUSAL = 'it could not be sent';
export const COMMAND_FAILED = 'the command could not run';

export function refusalWords(reason: unknown): string {
  const words =
    reason instanceof SourceSendRefused ? reason.reason : reason === COMMAND_FAILED ? COMMAND_FAILED : '';
  return words.trim().replace(/\.$/, '') || UNKNOWN_REFUSAL;
}

export function namedRooms(names: readonly string[]): string {
  const tags = names.map((name) => `#${name}`);
  if (tags.length <= 1) return tags.join('');
  if (tags.length <= 3) return `${tags.slice(0, -1).join(', ')} and ${tags[tags.length - 1]}`;
  return `${tags.slice(0, 3).join(', ')} and ${tags.length - 3} more`;
}
