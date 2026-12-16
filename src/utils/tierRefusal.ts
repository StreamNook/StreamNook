// Remembers for a day that this viewer's region refuses Twitch tiers above 1080p, learned
// when a MultiNook tile that stepped down from such a tier plays at 1080p, so later Twitch
// tiles start there (SN-19). A tile that plays above 1080p, or a viewer picking a higher
// tier, forgets it.

const STORAGE_KEY = 'sn.multiNook.learnedTierCap';
const LAPSE_MS = 24 * 60 * 60 * 1000;
const steppedDown = new Set<string>();

type Learned = { quality: string; at: number };

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function read(): Learned | null {
  try {
    const raw = JSON.parse(storage()?.getItem(STORAGE_KEY) ?? 'null') as Partial<Learned> | null;
    if (raw && typeof raw.quality === 'string' && /^1080p/.test(raw.quality) && Number.isFinite(raw.at)) {
      return { quality: raw.quality, at: raw.at as number };
    }
  } catch {
    return null;
  }
  return null;
}

export const isAbove1080 = (quality: string | null | undefined): boolean =>
  !quality || quality === 'best' || quality === 'auto' || /^(1440|2160)/.test(quality);

export function noteTierStepDown(slotId: string): void {
  steppedDown.add(slotId);
}

export function noteTierPlayed(slotId: string, quality: string | null | undefined, playingHeight: number, now = Date.now()): void {
  if (playingHeight > 1080) {
    steppedDown.delete(slotId);
    forgetTierRefusal();
    return;
  }
  if (!steppedDown.delete(slotId)) return;
  if (!quality || !/^1080p/.test(quality)) return;
  storage()?.setItem(STORAGE_KEY, JSON.stringify({ quality, at: now }));
}

export function noteTierChosen(quality: string): void {
  if (isAbove1080(quality)) forgetTierRefusal();
}

export function learnedTierCap(now = Date.now()): string | null {
  const learned = read();
  if (!learned) return null;
  if (now - learned.at > LAPSE_MS) {
    storage()?.removeItem(STORAGE_KEY);
    return null;
  }
  return learned.quality;
}

export function forgetTierRefusal(): void {
  steppedDown.clear();
  storage()?.removeItem(STORAGE_KEY);
}
