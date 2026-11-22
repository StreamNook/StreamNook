// Lock-screen audio, and the media controls that go with it.
//
// THE BUG THIS FIXES: locking the phone killed playback outright. Two causes,
// both native:
//   1. `WryActivity.onPause()` calls `mWebView.onPause()`, which suspends the
//      WebView's media along with its rendering.
//   2. Even awake, a backgrounded process with no foreground service gets
//      frozen by the OS.
// MediaPlaybackService fixes both, and MainActivity undoes the WebView pause
// while it runs. This module is the web half: it tells the service what is
// playing, and applies the transport commands that come back.
//
// The <video> element is the SOURCE OF TRUTH for play state. The lock screen
// button sends a command, we act on the element, and the element's own play /
// pause events report the result back. State never flows the other way, so the
// notification can never show "paused" over a stream that is still playing.
import { isInPip, mediaSessionPark, mediaSessionStart, mediaSessionStop } from '../nativeBridge';
import { createStandDownWatch, surfaceLossAction } from './pausePolicy';
import { noteViewerPause } from './viewerPause';
import { useAppStore } from '../../stores/AppStore';
import { Logger } from '../../utils/logger';

export interface NowPlaying {
  /** Stream title, or the channel name when there is no title. */
  title: string;
  /** Channel display name. */
  artist: string;
  /** Channel avatar for the notification thumbnail. Empty is fine. */
  artUrl: string;
}

let current: NowPlaying | null = null;
let attached: HTMLVideoElement | null = null;
let detach: (() => void) | null = null;
// Whether we are currently on the audio-only rendition, and what to put back.
//
// Two variables, not one. Using the restore target as the "are we downshifted"
// flag looks tidier and is broken: the target can legitimately be null, which
// makes the guard useless and lets both triggers fire a re-resolve.
let downshifted = false;
let restoreQuality: string | null = null;

// Whether the player has anything to draw on right now: the screen is on and
// the app is visible. Tracked here, outside attach, because a stream can START
// with no surface (a raid or auto-switch while the phone is locked, a restart
// in the background) and the attach-time listeners never see the screen-off
// that already happened. Without this the new stream came up at full quality
// and Chromium tore its pipeline down for want of a surface: silence.
let screenOff = false;
if (typeof window !== 'undefined') {
  window.addEventListener('sn:screen-off', () => {
    screenOff = true;
  });
  window.addEventListener('sn:screen-on', () => {
    screenOff = false;
  });
}
const surfaceGone = () => screenOff || document.hidden;

/**
 * Whether the viewer turned Background play on (`video_player.background_mode`
 * "audio"). PiP always comes first when leaving the app; this decides what
 * happens when the video cannot float: on, the audio keeps going behind the
 * media notification (PiP closed, screen locked, Home with no PiP); off,
 * closing PiP ends the stream and locking or leaving pauses it.
 */
export function keepsAudioAfterPip(): boolean {
  return useAppStore.getState().settings.video_player?.background_mode === 'audio';
}

// Set when a paused session has stood down (STAND_DOWN_AFTER_MS paused in the
// background): the card and its service are gone so the OS can freeze the app.
// A later paused report must not bring the card back; the next play does.
let sessionParked = false;
const standDownWatch = createStandDownWatch({
  now: () => Date.now(),
  schedule: (fn, ms) => {
    const id = window.setTimeout(fn, ms);
    return () => window.clearTimeout(id);
  },
  onDue: () => {
    sessionParked = true;
    Logger.info('[lockScreenAudio] paused in the background for 10 min; standing the media card down');
    mediaSessionPark();
  },
});

function pushState(playing: boolean): void {
  if (!current) return;
  if (!playing && sessionParked) return;
  if (playing) sessionParked = false;
  mediaSessionStart(current.title, current.artist, current.artUrl, playing);
}

/** Paused, hidden and not floating: the stand-down clock runs. Anything else stops it. */
function reviewStandDown(): void {
  const v = attached;
  if (v && v.paused && !sessionParked && document.hidden && isInPip() !== true) standDownWatch.arm();
  else standDownWatch.disarm();
}

/**
 * Bind a video element to the lock-screen session.
 *
 * Returns a teardown. Safe to call repeatedly; rebinding replaces the previous
 * binding rather than stacking listeners.
 */
