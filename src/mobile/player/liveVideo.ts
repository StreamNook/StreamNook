// A module-scope handle on the live <video> element.
//
// The clip sheet needs to DUCK the live stream while a clip plays: one phone,
// one speaker, so two simultaneous audio streams is just noise. The element
// itself is a local ref inside MobilePlayer and nothing exposed it.
//
// Module scope is the honest shape here rather than a leak: useMobileHlsEngine
// already documents (engine header) that there is exactly ONE player - one hook
// call site, in one MobilePlayer, in one WatchScreen. This registry inherits
// that same single-instance assumption, so if a second live player surface is
// ever added, this moves into the hook alongside the engine state.
//
// Deliberately NOT a `window.__sn*` global and NOT a `data-` attribute query:
// the clip sheet mounts its own <video>, so a DOM query for "the video" would
// be ambiguous exactly when it matters.

import { useSyncExternalStore } from 'react';
import { setPipMuted } from '../nativeBridge';

let liveVideo: HTMLVideoElement | null = null;

// Whether the live element is muted, by any control: the player bar, the mini
// box's corner, the PiP window's action or a clip ducking it. Follows the
// element's own `volumechange`, so it can never disagree with what is playing.
let muted = false;
const mutedListeners = new Set<() => void>();
function syncMuted(): void {
  const next = !!liveVideo?.muted;
  if (muted === next) return;
  muted = next;
  mutedListeners.forEach((l) => l());
}

// Whether the viewer has the live element paused, for the watch layer's
// keep-awake: a paused stream lets the screen sleep like any other paused
// video. Driven by `play`/`pause` (intent), not `paused` (which is also true
// while a start is still resolving, when the screen should stay on).
let paused = false;
const pausedListeners = new Set<() => void>();
function setPaused(next: boolean): void {
  if (paused === next) return;
  paused = next;
  pausedListeners.forEach((l) => l());
}
const onPlay = () => setPaused(false);
const onPause = () => setPaused(true);

/** Called by MobilePlayer's ref callback. Null on unmount. */
export function setLiveVideo(el: HTMLVideoElement | null): void {
  if (liveVideo === el) return;
  if (liveVideo) {
    liveVideo.removeEventListener('play', onPlay);
    liveVideo.removeEventListener('pause', onPause);
    liveVideo.removeEventListener('volumechange', syncMuted);
  }
  liveVideo = el;
  // A fresh element is about to play; nothing is paused until it says so.
  setPaused(false);
  if (el) {
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('volumechange', syncMuted);
    // A player rebuilt while a clip holds the audio starts quiet too.
    if (holds > 0) el.muted = true;
  }
  syncMuted();
}

// The clip sheets' hold on the live audio: muted while any hold is open, then back to
// what the viewer wants. Counted, so two sheets (the clip editor and a clip it plays)
// release in either order; a mute press while held changes only what comes back.
let holds = 0;
let wanted = false;

/** Mutes the live stream until the returned release is called (once). */
export function holdLiveAudio(): () => void {
  if (holds === 0) wanted = !!liveVideo?.muted;
  holds += 1;
  if (liveVideo) liveVideo.muted = true;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    if (holds > 0) return;
    if (liveVideo) {
      liveVideo.muted = wanted;
      setPipMuted(wanted);
    }
  };
}

/** True while the live element is paused by the viewer (or the system). */
export function useLiveVideoPaused(): boolean {
  return useSyncExternalStore(
    (listener) => {
      pausedListeners.add(listener);
      return () => pausedListeners.delete(listener);
    },
    () => paused,
  );
}

/** Whether the live element is muted right now. */
export function liveVideoMuted(): boolean {
  return muted;
}

/** True while the live element is muted, whichever control did it. */
export function useLiveVideoMuted(): boolean {
  return useSyncExternalStore((listener) => {
    mutedListeners.add(listener);
    return () => mutedListeners.delete(listener);
  }, liveVideoMuted);
}

/**
 * The one mute toggle: the player bar, the PiP window's action and the mini
 * box's corner all go through it, and it keeps the PiP action's icon in step.
 * Returns the new state, or null when there is no live element.
 */
export function toggleLiveMute(): boolean | null {
  const el = liveVideo;
  if (!el) return null;
  if (holds > 0) {
    // A clip holds the audio: the press decides what comes back when it lets go.
    wanted = !wanted;
    setPipMuted(wanted);
    return wanted;
  }
  el.muted = !el.muted;
  setPipMuted(el.muted);
  return el.muted;
}

export function getLiveVideo(): HTMLVideoElement | null {
  return liveVideo;
}

/**
 * Mute the live stream while a clip plays and hand back the release.
 *
 * Mute, NOT pause. Pausing a live stream drops it off the live edge and forces
 * a catch-up (or a stall) when the clip closes; muting keeps it running exactly
 * where it was. The release restores what the viewer wants (their own mute,
 * including a press made meanwhile), on whatever live element plays by then.
 * The same counted hold as the clip editor's, so the two release in any order.
 */
export function duckLiveAudio(): () => void {
  return holdLiveAudio();
}
