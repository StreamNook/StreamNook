// One media hold (D22).
//
// While a clip plays in the clip modal, the clip editor is open in the main window, or the Recap
// story's thank-you video plays, the watched stream and every MultiNook tile stay quiet. Every
// player reads the hold from here, mutes while it is on, and gets the viewer's own mute back when
// it ends. A hold is never the viewer's choice, so nothing it does is saved as one: not the solo
// player's `video_player.muted` setting, not a tile's `muted` or `heldMuted`.
//
// The hold has no state of its own. It is computed from the stores that own each part: the clip
// modal (AppStore `clipModal`), the clip editor (`useClipSessionStore`) and the Recap story's
// `recapAudioHeld` (AppStore; cleared by `closeRecapStory`, by the story's own effect cleanup and
// by its ErrorBoundary closing the story), so it can never outlive what set it.

import { useAppStore } from '../stores/AppStore';
import { useClipSessionStore } from '../stores/clipSessionStore';
import { isMainWindow } from './platform';
import type { MultiNookSlot } from '../types';

/** The AppStore fields the hold reads. */
interface AppHoldFields {
  clipModal: { shareOnly?: boolean } | null;
  recapAudioHeld: boolean;
}

/** AppStore's part: a clip playing in the clip modal (the share card of a clip just made has no
 *  player, so it leaves the audio alone) or the Recap thank-you video playing. */
function appHolds(s: AppHoldFields): boolean {
  return (s.clipModal !== null && !s.clipModal.shareOnly) || s.recapAudioHeld;
}

/** The clip editor's part: open. Its preview has the speaker in the main window only. */
function editorOpen(s: { state: { view: unknown } }): boolean {
  return s.state.view !== null;
}

/** Whether something holds the media now. For event time: listeners, timers, player builds. */
export function isMediaHeld(): boolean {
  return appHolds(useAppStore.getState()) || (editorOpen(useClipSessionStore.getState()) && isMainWindow());
}

/** `isMediaHeld()` for render: the component re-renders when the hold turns on or off. */
export function useMediaHeld(): boolean {
  const app = useAppStore(appHolds);
  const editor = useClipSessionStore(editorOpen);
  return app || (editor && isMainWindow());
}

// The solo player (VideoPlayer) mutes its element while a hold is on and puts the viewer's saved
// mute back after. True from the moment it muted for a hold until it put the saved mute back. That
// can be a moment after the store released the hold (the player's effect runs after the render),
// so a save in that gap still keeps the viewer's own mute.
let soloHoldMuted = false;

/** The mute the solo player writes when it is built, rebuilt or handed new settings: the viewer's
 *  saved mute, or muted while a hold is on, so a player rebuilt under a clip never plays over it
 *  (the hold's end puts the saved mute back). */
export function soloStartMuted(savedMuted: boolean): boolean {
  if (!isMediaHeld()) return savedMuted;
  soloHoldMuted = true;
  return true;
}

/** The solo player muted its element for a hold. */
export function noteSoloHoldMute(): void {
  soloHoldMuted = true;
}

/** The hold is over: the mute the solo player puts back (the viewer's saved one), or null when it
 *  did not mute for a hold. */
export function releaseSoloHoldMute(): boolean | null {
  if (!soloHoldMuted) return null;
  soloHoldMuted = false;
  return useAppStore.getState().settings.video_player.muted;
}

/** Saves the solo player's volume and mute (every player path's `volumechange`). While a hold is
 *  on, or the hold's mute is still on the element, the viewer's saved mute stays as it is; the
 *  volume is saved either way. */
export function persistPlayerVolume(volume: number, muted: boolean): void {
  const { settings, updateSettings } = useAppStore.getState();
  const current = settings.video_player;
  const keepMuted = soloHoldMuted || isMediaHeld() ? current.muted : muted;
  if (current.volume !== volume || current.muted !== keepMuted) {
    updateSettings({ ...settings, video_player: { ...current, volume, muted: keepMuted } });
  }
}

/** A MultiNook tile player's `volumechange`, read from the player when the event arrives. */
export interface TileVolumeEvent {
  volume: number;
  muted: boolean;
}

/** What the tile knows when its `volumechange` arrives. */
export interface TileVolumeState {
  /** `isMediaHeld()` when the event arrives, never a value captured earlier. */
  held: boolean;
  /** The tile's slot, fresh from the store; undefined once the tile is gone. */
  slot: Pick<MultiNookSlot, 'isMinimized'> | undefined;
  /** The toolbar's mute-all. */
  isAllMuted: boolean;
  /** The last mute the tile's hook applied to the player (`appliedMutedRef`). */
  appliedMuted: boolean;
}

/** What to save. The hook applies it in this order: `appliedMuted`, `liftAllMuted`, `patch`. */
export interface TileVolumeSync {
  /** Slot fields to save, or null to save nothing. */
  patch: Partial<MultiNookSlot> | null;
  /** A hands-on unmute while mute-all is on: lift mute-all. */
  liftAllMuted: boolean;
  /** The new value of `appliedMutedRef`: a mute the viewer chose becomes the applied one. */
  appliedMuted: boolean;
}

/** Saves a tile's `volumechange` as the viewer's only when it was theirs. */
export function syncTileVolume(event: TileVolumeEvent, state: TileVolumeState): TileVolumeSync {
  const nothing: TileVolumeSync = { patch: null, liftAllMuted: false, appliedMuted: state.appliedMuted };
  // A hold mutes the tile on its own account: nothing it causes is saved.
  if (state.held) return nothing;
  // A docked tile is forced mute; a removed tile has nothing to save.
  if (!state.slot || state.slot.isMinimized) return nothing;
  // Toolbar mute-all forces the player muted without touching slot.muted (that state is what
  // unmute-all restores), so the forced mute is never saved. A hands-on unmute of this tile while
  // mute-all is on is an explicit break-out: lift the global mute and save normally.
  const liftAllMuted = state.isAllMuted;
  if (liftAllMuted && event.muted) return nothing;
  // Only a mute that differs from the last one the hook applied is the viewer's own: the tile's
  // mute button, a middle click, the wheel taking it to zero. A mute the hook applied (focus,
  // dock, mute-all, a hold, the autoplay fallback) is already where it belongs, even when its
  // event arrives after the hold that caused it has ended.
  if (event.muted !== state.appliedMuted) {
    return {
      patch: { volume: event.volume, muted: event.muted, heldMuted: event.muted },
      liftAllMuted,
      appliedMuted: event.muted,
    };
  }
  return { patch: { volume: event.volume }, liftAllMuted, appliedMuted: state.appliedMuted };
}