export function attachLockScreenAudio(video: HTMLVideoElement, info: NowPlaying): () => void {
  // Rebinding the SAME element is a metadata update, never a teardown: the
  // service stays up and the card just repaints. Tearing down per title change
  // flickered the card and opened a window where isRunning was false.
  if (attached === video) {
    current = info;
    pushState(!video.paused);
    return () => releaseLockScreenAudio();
  }

  detach?.();
  attached = video;
  current = info;

  // Whenever the player loses its surface, drop to an audio-only rendition;
  // restore when it comes back.
  //
  // This is NOT a battery optimisation, it is what makes background audio work
  // at all. Losing the surface - screen off, or backgrounding without PiP -
  // leaves Chromium holding a WebContents with a video track and nowhere to
  // render it, and it tears the media pipeline down. Measured: the app's
  // AudioPlaybackConfiguration disappears from `dumpsys audio` entirely rather
  // than moving to a paused state (`viewVisibility=8`, then
  // `NO_SURFACE; reason: destroySurface`). Audio-only media has nothing to
  // render, so it survives. Xtra reaches the same place by disabling the video
  // TRACK; we resolve to a single muxed variant, so swapping RENDITIONS is our
  // equivalent.
  //
  // The reload it costs is invisible: nobody is looking at the video.
  //
  // PiP is the one case that must NOT downshift. A PiP window is a real surface
  // showing real video, so dropping the video track there would blank it.
  const downshift = () => {
    const v = attached;
    if (!v || v.paused) return;
    // `downshifted` is a SEPARATE boolean from the restore target on purpose.
    // An earlier version used the target itself as the guard, and it did not
    // hold: `activeQuality` can be null, so the guard stayed falsy, both
    // triggers ran, and locking the phone fired TWO full re-resolves 0.4s apart
    // (two LLOrigin activations against different playlist servers, three audio
    // sessions). That doubled gap is what read as a glitchy freeze on lock.
    if (downshifted) return;
    if (isInPip() === true) return;
    downshifted = true;
    // 'best' is the honest fallback: it is what the resolver defaults to, so
    // restoring it returns the viewer to auto rather than stranding them on
    // audio.
    restoreQuality = useAppStore.getState().activeQuality || 'best';
    void useAppStore.getState().applyTransientQuality('audio_only');
  };
  const restore = () => {
    if (!downshifted) return;
    downshifted = false;
    const q = restoreQuality || 'best';
    restoreQuality = null;
    void useAppStore.getState().applyTransientQuality(q);
  };

  // The player lost its surface (screen off, or hidden with no PiP).
  // Background play decides: on keeps the audio (audio rendition), off pauses.
  const surfaceLost = () => {
    const v = attached;
    const action = surfaceLossAction({
      inPip: isInPip() === true,
      playing: !!v && !v.paused,
      backgroundPlay: keepsAudioAfterPip(),
    });
    if (action === 'downshift') {
      downshift();
    } else if (action === 'pause' && v) {
      Logger.info('[lockScreenAudio] surface lost with Background play off; pausing');
      pausedForSurface = true;
      v.pause();
    }
  };
  // SN-294: a pause the app made because the surface went away was never the
  // viewer's, so the stream plays again when the surface comes back (from the
  // live edge once it was away longer than an interruption; the engine's
  // resume rule decides). A pause the viewer made meanwhile keeps their place.
  let pausedForSurface = false;
  const surfaceBack = () => {
    restore();
    const v = attached;
    if (!pausedForSurface || !v) return;
    pausedForSurface = false;
    if (!v.paused || v.ended) return;
    Logger.info('[lockScreenAudio] surface back after an app-made pause; playing again');
    void v.play().catch((err) => Logger.warn('[lockScreenAudio] play rejected', err));
  };

  const onPlay = () => {
    pausedForSurface = false;
    pushState(true);
    reviewStandDown();
    // A stream that started with no surface (raid while locked, background
    // restart) has to downshift on its first play; no screen-off event is
    // coming to do it.
    if (surfaceGone() && isInPip() !== true) downshift();
  };
  const onPause = () => {
    pushState(false);
    reviewStandDown();
  };
  // `ended` on a live stream means the broadcast stopped. Keeping a media
  // notification for a stream that is over is just litter.
  const onEnded = () => releaseLockScreenAudio();

  video.addEventListener('play', onPlay);
  video.addEventListener('pause', onPause);
  video.addEventListener('ended', onEnded);

  // Transport commands from the lock screen, the shade, a headset button, or an
  // audio-focus change. MainActivity raises this from the native session.
  const onCommand = (e: Event) => {
    const cmd = (e as CustomEvent<string>).detail;
    const v = attached;
    if (!v) return;
    if (cmd === 'play') {
      // A rejected play() is normal (autoplay policy, focus not granted yet) and
      // must not throw into the event handler.
      void v.play().catch((err) => Logger.warn('[lockScreenAudio] play rejected', err));
    } else if (cmd === 'pause') {
      // The card or a headset: the viewer's own pause, which keeps their place.
      pausedForSurface = false;
      noteViewerPause();
      v.pause();
    } else if (cmd === 'stop') {
      // "Stop" from the card, a headset or the task being removed means done
      // listening, not paused: end the stream so nothing stays loaded behind a
      // closed app. The listeners come off BEFORE the queued pause event fires,
      // so the pause cannot report itself and re-arm the service.
      v.pause();
      releaseLockScreenAudio();
      void useAppStore.getState().exitStream();
    }
  };
  window.addEventListener('sn:media-cmd', onCommand);

  // Two independent triggers, because they are genuinely different events and
  // neither implies the other:
  //   - screen off/on, which can happen while the app is in the foreground.
  //   - the app being hidden, which covers backgrounding without PiP (the
  //     "minimize to audio" path) and does not fire for a screen lock in PiP.
  // Re-check after the PiP hand-off settles: entering PiP also hides the page
  // on some OEMs before isInPictureInPictureMode turns true.
  let settleTimer: number | null = null;
  const settleThenSurfaceLost = () => {
    if (settleTimer !== null) window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      settleTimer = null;
      if (document.hidden) surfaceLost();
    }, 600);
  };
  const onVisibility = () => {
    if (document.hidden) settleThenSurfaceLost();
    else surfaceBack();
    reviewStandDown();
  };
  // Closing the PiP window takes the surface away with no visibility change
  // (the app was already reported hidden while it floated). With background
  // play on the stream carries on, so it needs the audio rendition now.
  const onPipClosed = () => {
    if (keepsAudioAfterPip()) downshift();
    reviewStandDown();
  };
  // Screen-off is unambiguous, so it acts at once (no PiP settle).
  window.addEventListener('sn:screen-off', surfaceLost);
  window.addEventListener('sn:screen-on', surfaceBack);
  window.addEventListener('sn:pip-closed', onPipClosed);
  document.addEventListener('visibilitychange', onVisibility);

  detach = () => {
    standDownWatch.disarm();
    if (settleTimer !== null) window.clearTimeout(settleTimer);
    settleTimer = null;
    video.removeEventListener('play', onPlay);
    video.removeEventListener('pause', onPause);
    video.removeEventListener('ended', onEnded);
    window.removeEventListener('sn:media-cmd', onCommand);
    window.removeEventListener('sn:screen-off', surfaceLost);
    window.removeEventListener('sn:screen-on', surfaceBack);
    window.removeEventListener('sn:pip-closed', onPipClosed);
    document.removeEventListener('visibilitychange', onVisibility);
  };

  pushState(!video.paused);
  // Already playing into no surface (rebound mid-stream while locked).
  if (!video.paused && surfaceGone() && isInPip() !== true) downshift();
  return () => releaseLockScreenAudio();
}

