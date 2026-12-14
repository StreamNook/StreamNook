export const BATCH_DURATION_DESCRIPTION =
  'In a busy chat, lines can show up to this much later so they arrive in groups that are easier to read. A slow chat shows every line at once, and your own messages and moderation deletes always appear right away.';

export function batchDurationLabel(ms: number): string {
  if (ms <= 0) return 'Instant (every frame)';
  return `${Number((ms / 1000).toFixed(2))} s`;
}
