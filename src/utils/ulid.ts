/**
 * 7TV badge and paint IDs are ULIDs: the first 10 Crockford Base32 characters
 * hold a 48-bit millisecond timestamp, so the creation date needs no API call.
 */

import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function decodeUlidTimestamp(ulid: string): Date | null {
  if (!ulid || ulid.length < 10) {
    return null;
  }

  try {
    const timeChars = ulid.substring(0, 10).toUpperCase();
    let timestamp = 0;

    for (let i = 0; i < 10; i++) {
      const char = timeChars[i];
      const value = CROCKFORD_ALPHABET.indexOf(char);
      
      if (value === -1) {
        return null;
      }
      
      timestamp = timestamp * 32 + value;
    }

    const MIN_TIMESTAMP = new Date('2010-01-01').getTime();
    const MAX_TIMESTAMP = new Date('2100-01-01').getTime();
    
    if (timestamp < MIN_TIMESTAMP || timestamp > MAX_TIMESTAMP) {
      return null;
    }

    return new Date(timestamp);
  } catch {
    return null;
  }
}

/** Formatted creation date in the user's local timezone and app language. */
export function formatDateAdded(
  date: Date | null,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'date'>,
): string {
  if (!date) {
    return t('ulid-unknown');
  }

  try {
    return fmt.date(date, { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return t('ulid-unknown');
  }
}

export function getFormattedCreationDate(
  id: string,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'date'>,
): string {
  const date = decodeUlidTimestamp(id);
  return formatDateAdded(date, t, fmt);
}

/** Milliseconds since the epoch, for sorting; 0 when the ULID is invalid. */
export function getUlidTimestamp(ulid: string): number {
  const date = decodeUlidTimestamp(ulid);
  return date ? date.getTime() : 0;
}