/**
 * Repaint the card for the bound element (title, channel, art) without
 * touching listeners or the service. No-op when nothing is bound or nothing
 * changed.
 */
export function updateNowPlaying(info: NowPlaying): void {
  if (!attached || !current) return;
  if (current.title === info.title && current.artist === info.artist && current.artUrl === info.artUrl) return;
  current = info;
  pushState(!attached.paused);
}

/**
 * Drop the session and let the foreground service stop.
 *
 * Worth doing promptly rather than leaving it to teardown: while the service
 * runs the WebView is deliberately kept awake in the background, which is
 * exactly the battery cost this whole feature exists to make WORTH paying. It
 * should not outlive the audio it is protecting.
 */
export function releaseLockScreenAudio(): void {
  detach?.();
  standDownWatch.disarm();
  sessionParked = false;
  detach = null;
  attached = null;
  current = null;
  // The player that dropped the stream to audio-only is going away, so nothing
  // would ever ask for the picture back: whatever plays the stream next (TV
  // screen mode's player, a remounted player) would get audio and no video.
  // Restore it on the way out. Exiting a stream is unaffected: the stream is
  // already cleared by then, and applyTransientQuality does nothing without one.
  if (downshifted) {
    void useAppStore.getState().applyTransientQuality(restoreQuality || 'best');
  }
  // Reset the downshift state with everything else. Leaving it set would make
  // the NEXT stream's first lock a no-op, because the guard would still think
  // we were already on the audio rendition.
  downshifted = false;
  restoreQuality = null;
  mediaSessionStop();
}
