import { create } from 'zustand';
import { twitchRoomLogin } from '../utils/providerKey';
import { t as translate } from '../i18n';

// Twitch applies slow mode to the sending account in one room. All composers
// in this window use the deadline reported by the same native send path.
export const useChatSlowModeStore = create(() => ({ deadlines: new Map<string, number>() }));

/** Mirrors the native limiter: commands can run during a wait, but /me posts a line. */
export function isPacedChatLine(text: string): boolean {
  const line = text.trimStart();
  return !line.startsWith('/') || /^\/me(?:\s|$)/i.test(line);
}

export function slowModeDeadline(
  deadlines: ReadonlyMap<string, number>,
  channel: string | null | undefined,
  accountId: string | null | undefined,
): number {
  return channel && accountId ? deadlines.get(`${twitchRoomLogin(channel)}:${accountId}`) ?? 0 : 0;
}

export function recordTwitchSlowMode(channel: string, accountId: string, waitMs: number): void {
  const key = `${twitchRoomLogin(channel)}:${accountId}`;
  const previous = useChatSlowModeStore.getState().deadlines;
  if (!channel || !accountId || (!waitMs && !previous.has(key))) return;
  const now = Date.now();
  const deadlines = new Map([...previous].filter(([, until]) => until > now));
  if (waitMs > 0) deadlines.set(key, now + waitMs);
  else deadlines.delete(key);
  useChatSlowModeStore.setState({ deadlines });
}

export function clearRoomSlowMode(channel: string): void {
  const prefix = `${twitchRoomLogin(channel)}:`;
  const previous = useChatSlowModeStore.getState().deadlines;
  const deadlines = new Map([...previous].filter(([key]) => !key.startsWith(prefix)));
  if (deadlines.size !== previous.size) useChatSlowModeStore.setState({ deadlines });
}

export class TwitchSlowModeError extends Error {
  constructor(message = translate('chat-slow-mode-store-active')) {
    super(message);
  }
}

export function throwIfSlowModeRefused(
  outcome: { is_sent: boolean; slow_mode_wait_ms?: number; drop_reason: string | null } | null,
): void {
  if (outcome?.is_sent === false && outcome.slow_mode_wait_ms != null) {
    throw new TwitchSlowModeError(outcome.drop_reason ?? undefined);
  }
}
