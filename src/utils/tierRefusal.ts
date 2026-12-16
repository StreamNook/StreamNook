// Remembers that this viewer's region refuses Twitch tiers above 1080p, learned when a
// MultiNook tile that stepped down to 1080p plays, so later tiles start there (SN-19).

const STORAGE_KEY = 'sn.multiNook.learnedTierCap';
const steppedDown = new Set<string>();

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function noteTierStepDown(slotId: string): void {
  steppedDown.add(slotId);
}

export function noteTierPlayed(slotId: string, quality: string | null | undefined): void {
  if (!steppedDown.delete(slotId)) return;
  if (!quality || !/^1080p/.test(quality)) return;
  storage()?.setItem(STORAGE_KEY, quality);
}

export function learnedTierCap(): string | null {
  const value = storage()?.getItem(STORAGE_KEY) ?? null;
  return value && /^1080p/.test(value) ? value : null;
}

export function forgetTierRefusal(): void {
  steppedDown.clear();
  storage()?.removeItem(STORAGE_KEY);
}
