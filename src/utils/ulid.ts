/**
 * 7TV badge and paint IDs are ULIDs: the first 10 Crockford Base32 characters
 * hold a 48-bit millisecond timestamp, so the creation date needs no API call.
 */

import { formatWhen } from './formatWhen';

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

function getOrdinalSuffix(day: number): string {
  if (day >= 11 && day <= 13) {
    return 'th';
  }
  
  switch (day % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

/** "November 16th, 2025", in the user's local timezone. */
export function formatDateAdded(date: Date | null): string {
  if (!date) {
    return 'Unknown';
  }

  try {
    const month = formatWhen(date, 'en-US', { month: 'long' });
    const day = date.getDate();
    const year = date.getFullYear();
    const ordinal = getOrdinalSuffix(day);

    return `${month} ${day}${ordinal}, ${year}`;
  } catch {
    return 'Unknown';
  }
}

export function getFormattedCreationDate(id: string): string {
  const date = decodeUlidTimestamp(id);
  return formatDateAdded(date);
}

/** Milliseconds since the epoch, for sorting; 0 when the ULID is invalid. */
export function getUlidTimestamp(ulid: string): number {
  const date = decodeUlidTimestamp(ulid);
  return date ? date.getTime() : 0;
}
