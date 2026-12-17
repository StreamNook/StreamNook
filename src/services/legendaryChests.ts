// Emote Chests and the Emote Collection as the Rust core sends them
// (services/legendary_chests.rs, snake_case): the status every window keeps,
// the collection view, an opening's results and the chest notice, the readers
// that turn an event payload into one of them (or null), and the small rules
// the surfaces share.
import type { DynamicIslandNotification } from '../types';
import { formatWhen } from '../utils/formatWhen';
import { isLegendaryTier, type LegendaryTier } from '../utils/legendaryName';

export const LEGENDARY_UPDATED_EVENT = 'legendary-emotes-updated';
export const LEGENDARY_OPEN_CHANGED_EVENT = 'legendary-open-changed';
export const LEGENDARY_CHESTS_WAITING_EVENT = 'legendary-chests-waiting';

export interface ChestCounts {
  free: number;
  paid: number;
  ftue: number;
}

export interface LegendaryStatus {
  eligible: boolean;
  owns: boolean;
  chests: ChestCounts;
  unacked: boolean;
  results_waiting: boolean;
  opening: boolean;
  can_show_entry: boolean;
  entry_label: string;
}

export interface CollectionEmote {
  id: string;
  token: string;
  tier: LegendaryTier;
  family: string;
  owned: boolean;
  animated: boolean;
  silhouette_url: string | null;
}

export interface CollectionFamily {
  family: string;
  emotes: CollectionEmote[];
}

export interface BonusProgress {
  duplicates: number;
  duplicates_per_bonus: number;
}

export interface SeasonView {
  name: string;
  owned: number;
  total: number;
  families: CollectionFamily[];
  chests_line: string | null;
  can_open: boolean;
  bonus_line: string | null;
  bonus: BonusProgress | null;
  ends_line: string | null;
  ends_at: string | null;
  how_to_earn: string[];
}

export interface ResultPull {
  id: string;
  token: string;
  tier: LegendaryTier;
  family: string;
  count: number;
  new: boolean;
}

export interface ChestResults {
  pulls: ResultPull[];
  duplicates: ResultPull[];
  summary: string;
  bonus_line: string | null;
  provisional: boolean;
  late_line: string | null;
  share_label: string | null;
  introductory: boolean;
}

export interface LegendaryCollectionView {
  status: LegendaryStatus;
  season: SeasonView | null;
  earlier: CollectionEmote[];
  results: ChestResults | null;
  empty_line: string | null;
}

export interface OpenChanged {
  opening: boolean;
  results_waiting: boolean;
  error: string | null;
}

export interface LegendaryNoticeAction {
  type: 'legendary';
  channel: string | null;
}

export interface ChestsWaiting {
  line: string;
  action: LegendaryNoticeAction;
}

type Raw = Record<string, unknown>;

const isRaw = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);
const whole = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
const words = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);
const plain = (value: unknown): string => (typeof value === 'string' ? value : '');
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const chestTotal = (counts: ChestCounts | null | undefined): number =>
  counts ? counts.free + counts.paid + counts.ftue : 0;

export const entryShowsChest = (status: LegendaryStatus): boolean =>
  chestTotal(status.chests) > 0 || status.results_waiting;

export function readLegendaryStatus(raw: unknown): LegendaryStatus | null {
  if (!isRaw(raw)) return null;
  const chests = raw.chests;
  if (!isRaw(chests)) return null;
  return {
    eligible: raw.eligible === true,
    owns: raw.owns === true,
    chests: { free: whole(chests.free), paid: whole(chests.paid), ftue: whole(chests.ftue) },
    unacked: raw.unacked === true,
    results_waiting: raw.results_waiting === true,
    opening: raw.opening === true,
    can_show_entry: raw.can_show_entry === true,
    entry_label: plain(raw.entry_label),
  };
}

function readEmote(raw: unknown): CollectionEmote | null {
  if (!isRaw(raw) || typeof raw.id !== 'string' || raw.id === '' || !isLegendaryTier(raw.tier)) return null;
  return {
    id: raw.id,
    token: plain(raw.token),
    tier: raw.tier,
    family: plain(raw.family),
    owned: raw.owned === true,
    animated: raw.animated === true,
    silhouette_url: words(raw.silhouette_url),
  };
}

