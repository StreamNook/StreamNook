// Pokémon badge evolution, built in Rust (services/evolution.rs): each evolution
// line, which one is equipped on Twitch, and each stage's progress. This module
// only fetches it and sends the equip; the lane grouping, the base-badge check
// and the progress words all live in Rust.
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import { setSettingsFields } from '../utils/settingsFields';
import { formatWhen } from '../utils/formatWhen';
import { t as translate, type TranslateFn } from '../i18n';

export interface EvolutionBadge {
  title: string;
  image_url: string;
  owned: boolean;
}

export interface EvolutionStage {
  group_id: string;
  title: string;
  image_url: string;
  earned: boolean;
  days_done: number;
  total_days: number;
  ready_to_claim: boolean;
  /** What `claim_drop` sends when the stage is ready. */
  instance_id: string | null;
  claim_label: string;
}

export interface EvolutionLane {
  lane_id: string;
  /** The badge the line starts from (Gastly), when known. */
  base: EvolutionBadge | null;
  stages: EvolutionStage[];
  /** The stage being worked on; null once the line is done. */
  current: number | null;
  equipped: boolean;
  can_equip: boolean;
  /** The badge to hold first, when it is known not to be held. */
  blocked_by: string | null;
  /** What the current stage evolves from. */
  from: string | null;
  /** The current stage's progress in words. */
  line: string | null;
  /** Today's minutes are in. */
  day_done: boolean;
}

export interface EvolutionTrack {
  track_id: string;
  campaign_id: string;
  campaign_name: string;
  ends_ms: number;
  equipped_lane: string | null;
  lanes: EvolutionLane[];
}

export interface EvolutionBoard {
  /** Empty when there is nothing to evolve, or no Drops sign-in. */
  tracks: EvolutionTrack[];
}

export function getEvolutionBoard(force = false, includeClosed = false): Promise<EvolutionBoard> {
  return invoke<EvolutionBoard>(
    'get_evolution_board',
    includeClosed ? { force, includeClosed: true } : { force },
  );
}

/** Rejects with words to show when Twitch refuses. */
export function equipEvolutionLane(track: string, lane: string): Promise<void> {
  return invoke<void>('equip_evolution_lane', { track, lane });
}

/** Close (or, for Undo, bring back) one campaign's strip on every surface.
 *  Rust stores it and leaves the campaign off the board; the next event shows. */
export function setEvolutionClosed(campaignId: string, closed: boolean): Promise<void> {
  return invoke<void>('set_evolution_closed', { campaignId, closed });
}

export const AUTO_SWAP_LABEL_KEY = 'evolution-auto-swap-label';
export const AUTO_SWAP_DETAIL_KEY = 'evolution-auto-swap-detail';

/** Whether a track has more than one line left to take turns. */
export const takesTurns = (track: EvolutionTrack) =>
  track.lanes.filter((l) => l.current !== null && !l.blocked_by).length > 1;

/** The daily swap (Rust `evolution::keep_swapping`), and its switch. */
export function useAutoSwap(): [boolean, () => void] {
  const on = useAppStore((s) => s.settings?.evolution_auto_swap ?? true);
  const flip = () => {
    const show = (next: boolean) =>
      useAppStore.setState((s) => ({ settings: { ...s.settings, evolution_auto_swap: next } }));
    show(!on);
    setSettingsFields({ evolution_auto_swap: !on }).catch(() => {
      show(on);
      useAppStore.getState().addToast(translate('evolution-save-failed'), 'error');
    });
  };
  return [on, flip];
}

/** Words for the toast after a close; its Undo brings the strip back. */
export const EVOLUTION_CLOSED_TOAST_KEY = 'evolution-closed-toast';

/** The stage a lane is on, or its last once the line is done. */
export function laneTarget(lane: EvolutionLane): EvolutionStage | null {
  if (lane.stages.length === 0) return null;
  return lane.stages[lane.current ?? lane.stages.length - 1];
}

/** A lane tile's one line of words: what it is doing right now. */
export function laneDetail(lane: EvolutionLane, equipped: boolean, t: TranslateFn): string {
  if (lane.current === null) return t('evolution-all-evolved');
  if (lane.blocked_by) return t('evolution-needs', { name: lane.blocked_by });
  if (lane.day_done) return t('evolution-done-today');
  if (equipped) return t('evolution-evolving');
  const target = laneTarget(lane);
  return lane.from
    ? t('evolution-from', { name: lane.from })
    : t('evolution-days-to-evolve', { count: target?.total_days ?? 3 });
}

/** The lane shown as equipped: the one being equipped while Twitch answers. */
export function shownLane(
  track: EvolutionTrack,
  pending: { track: string; lane: string } | null,
): EvolutionLane | undefined {
  return track.lanes.find((l) =>
    pending ? pending.track === track.track_id && pending.lane === l.lane_id : l.equipped,
  );
}

export const endsLabel = (ms: number) =>
  formatWhen(new Date(ms), undefined, { month: 'short', day: 'numeric' });
