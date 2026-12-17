// The words every surface shows for one of our own whispers on its way to
// Twitch. Rust decides the state (services/whisper_send.rs); this only names it.
import type { TranslateFn } from '../i18n';
import type { StoredWhisperMessage, WhisperDelivery } from '../types';

const KNOWN: ReadonlySet<string> = new Set(['sending', 'sent', 'unknown', 'delivered', 'not_delivered']);

/** Where a message stands: null when it is not one of our own sends. A state
 *  this build does not know reads as Sent. */
export function deliveryOf(m: Pick<StoredWhisperMessage, 'delivery'> | { delivery: string | null }): WhisperDelivery | null {
  const value = m.delivery;
  if (value == null) return null;
  return KNOWN.has(value) ? (value as WhisperDelivery) : 'sent';
}

export const DELIVERY_LABEL_KEYS: Record<WhisperDelivery, string> = {
  sending: 'whisper-delivery-sending',
  sent: 'whisper-delivery-sent',
  unknown: 'whisper-delivery-checking',
  delivered: 'whisper-delivery-delivered',
  not_delivered: 'whisper-delivery-not-delivered',
};

/** The line under a whisper Twitch shortened. */
export function cutLine(characters: number, t: TranslateFn): string {
  return t('whisper-delivery-cut', { count: characters });
}

/** Why a notification reply was refused after an account switch. */
export function replyRefused(name: string, t: TranslateFn): string {
  return t('whisper-delivery-reply-refused', { name });
}

/** Shown in the inbox when the twitch.tv session belongs to someone else. */
export const SESSION_PROBLEM_KEY = 'whisper-delivery-session-problem';
