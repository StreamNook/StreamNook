/** Twitch's limit for one chat message, in characters. */
export const CHAT_MESSAGE_LIMIT = 500;

/** The composer shows its length label from here up, as the limit comes into view. */
export const LENGTH_COUNTER_FROM = 400;

export function composerLengthCounterShows(length: number): boolean {
  return length >= LENGTH_COUNTER_FROM;
}
