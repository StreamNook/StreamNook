// What the listening pill and the answer say: a phrase picked per
// identification (stable for that capture or answer), never the one picked
// the time before. Pure apart from its small memory, so it is tested without
// a page. The English phrases are the pool's ids; phraseText shows one in the
// app's language.
import { t as defaultT, type TranslateFn } from '../../i18n';

export const LISTENING_PHRASES = [
  'Lemme hear that',
  'Ears up',
  'Locked in',
  'Vibing',
  'Catching the vibe',
  "Ooh, what's this",
  'Say less',
  'Tuning in',
  'Hold up, listening',
  'Picking up the melody',
] as const;

export const FINDING_PHRASES = [
  'Let me cook',
  'Cooking',
  'Digging through the crates',
  'Running it down',
  'Checking the receipts',
  'Hold that thought',
  'Almost got it',
  'Putting a name to it',
] as const;

/** Over a found song's name, in the small uppercase label. */
export const FOUND_LABELS = ['Found it', 'Got it', "That's the one", 'Here it is', 'Banger found'] as const;

export const MISS_PHRASES = ["Couldn't catch it", "That one's a mystery", 'No clue on this one', "Didn't catch that"] as const;

export type PhraseKind = 'listening' | 'finding' | 'found' | 'miss';

export const PHRASES: Record<PhraseKind, readonly string[]> = {
  listening: LISTENING_PHRASES,
  finding: FINDING_PHRASES,
  found: FOUND_LABELS,
  miss: MISS_PHRASES,
};

const PHRASE_KEYS: Record<string, string> = {
  'Lemme hear that': 'listening-words-lemme-hear-that',
  'Ears up': 'listening-words-ears-up',
  'Locked in': 'listening-words-locked-in',
  Vibing: 'listening-words-vibing',
  'Catching the vibe': 'listening-words-catching-the-vibe',
  "Ooh, what's this": 'listening-words-ooh-whats-this',
  'Say less': 'listening-words-say-less',
  'Tuning in': 'listening-words-tuning-in',
  'Hold up, listening': 'listening-words-hold-up-listening',
  'Picking up the melody': 'listening-words-picking-up-the-melody',
  'Let me cook': 'listening-words-let-me-cook',
  Cooking: 'listening-words-cooking',
  'Digging through the crates': 'listening-words-digging',
  'Running it down': 'listening-words-running-it-down',
  'Checking the receipts': 'listening-words-checking-receipts',
  'Hold that thought': 'listening-words-hold-that-thought',
  'Almost got it': 'listening-words-almost-got-it',
  'Putting a name to it': 'listening-words-putting-a-name',
  'Found it': 'listening-words-found-it',
  'Got it': 'listening-words-got-it',
  "That's the one": 'listening-words-thats-the-one',
  'Here it is': 'listening-words-here-it-is',
  'Banger found': 'listening-words-banger-found',
  "Couldn't catch it": 'listening-words-couldnt-catch-it',
  "That one's a mystery": 'listening-words-mystery',
  'No clue on this one': 'listening-words-no-clue',
  "Didn't catch that": 'listening-words-didnt-catch',
};

/** A pool phrase in the app's language. */
export function phraseText(phrase: string, t: TranslateFn = defaultT): string {
  const key = PHRASE_KEYS[phrase];
  return key ? t(key) : phrase;
}

/** Phrases that read as still going, which the pill follows with its
 *  breathing dots; the others end the thought. */
const ONGOING = new Set<string>(['Lemme hear that', 'Vibing', 'Tuning in', 'Cooking', 'Digging through the crates']);
export const isOngoing = (phrase: string): boolean => ONGOING.has(phrase);

/** One pick from `list`, never `previous` (when there is another). */
export function pickPhrase(list: readonly string[], previous: string | null, random: () => number = Math.random): string {
  const from = list.length > 1 && previous !== null ? list.filter((p) => p !== previous) : list;
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
}

let random: () => number = Math.random;
/** For the harness and tests: the randomness the picks use. */
export function setPhraseRandom(fn: (() => number) | null): void {
  random = fn ?? Math.random;
}

const KEPT = 64;
const chosen = new Map<string, string>();
const last: Partial<Record<PhraseKind, string>> = {};

/** The phrase for this identification (or answer) `id`: picked once, then the
 *  same every time it is asked, so a capture keeps its words. */
export function phraseFor(kind: PhraseKind, id: string | number): string {
  const key = `${kind}:${id}`;
  const kept = chosen.get(key);
  if (kept) return kept;
  const phrase = pickPhrase(PHRASES[kind], last[kind] ?? null, random);
  last[kind] = phrase;
  chosen.set(key, phrase);
  if (chosen.size > KEPT) chosen.delete(chosen.keys().next().value as string);
  return phrase;
}