const readEmotes = (value: unknown): CollectionEmote[] =>
  list(value)
    .map(readEmote)
    .filter((emote): emote is CollectionEmote => emote !== null);

export function readBonus(raw: unknown): BonusProgress | null {
  if (!isRaw(raw)) return null;
  const goal = whole(raw.duplicates_per_bonus);
  if (goal === 0) return null;
  return { duplicates: Math.min(whole(raw.duplicates), goal), duplicates_per_bonus: goal };
}

function readSeason(raw: unknown): SeasonView | null {
  if (!isRaw(raw)) return null;
  return {
    name: plain(raw.name),
    owned: whole(raw.owned),
    total: whole(raw.total),
    families: list(raw.families)
      .filter(isRaw)
      .map((family) => ({ family: plain(family.family), emotes: readEmotes(family.emotes) })),
    chests_line: words(raw.chests_line),
    can_open: raw.can_open === true,
    bonus_line: words(raw.bonus_line),
    bonus: readBonus(raw.bonus),
    ends_line: words(raw.ends_line),
    ends_at: words(raw.ends_at),
    how_to_earn: list(raw.how_to_earn).filter((line): line is string => typeof line === 'string' && line !== ''),
  };
}

function readPull(raw: unknown): ResultPull | null {
  if (!isRaw(raw) || typeof raw.id !== 'string' || raw.id === '' || !isLegendaryTier(raw.tier)) return null;
  return {
    id: raw.id,
    token: plain(raw.token),
    tier: raw.tier,
    family: plain(raw.family),
    count: Math.max(1, whole(raw.count)),
    new: raw.new === true,
  };
}

const readPulls = (value: unknown): ResultPull[] =>
  list(value)
    .map(readPull)
    .filter((pull): pull is ResultPull => pull !== null);

export function readChestResults(raw: unknown): ChestResults | null {
  if (!isRaw(raw)) return null;
  return {
    pulls: readPulls(raw.pulls),
    duplicates: readPulls(raw.duplicates),
    summary: plain(raw.summary),
    bonus_line: words(raw.bonus_line),
    provisional: raw.provisional === true,
    late_line: words(raw.late_line),
    share_label: words(raw.share_label),
    introductory: raw.introductory === true,
  };
}

export function readCollection(raw: unknown): LegendaryCollectionView | null {
  if (!isRaw(raw)) return null;
  const status = readLegendaryStatus(raw.status);
  if (!status) return null;
  return {
    status,
    season: readSeason(raw.season),
    earlier: readEmotes(raw.earlier),
    results: readChestResults(raw.results),
    empty_line: words(raw.empty_line),
  };
}

export function readOpenChanged(raw: unknown): OpenChanged | null {
  if (!isRaw(raw)) return null;
  return { opening: raw.opening === true, results_waiting: raw.results_waiting === true, error: words(raw.error) };
}

export function readChestsWaiting(raw: unknown): ChestsWaiting | null {
  if (!isRaw(raw)) return null;
  const action = raw.action;
  const line = words(raw.line);
  if (!line || !isRaw(action) || action.type !== 'legendary') return null;
  return { line, action: { type: 'legendary', channel: words(action.channel) } };
}

export const legendaryIslandEntry = (notice: ChestsWaiting, now: number): DynamicIslandNotification => ({
  id: `legendary-${now}`,
  type: 'legendary',
  timestamp: now,
  read: false,
  data: { line: notice.line, channel: notice.action.channel },
});

export function endsAtWords(endsAt: string | null, locale: string): string | null {
  if (!endsAt) return null;
  const at = Date.parse(endsAt);
  if (Number.isNaN(at)) return null;
  return formatWhen(at, locale, { dateStyle: 'full', timeStyle: 'short' });
}

const typingIn = (el: Element | null): boolean =>
  el instanceof HTMLInputElement ||
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLElement && el.isContentEditable);

export function mayTakeFocus(root: Element | null, active: Element | null): boolean {
  if (!root || typingIn(active)) return false;
  return !active || active === document.body || root.contains(active);
}
