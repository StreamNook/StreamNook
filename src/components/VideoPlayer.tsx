import { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { invoke } from '@tauri-apps/api/core';
import {
  closeSoloPopout,
  getSavedSoloPopoutAudio,
  isSoloPoppedOut,
  onSoloPopoutClosed,
  onSoloPopoutRetry,
  openSoloPopout,
  syncSoloPopout,
  useSoloPoppedOut,
} from '../utils/soloPopout';
import Hls from 'hls.js';
import Plyr from 'plyr';
// Plyr's CSS ships once, layered, via globals.css (@import ... layer(vendor));
// a second unlayered copy here would beat the app's control-bar overrides.
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, ShieldWarning } from 'phosphor-react';
import { Loader2, RefreshCcw, LayoutGrid, Clapperboard, Share2, Check, VolumeX, SkipForward, ListVideo } from 'lucide-react';
import { Heart, HeartBreak, ArrowLeft, CaretRight, X as XIcon } from 'phosphor-react';
import { mainChatRoom, useAppStore, type AutoReloadReason } from '../stores/AppStore';
import { streamProvider } from '../utils/streamProvider';
import { currentCategoryTarget } from '../utils/streamCategory';
import { makeKey } from '../utils/providerKey';
import { liveStillUrl, useMediaGlow } from '../utils/mediaGlow';
import { useContentZoom } from '../utils/contentZoom';
import { canGridProvider, gridRefusal } from '../types/providers';
import { t as translate, useT } from '../i18n';
import { formatNow, useFormat } from '../i18n/format';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { shareLinkFor } from '../utils/shareLink';
import { playerOverlayButtonOn } from '../utils/playerOverlayButtons';
import { usemultiNookStore } from '../stores/multiNookStore';
import { useChannelSocial } from '../hooks/useChannelSocial';
import { useLiveTagsWatch } from '../hooks/useLiveTagsWatch';
import { ARMED_DANGER_CLASS } from '../hooks/useConfirmPress';
import { PlayerTogether } from './PlayerTogether';
import StreamTitleWithEmojis from './StreamTitleWithEmojis';
import PlayerTagLine from './PlayerTagLine';
import PlayerStatsOverlay from './PlayerStatsOverlay';
import { loadStatsOverlayOpen, saveStatsOverlayOpen } from '../utils/statsOverlayState';
import OfflineRoomScreen, { OfflineRoomLivePill } from './OfflineRoomScreen';
import { useVodProgressReporter } from '../hooks/useVodProgressReporter';
import { skipMutedTarget, useMutedSegmentNotice } from '../hooks/useMutedSegmentNotice';
import { formatVodTime } from '../utils/vodProgress';
import { createLiveEdgeTracker } from '../utils/liveEdge';
import { isCodecFailure } from '../utils/codecFailure';
import BroadcastTimeline from './BroadcastTimeline';
import VodMutedMarks from './VodMutedMarks';
import { exactSeekPointer, injectPlyrControl } from '../utils/plyrControls';
import {
  buildLatencySnapshot,
  LATENCY_PILL_HTML,
  paintLatencyPill,
  type HlsLatencySource,
} from '../utils/streamBarLatency';
import { attachFineScrub } from '../utils/plyrFineScrub';
import { pickStoryboardVariant, storyboardToPlyrThumbnails, type PlyrThumbnailSet } from '../utils/storyboard';
import { useCurrentChapter } from '../hooks/useCurrentChapter';
import { usePlayerHeaderFit } from '../hooks/usePlayerHeaderFit';
import { useTitleBarAutoHide } from '../hooks/useTitleBarAutoHide';
import { headerTitleInsets } from '../utils/playerHeaderFit';
import VodChapterMarks from './VodChapterMarks';
import VodChaptersMenu from './VodChaptersMenu';
import { Tooltip } from './ui/Tooltip';
import { DonateButton } from './charity/DonateButton';
import { LiveAlertBell } from './LiveAlertBell';
import { TwitchVerifiedMark } from './ui/TwitchGlyph';
import { registerPlayerControls, type PlayerControls } from '../keybindings';
import { qualityLabel } from '../utils/quality';
import { adNote, shouldReshowNote, type AdNoteTone } from '../utils/adNote';
import { usePlaybackStatus, liveStatusFor } from '../stores/playbackStatus';
import { SOLO_STREAM_ID } from '../utils/linkAdapt';
import { prepareSettingsMenu } from '../utils/plyrSettingsMenu';
import { createStallReporter, reportSegment } from '../utils/linkAdapt';
import { SEAM_MAX_SECS, learnedLLCushion, rememberLLCushion } from '../utils/llCushion';

import { Logger } from '../utils/logger';
import { claimPlayerFullscreen, handOffPlayerFullscreen, plyrFullscreenI18n, syncTauriWindowFullscreen } from '../utils/windowFullscreen';
import { mountFullscreenChatButton } from '../utils/fullscreenChatButton';
import { startLatencyGovernor, DEFAULT_LATENCY_BAND } from '../utils/liveLatencyGovernor';
import { behindLiveFromEdge, edgeTargetForGap, resolveLiveEdgeGap, type LivePath } from '../utils/latency';
import { startLLDiagnostics, stopLLDiagnostics, llDiagNote, isLLDiagEnabled } from '../utils/llDiagnostics';
import {
  applyAudioBoost,
  releaseAudioGraphOnceGone,
  resolveAudioBoost,
  paintAudioBoostButton,
  audioBoostButtonHtml,
  AUDIO_GRAPH_SUPPORTED,
  AUDIO_GRAPH_REFUSAL_KEY,
} from '../utils/audioBoost';
import type { AudioBoostSettings, MutedRange, VodChapter } from '../types';
import { AudioBoostControls } from './AudioBoostFaders';
import { missingCodecsWords, missingTwitchCodecs } from '../utils/codecPreference';
import { liveKeyRewind } from '../utils/liveKeyRewind';

/** Whether this run already checked the video engine for Twitch's decoders. */
let codecsWarned = false;

// Module-scoped so <VideoPlayer key={streamUrl} /> remounts (quality switch,
// ad break, live-to-VOD rewind) keep the active stream's adjusted volume and
// any queued ArrowLeft rewind seconds (SN-900, SN-910).
const soloSessionAudio: { key: string | null; volume: number; lastNonZero: number } = {
  key: null,
  volume: 0.5,
  lastNonZero: 0.5,
};
let pendingLiveRewind: {
  channel: string;
  behindSecs: number;
  timer: ReturnType<typeof setTimeout> | null;
} | null = null;
let rewindInFlightChannel: string | null = null;
let queuedLiveRewind: { channel: string; secs: number } | null = null;

function cancelPendingLiveRewind() {
  if (pendingLiveRewind?.timer) clearTimeout(pendingLiveRewind.timer);
  pendingLiveRewind = null;
}

function launchLiveRewind(channel: string, behindSecs: number) {
  rewindInFlightChannel = channel;
  void useAppStore
    .getState()
    .rewindLive({ behindSecs })
    .finally(() => {
      if (rewindInFlightChannel === channel) {
        rewindInFlightChannel = null;
        if (!useAppStore.getState().liveRewind && queuedLiveRewind?.channel === channel) {
          queuedLiveRewind = null;
        }
      }
    });
}

/** A backward scrub on a live stream smaller than this is treated as a
 *  nudge, not a rewind request. */
const LIVE_SCRUB_HANDOFF_SECS = 3;
/** Past this far behind the edge the whole-segment path is force-seeked
 *  forward by hls.js (liveMaxLatencyDuration), so a scrub that lands beyond
 *  it cannot be served live and hands off to the recording. */
const LIVE_DVR_MAX_BEHIND_SECS = 55;
/** Stable empty list, so the muted-notice effect does not re-subscribe on
 *  every render of a stream that has no muted ranges. */
const NO_MUTED_RANGES: MutedRange[] = [];
/** On the parts origin the first frame plays this much (or more) further
 *  behind the edge than the cushion asks, because the first parts load
 *  while the edge keeps moving (measured: 0.3 s on a warm restart, 1.5 to
 *  2 s on a cold start). Past this, the first `playing` snaps forward into
 *  buffer that is already there instead of stretching audio for half a
 *  minute to catch up. */
const COLD_START_SNAP_MIN_SECS = 0.3;
/** The snap never runs the buffer closer to its end than this. */
const COLD_START_SNAP_RESERVE_SECS = 1.0;
/** How long after the first frame the snap keeps waiting for enough buffer. */
const COLD_START_SNAP_WINDOW_MS = 8000;
const NO_CHAPTERS: VodChapter[] = [];

const CHAPTERS_BUTTON_HTML =
  '<svg class="plyr__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H3"></path><path d="M10 12H3"></path><path d="M10 19H3"></path><path d="M15 12.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997a1 1 0 0 1-1.517-.86z"></path></svg>' +
  '<span class="sn-chapters-btn__label"></span>' +
  '<span class="plyr__tooltip" role="tooltip">Chapters</span>';


import { initialLiveButtonState, LIVE_BUTTON_HTML, paintLiveButton, type LiveButtonState } from '../utils/liveButton';
import { liveTickWanted, liveWake } from '../utils/liveWake';
import { liveReadoutRepair } from '../utils/liveReadoutRepair';
import { useFlat } from '../utils/lowPower';
import { setActiveVideo } from '../utils/activeVideo';
import { isWindowHidden, onWindowVisibility } from '../utils/windowVisibility';
import {
  clearPauseIntent,
  createPausePark,
  heldPause,
  notePauseIntent,
  unpauseBehaviorOf,
  windowedPauseTimings,
  type PausePark,
} from '../utils/pausePark';
import { followLiveAfterResync } from '../utils/liveResync';
import { HLS_START_CONFIG, resumeLoadAfterRecover, startLoadOnManifest } from '../utils/hlsStartLoad';
import { trackFragLoads, watchFirstMedia, watchStalls, watchWedge } from '../utils/stallWatchdog';
import { createRecovery, playerStillStuck } from '../utils/recovery';
import { IS_MAC, isMainWindow } from '../utils/platform';
import { useClipSessionStore } from '../stores/clipSessionStore';
import { takeSessionAudioCarry } from '../utils/sessionAudioCarry';
import {
  isOwnMuteEcho,
  noteSoloHoldMute,
  persistPlayerVolume,
  releaseSoloHoldMute,
  soloStartMuted,
  useMediaHeld,
} from '../utils/mediaHold';
import { attachPauseRoutes, releaseTypingFocus } from '../utils/pauseRoutes';
import { recognizeNowPlaying, announceSong, isQuietResult } from '../utils/songId';
import { SongsSplitButton } from './songs/SongsFlyout';
import { songsFlyoutOpen } from './songs/songsPopover';
import { toastLink } from './songs/songLinks';
import { openSongLink } from '../utils/songLinks';
import {
  ignoresPlayerMouse,
  createWheelAccumulator,
  stepVolume,
  toggleVolumeMute,
  aboutRevealNeedsShift,
  scrollVolumeOn,
  WHEEL_VOLUME_STEP,
} from '../utils/playerMouseControls';
import { PlayerVolumeOsd } from './PlayerVolumeOsd';
import { useVolumeOsd } from '../hooks/useVolumeOsd';
import { SevenTvAvatar } from './SevenTvAvatar';
import { sevenTvIdForStream } from '../services/sevenTvPictures';
import { recoverFromSequenceMismatch } from '../utils/hlsSequenceMismatch';
import {
  AUTO_RELOAD_CAP,
  clampToBufferedRange,
  recordAutoReloadAttempt,
  resetAutoReloadTrack,
} from '../utils/llPlaybackGuard';

/** Segments back from the live edge to sit on a non-Twitch stream, and the bounds
 *  that keeps it inside. hls.js's own default is 3, which is the right shape: it
 *  scales with the platform's segment length instead of assuming Twitch's. */
// 1.6 segments, not 3. Three segments is hls.js's conservative default and on
// YouTube's ~5s segments it parked the viewer 15s behind live. A whole segment
// must exist before it can be fetched at all, so ~1.5 is the practical floor for
// plain (non-LL) HLS; sitting just past it is the tightest ride that still has
// something in reserve. The stall ramp below is what makes this safe: a channel
// that cannot sustain it climbs until it is smooth, and remembers.
const PROVIDER_LIVE_SYNC_SEGMENTS = 1.6;
const PROVIDER_LIVE_SYNC_MIN = 4;
const PROVIDER_LIVE_SYNC_MAX = 30;
/** How far above its computed base a provider cushion may ramp on stalls. */
const PROVIDER_LIVE_SYNC_HEADROOM = 6;
/** Used until the manifest reveals the real segment length. Sized for YouTube's
 *  ~5s segments, which is the longest of the platforms in play. */
const PROVIDER_LIVE_SYNC_FALLBACK = 8;

function providerLiveSync(targetDuration: number | undefined): number {
  if (!targetDuration || !Number.isFinite(targetDuration) || targetDuration <= 0) {
    return PROVIDER_LIVE_SYNC_FALLBACK;
  }
  const want = targetDuration * PROVIDER_LIVE_SYNC_SEGMENTS;
  return Math.min(PROVIDER_LIVE_SYNC_MAX, Math.max(PROVIDER_LIVE_SYNC_MIN, want));
}

function noRewindWords(name: string | undefined): string {
  return name ? translate('video-player-no-rewind', { name }) : translate('video-player-no-rewind-unnamed');
}

function liveKeyNow(): string | null {
  const s = useAppStore.getState().currentStream;
  return s ? makeKey(streamProvider(s), s.user_login ?? s.user_name ?? '') : null;
}

const VideoPlayer = () => {
  const t = useT();
  const fmt = useFormat();
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<Plyr | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const createSeqRef = useRef(0);
  const latencyGovernorStopRef = useRef<(() => void) | null>(null);
  const behindLiveWatchdogRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressUpdateIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Actions are stable for the store's lifetime, so take them without
  // subscribing; state goes through a shallow-compared selector. This component
  // is mounted for the whole session, and a bare `useAppStore()` re-rendered it
  // on every unrelated store tick (toasts, mod logs, drops polling).
  const { getAvailableQualities, changeStreamQuality, handleStreamOffline, reloadStreamAndChat, restartStream, exitStream, toggleHome, setHomeActiveTab, setHomeSelectedCategory, createClip, openStreamerMedia, leaveOfflineRoomVod, openStreamCategory } = useAppStore.getState();
  const { streamUrl, settings, activeQuality, sourceQuality, adSource, isAutoSwitching, currentStream, isRestartingStream, isHomeActive, streamOriginCategory, isAuthenticated, currentMediaType, originalMediaUrl, vodPlayback, liveRewind, liveRewindAvailable, liveRewindAnchor, liveLeftOffSecs } = useAppStore(
    useShallow((s) => ({
      streamUrl: s.streamUrl,
      settings: s.settings,
      activeQuality: s.activeQuality,
      sourceQuality: s.sourceQuality,
      adSource: s.adSource,
      isAutoSwitching: s.isAutoSwitching,
      currentStream: s.currentStream,
      isRestartingStream: s.isRestartingStream,
      isHomeActive: s.isHomeActive,
      streamOriginCategory: s.streamOriginCategory,
      isAuthenticated: s.isAuthenticated,
      currentMediaType: s.currentMediaType,
      originalMediaUrl: s.originalMediaUrl,
      vodPlayback: s.vodPlayback,
      liveRewind: s.liveRewind,
      liveRewindAvailable: s.liveRewindAvailable,
      liveRewindAnchor: s.liveRewindAnchor,
      liveLeftOffSecs: s.liveLeftOffSecs,
    })),
  );
  // Which platform is playing. Twitch runs the full path below; the ad-source
  // badge, clipping, drops, entitlement and the low-latency origin are all
  // Twitch-contractual and stay gated on this.
  const isTwitchStream = streamProvider(currentStream) === 'twitch';

  // Tint this container from whatever is playing in it. Composite key, never a
  // bare login: the same channel on two providers is two different streams.
  // Keyed whenever something is playing: `currentStream` is not guaranteed for
  // every playback path, and with no key the sampler disables itself.
  const glowKey = streamUrl
    ? currentStream
      ? makeKey(streamProvider(currentStream), currentStream.user_login ?? currentStream.user_name ?? '')
      : 'player:main'
    : null;

  // Immersive mode needs the bands, so it needs sampling on at all. Turning
  // the glow off turns this off with it rather than leaving a dead toggle.
  // Performance mode's flat look stops the sampler too; the setting itself is
  // untouched, and the first reading after it ends lands whole.
  const flat = useFlat();
  const glowOn = settings?.media_glow !== false && !flat;
  const immersive = glowOn && settings?.immersive_glow === true && !!streamUrl;

  // Only immersive mode needs the decoder-driven rate. With the strip off
  // nothing on screen changes faster than the card rim, so the sampler stays
  // on its once-a-second path.
  // macOS reads the colour from the preview image, never the live picture.
  const glowStill =
    currentMediaType === 'live' ? liveStillUrl(streamProvider(currentStream), currentStream?.user_login) : null;
  useMediaGlow(videoRef, containerRef, glowKey, glowOn, immersive, glowStill);
  // A TikTok co-host LIVE draws its picture in a band across a 9:16 frame, the
  // rest black; zoom to that band so the people fill the player. The channel
  // routes Rust's co-host layout events to this player.
  const isTikTokLive = streamProvider(currentStream) === 'tiktok' && currentMediaType === 'live';
  useContentZoom(videoRef, isTikTokLive, isTikTokLive ? (currentStream?.user_login ?? null) : null);
  // Platform vocabulary. On YouTube the free relationship is "Subscribe" and the
  // paid one is "Join", the inverse of Twitch's words, so a button labelled
  // "Subscribe" there would point a viewer at the paid page.
  const youtube = streamProvider(currentStream) === 'youtube';
  // Clippable: a live broadcast, or any VOD that's loaded — including the latest
  // VOD auto-loaded into the offline-chat space (still currentMediaType
  // 'offline_chat', but a real VOD is playing, exposed via originalMediaUrl).
  // Clip creation is a Helix call, so it is Twitch-only.
  const canClip =
    isTwitchStream &&
    (currentMediaType === 'live' || (!!originalMediaUrl && /\/videos\/\d+/.test(originalMediaUrl)));
  const clipEditorOpen = useClipSessionStore((s) => s.state.view !== null) && isMainWindow();
  // Stabilize handleStreamOffline in a ref so createPlayer's identity stays stable.
  // Without this, every Zustand set() call recreates handleStreamOffline, which changes
  // createPlayer's reference, which re-fires the player creation effect — causing double
  // player creation and breaking WebView2's hardware decoder for clip playback.
  const handleStreamOfflineRef = useRef(handleStreamOffline);
  handleStreamOfflineRef.current = handleStreamOffline;
  const playerSettings = settings.video_player;
  // Store settings in a ref so createPlayer doesn't need to depend on them
  // This prevents player recreation when volume/muted settings change
  const playerSettingsRef = useRef(playerSettings);
  playerSettingsRef.current = playerSettings;
  // The wheel accumulator turns a trackpad's stream of tiny deltas into whole volume steps.
  const { osd, showOsd } = useVolumeOsd();
  const wheelAccumRef = useRef(createWheelAccumulator());
  // Store isAutoSwitching in a ref so createPlayer can access the latest value
  // without triggering function recreation (which causes black screen/audio glitch)
  const isAutoSwitchingRef = useRef(isAutoSwitching);
  isAutoSwitchingRef.current = isAutoSwitching;
  const isLiveRef = useRef<boolean>(true);
  const userInitiatedPauseRef = useRef<boolean>(false);
  const pauseParkRef = useRef<PausePark | null>(null);
  const resyncStopRef = useRef<(() => void) | null>(null);
  const parkOnPauseRef = useRef<(() => void) | null>(null);
  const [availableQualities, setAvailableQualities] = useState<string[]>([]);
  const [stoppedUrl, setStoppedUrl] = useState<string | null>(null);
  if (stoppedUrl !== null && stoppedUrl !== streamUrl) setStoppedUrl(null);
  // Tracked as STATE (not just the playerRef) so the quality-menu effect
  // re-runs the moment the player is created: the quality list can arrive
  // before Plyr exists, and a ref alone would never re-fire the effect.
  const [playerReady, setPlayerReady] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  // The ref lets the settings-menu injection read the latest value; persisted
  // in localStorage so stats stay open across stream refreshes and switches.
  const [showStats, setShowStats] = useState<boolean>(loadStatsOverlayOpen);
  const toggleStats = useCallback(() => {
    setShowStats((prev) => {
      const next = !prev;
      saveStatsOverlayOpen(next);
      return next;
    });
  }, []);
  const toggleStatsRef = useRef(toggleStats);
  toggleStatsRef.current = toggleStats;
  const showStatsRef = useRef(showStats);
  showStatsRef.current = showStats;
  const showStreamBarLatency = useAppStore((s) => s.settings.video_player?.show_stream_bar_latency ?? true);
  const alwaysShowStreamInfo = useAppStore((s) => s.settings.video_player?.always_show_stream_info === true);
  const alwaysShowStreamInfoRef = useRef(alwaysShowStreamInfo);
  alwaysShowStreamInfoRef.current = alwaysShowStreamInfo;
  const overlayVisible = alwaysShowStreamInfo || showOverlay;
  const latencyPillNodeRef = useRef<HTMLButtonElement | null>(null);
  const latencyComputedAtRef = useRef(0);
  const lastLatencyBufferingRef = useRef(false);
  const overlayTimerRef = useRef<NodeJS.Timeout | null>(null);
  const OVERLAY_HIDE_DELAY = 2600; // Match Plyr's native control hide timing (2.6s)

  // Mute the stream while the one media hold is on (a clip playing in the clip modal, the clip
  // editor, the Recap thank-you video: each carries its own audio) and put the viewer's saved
  // mute back when it ends (utils/mediaHold.ts).
  // A video (or a rewind) under the editor pauses and plays on when it closes, as on the phones.
  const clipHold = useMediaHeld();
  const holdsVideo = clipEditorOpen && (currentMediaType !== 'live' || !!liveRewind);
  const clipPausedRef = useRef(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (clipHold) {
      noteSoloHoldMute();
      video.muted = true;
      if (holdsVideo && !video.paused) {
        video.pause();
        clipPausedRef.current = true;
      }
      return;
    }
    // Back to the viewer's own choice, as saved (a player rebuilt during the hold started muted
    // and is put back here too).
    const savedMuted = releaseSoloHoldMute();
    if (savedMuted !== null) {
      // Sync ref before restoring mute so releasing a clip hold at 0% unmuted
      // does not look like a user unmute transition (SN-920).
      lastSyncedAudioRef.current = { volume: video.volume, muted: savedMuted };
      video.muted = savedMuted;
    }
    if (clipPausedRef.current) {
      clipPausedRef.current = false;
      void video.play().catch(() => {});
    }
  }, [clipHold, holdsVideo, streamUrl]);

  // Route the live audio through the optional compressor + makeup-gain graph.
  // Re-applied whenever the audio-boost settings change. While the feature has
  // never been turned on, this is a no-op and playback is left completely
  // untouched. MultiNook tiles apply the same setting to their own elements
  // (MultiNookCell).
  //
  // This player is keyed by stream URL, so every channel switch builds a new
  // <video>. An element that played through the graph stays alive until its
  // audio context is closed, so the element is handed back once it has actually
  // left the page. The check runs after cleanup rather than in it: a rehearsal
  // unmount (StrictMode) keeps the element in the page, and closing its context
  // then would silence a stream that is still playing.
  const audioBoostSettings = playerSettings?.audio_boost;
  const audioElRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = videoRef.current;
    const prev = audioElRef.current;
    if (prev && prev !== el) releaseAudioGraphOnceGone(prev);
    audioElRef.current = el;
    applyAudioBoost(el, resolveAudioBoost(audioBoostSettings));
  }, [audioBoostSettings, streamUrl, playerReady]);
  useEffect(
    () => () => {
      if (audioElRef.current) releaseAudioGraphOnceGone(audioElRef.current);
    },
    [],
  );

  // Expose the player element so the "/song" chat command (which runs outside
  // this component) can capture from the stream that's actually playing.
  useEffect(() => {
    setActiveVideo(videoRef.current);
    return () => setActiveVideo(null);
  }, [streamUrl, playerReady]);

  // The ref lets the injection effect paint the button's initial state without
  // re-running on every toggle.
  const resolvedBoost = resolveAudioBoost(audioBoostSettings);
  const audioBoostEnabled = resolvedBoost.enabled;
  const audioBoostEnabledRef = useRef(audioBoostEnabled);
  audioBoostEnabledRef.current = audioBoostEnabled;

  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const audioPanelRef = useRef<HTMLDivElement>(null);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const chaptersMenuRef = useRef<HTMLDivElement>(null);
  const currentChapterTitleRef = useRef<string | null>(null);

  // Reads fresh state so a rapid edit never clobbers a concurrent change.
  const applyBoostPatch = (patch: Partial<AudioBoostSettings>) => {
    const { settings: s, updateSettings } = useAppStore.getState();
    const current = s.video_player;
    const resolved = resolveAudioBoost(current?.audio_boost);
    updateSettings({
      ...s,
      video_player: { ...current, audio_boost: { ...resolved, ...patch } },
    });
  };

  // Plyr's `controls` option only accepts its built-in items, so the button is
  // added to the DOM directly. The control bar can appear after this fires, so
  // it retries until the DOM exists and guards against double-insertion.
  useEffect(() => {
    if (!playerReady || !AUDIO_GRAPH_SUPPORTED) return;
    const container = containerRef.current;
    if (!container) return;
    let attempts = 0;
    let cancelled = false;
    const inject = () => {
      if (cancelled) return;
      const controls = container.querySelector('.plyr__controls');
      if (!controls) {
        if (attempts++ < 25) setTimeout(inject, 200);
        return;
      }
      if (controls.querySelector('[data-streamnook-audioboost]')) return;

      const btn = document.createElement('button');
      btn.className = 'plyr__controls__item plyr__control';
      btn.type = 'button';
      btn.setAttribute('data-streamnook-audioboost', '');
      btn.innerHTML = audioBoostButtonHtml(t);
      btn.addEventListener('click', () => setAudioPanelOpen((o) => !o));

      const volume = controls.querySelector('.plyr__volume');
      if (volume && volume.parentElement === controls) {
        volume.insertAdjacentElement('afterend', btn);
      } else {
        const menu = controls.querySelector('.plyr__menu');
        if (menu) controls.insertBefore(btn, menu);
        else controls.appendChild(btn);
      }
      paintAudioBoostButton(btn, audioBoostEnabledRef.current, t);
    };
    inject();
    return () => {
      cancelled = true;
    };
  }, [playerReady, t]);

  // The chat button, just before the full screen button. Shown only in the
  // player's full screen (globals.css); brings chat up over the video.
  useEffect(() => {
    if (!playerReady) return;
    const container = containerRef.current;
    if (!container) return;
    return mountFullscreenChatButton(container);
  }, [playerReady]);

  useEffect(() => {
    const btn = containerRef.current?.querySelector('[data-streamnook-audioboost]');
    paintAudioBoostButton(btn ?? null, audioBoostEnabled, t);
  }, [audioBoostEnabled, playerReady, t]);

  // The LIVE button's state is painted by the 4 Hz half of updateLiveTimeDisplay.
  const isLiveStream = currentMediaType === 'live';
  useEffect(() => {
    if (!playerReady || !isLiveStream) return;
    const container = containerRef.current;
    if (!container) return;
    return injectPlyrControl(container, {
      attr: 'data-streamnook-live',
      className: 'sn-live-btn',
      html: LIVE_BUTTON_HTML,
      onClick: () => liveActionRef.current(),
      place: (controls) => {
        // After the LAST time node: a rewound recording also shows Plyr's
        // duration, and Plyr draws its separator between adjacent time nodes.
        const times = controls.querySelectorAll(':scope > .plyr__time');
        const last = times[times.length - 1];
        if (last) return { after: last };
        const progress = controls.querySelector('.plyr__progress__container');
        return progress ? { after: progress } : null;
      },
      onInserted: (btn) => {
        liveBtnNodeRef.current = btn;
        const initial = initialLiveButtonState({
          rewound: !!useAppStore.getState().liveRewind,
          paused: videoRef.current?.paused ?? true,
          last: liveStateRef.current,
        });
        liveStateRef.current = initial;
        paintLiveButton(btn, initial, t);
      },
    });
  }, [playerReady, isLiveStream, t]);

  const liveUptimeNodeRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!playerReady || !isLiveStream || liveRewind) return;
    const container = containerRef.current;
    if (!container) return;
    const controls = container.querySelector<HTMLElement>('.plyr__controls');
    if (!controls) return;
    controls.querySelector('[data-streamnook-uptime]')?.remove();
    const span = document.createElement('span');
    span.className = 'plyr__time sn-live-uptime';
    span.setAttribute('data-streamnook-uptime', '');
    span.setAttribute('aria-label', 'Stream uptime');
    span.hidden = true;
    const currentNode = controls.querySelector(':scope > .plyr__time--current');
    const liveBtn = controls.querySelector('[data-streamnook-live]');
    if (currentNode) currentNode.insertAdjacentElement('afterend', span);
    else if (liveBtn) liveBtn.insertAdjacentElement('beforebegin', span);
    else controls.appendChild(span);
    liveUptimeNodeRef.current = span;
    return () => {
      if (liveUptimeNodeRef.current === span) liveUptimeNodeRef.current = null;
      span.remove();
    };
  }, [playerReady, isLiveStream, liveRewind]);

  // Rewound: the rAF loop is off (Plyr runs the recording as a VOD), so the
  // button is told directly.
  useEffect(() => {
    if (!liveRewind) return;
    const btn = containerRef.current?.querySelector<HTMLButtonElement>('[data-streamnook-live]');
    liveStateRef.current = 'behind';
    if (btn) paintLiveButton(btn, 'behind', t);
  }, [liveRewind, playerReady, t]);

  const statsAvailable =
    currentMediaType === 'live' && !liveRewind && !!streamUrl && streamUrl !== 'offline';

  // Live latency pill beside LIVE: glanceable tabular seconds behind live with
  // color-coded health state. Left-click jumps to live; Shift+click, right-click,
  // or Shift+Enter/Shift+Space toggles the full stats overlay. Painted directly
  // on DOM nodes inside updateLiveTimeDisplay (zero React re-renders per frame).
  useEffect(() => {
    const container = containerRef.current;
    if (!playerReady || !statsAvailable || !showStreamBarLatency || !container) {
      if (latencyPillNodeRef.current) {
        latencyPillNodeRef.current.remove();
        latencyPillNodeRef.current = null;
      }
      container?.querySelector('[data-streamnook-latency]')?.remove();
      return;
    }
    let insertedBtn: HTMLButtonElement | null = null;
    let narrowObserver: ResizeObserver | null = null;
    const syncNarrow = (btn: HTMLButtonElement) => {
      const next = container.clientWidth > 0 && container.clientWidth <= 560 ? 'true' : 'false';
      if (btn.dataset.narrow !== next) btn.dataset.narrow = next;
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      toggleStatsRef.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        e.stopPropagation();
        toggleStatsRef.current();
      }
    };
    const cancel = injectPlyrControl(container, {
      attr: 'data-streamnook-latency',
      className: 'sn-latency-pill',
      html: LATENCY_PILL_HTML,
      onClick: (e) => {
        const video = container.querySelector('video');
        if (e.shiftKey) {
          toggleStatsRef.current();
        } else if (video?.paused) {
          void video.play().catch(() => {});
        } else {
          liveActionRef.current();
        }
      },
      place: (controls) => {
        const liveBtn = controls.querySelector('[data-streamnook-live]');
        if (liveBtn) return { after: liveBtn };
        const times = controls.querySelectorAll(':scope > .plyr__time');
        const last = times[times.length - 1];
        if (last) return { after: last };
        const progress = controls.querySelector('.plyr__progress__container');
        return progress ? { after: progress } : null;
      },
      onInserted: (btn) => {
        insertedBtn = btn;
        btn.hidden = true;
        syncNarrow(btn);
        if (typeof ResizeObserver !== 'undefined') {
          narrowObserver = new ResizeObserver(() => syncNarrow(btn));
          narrowObserver.observe(container);
        }
        btn.addEventListener('contextmenu', onContextMenu);
        btn.addEventListener('keydown', onKeyDown);
        latencyPillNodeRef.current = btn;
        latencyComputedAtRef.current = 0;
        const snap = buildLatencySnapshot({
          hls: hlsRef.current as unknown as HlsLatencySource | null,
          video: videoRef.current,
          buffering: bufferingRef.current,
          paused: videoRef.current?.paused ?? false,
          statsOpen: showStatsRef.current,
          t,
        });
        paintLatencyPill(btn, snap);
      },
    });
    return () => {
      cancel();
      narrowObserver?.disconnect();
      if (insertedBtn) {
        insertedBtn.removeEventListener('contextmenu', onContextMenu);
        insertedBtn.removeEventListener('keydown', onKeyDown);
        insertedBtn.remove();
      } else {
        container.querySelector('[data-streamnook-latency]')?.remove();
      }
      if (latencyPillNodeRef.current === insertedBtn) {
        latencyPillNodeRef.current = null;
      }
    };
  }, [playerReady, statsAvailable, showStreamBarLatency, t]);

  useEffect(() => {
    const pill = latencyPillNodeRef.current;
    if (!pill || !pill.isConnected) return;
    const snap = buildLatencySnapshot({
      hls: hlsRef.current as unknown as HlsLatencySource | null,
      video: videoRef.current,
      buffering: bufferingRef.current,
      paused: videoRef.current?.paused ?? false,
      statsOpen: showStats,
      t,
    });
    paintLatencyPill(pill, snap);
  }, [showStats, t]);

  // Capture phase so it runs before the player's own pointer handlers; the
  // toggle itself is excluded so it can open and close the panel cleanly.
  useEffect(() => {
    if (!audioPanelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Handled: the same press must not also leave full screen.
      e.preventDefault();
      setAudioPanelOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      const panel = audioPanelRef.current;
      const btn = containerRef.current?.querySelector('[data-streamnook-audioboost]');
      const target = e.target as Node;
      if (panel && !panel.contains(target) && !(btn && btn.contains(target))) {
        setAudioPanelOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown, true);
    };
  }, [audioPanelOpen]);

  useEffect(() => {
    setAudioPanelOpen(false);
    setChaptersOpen(false);
  }, [streamUrl]);

  const [showStreamNote, setShowStreamNote] = useState(false);
  const liveAdStatus = usePlaybackStatus((s) => liveStatusFor(s.byStream, SOLO_STREAM_ID, currentStream?.user_login));
  const streamNote = useMemo(
    () => (adSource ? adNote(adSource, liveAdStatus, activeQuality, settings.quality, t) : null),
    [adSource, liveAdStatus, activeQuality, settings.quality, t],
  );
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteToneRef = useRef<AdNoteTone | null>(null);
  const noteShownAtRef = useRef(0);
  const flashStreamNote = useCallback(() => {
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteShownAtRef.current = Date.now();
    setShowStreamNote(true);
    noteTimerRef.current = setTimeout(() => setShowStreamNote(false), 6000);
  }, []);
  useEffect(() => {
    if (!(streamUrl && currentMediaType === 'live' && adSource)) {
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
      setShowStreamNote(false);
      return;
    }
    flashStreamNote();
    return () => {
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    };
  }, [streamUrl, currentMediaType, adSource, flashStreamNote]);
  const streamNoteTone = streamNote?.tone ?? null;
  useEffect(() => {
    const prev = noteToneRef.current;
    noteToneRef.current = streamNoteTone;
    if (!streamNoteTone || !(streamUrl && currentMediaType === 'live')) return;
    if (shouldReshowNote(prev, streamNoteTone, noteShownAtRef.current, Date.now())) flashStreamNote();
  }, [streamNoteTone, streamUrl, currentMediaType, flashStreamNote]);

  const volumeDebounceRef = useRef<NodeJS.Timeout | null>(null);
  // True when browser autoplay policy forced muted start (SN-787): never persist
  // that synthetic mute to settings, and clear it the instant the user unmutes.
  const autoplayMutedRef = useRef<boolean>(false);
  // Tracks the last volume/muted values applied or persisted so async settings
  // save echoes never overwrite an in-flight user unmute click (SN-787).
  const lastSyncedAudioRef = useRef<{ volume: number; muted: boolean }>({
    volume: playerSettings.volume,
    muted: playerSettings.muted,
  });
  // Tracks the configured Start volume separately from the live player slider
  // so muting/unmuting never snaps an adjusted stream volume back to Start volume,
  // while dragging Start volume in Settings still updates the active player (SN-900).
  const lastStartVolumeRef = useRef<number>(playerSettings.volume);
  const resolveAudioSessionKey = () => {
    const s = useAppStore.getState();
    if ((s.currentMediaType === 'live' || s.liveRewind) && s.currentStream) {
      return `live:${streamProvider(s.currentStream)}:${s.currentStream.user_login.toLowerCase()}`;
    }
    if (s.originalMediaUrl) return `${s.currentMediaType}:${s.originalMediaUrl}`;
    if (s.streamUrl && s.streamUrl !== 'offline') return `${s.currentMediaType}:${s.streamUrl}`;
    return null;
  };
  const recordSessionVolume = (v: number) => {
    soloSessionAudio.volume = v;
    if (v > 0) soloSessionAudio.lastNonZero = v;
  };
  const unmuteFallbackVolume = () =>
    soloSessionAudio.lastNonZero > 0
      ? soloSessionAudio.lastNonZero
      : playerSettingsRef.current.volume > 0
        ? playerSettingsRef.current.volume
        : 0.5;
  const bufferGateTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const onPlayingRef = useRef<(() => void) | null>(null);
  const onLoadedMetadataRef = useRef<(() => void) | null>(null);
  const onSeekingRef = useRef<(() => void) | null>(null);
  const onWaitingRef = useRef<(() => void) | null>(null);
  const onFirstPlayingRef = useRef<(() => void) | null>(null);
  const onPlayingFlagRef = useRef<(() => void) | null>(null);
  const onTimeUpdateRef = useRef<(() => void) | null>(null);
  const mp4CleanupRef = useRef<(() => void) | null>(null);
  const linkReportRef = useRef<{ stalls: ReturnType<typeof createStallReporter>; listeners: AbortController } | null>(null);
  const lastPlayheadRef = useRef<number>(0);

  // Follow + subscribe state and actions for the current channel. Shared with
  // the focused MultiNook tile via useChannelSocial so both overlays behave
  // identically (follow/unfollow, subscribe window, resub/gift detection).
  const {
    isFollowing,
    followLoading,
    checkingFollowStatus,
    heartDropAnimation,
    handleFollowClick,
    unfollowArmed,
    disarmUnfollow,
    isSubscribed,
    hasSubHistory,
    cumulativeMonths,
    subscriberBadgeUrl,
    subscriberBadgePending,
    handleSubscribeClick,
    offersMembership,
    membershipTier,
    membershipDuration,
    charity,
    handleDonateClick,
  } = useChannelSocial({
    userId: currentStream?.user_id,
    userLogin: currentStream?.user_login,
    userName: currentStream?.user_name,
  });

  // The tag chips' own live-only watch (SN-298): here, not in the overlay,
  // which mounts and unmounts with every hover.
  useLiveTagsWatch();

  const [isRestarting, setIsRestarting] = useState(false);

  // The note's bars and its "Stop listening" come from the window's one
  // listening state (SongsSplitButton reads it).
  const handleIdentifySong = useCallback(async () => {
    const addToast = useAppStore.getState().addToast;
    // The room the answer goes to, as the listening starts: a viewer who
    // switches channels meanwhile does not get it in the new chat.
    const room = mainChatRoom();
    const result = await recognizeNowPlaying(videoRef.current, { room });
    if (isQuietResult(result)) return;
    // The clickable card goes into the playing stream's chat (where the links
    // live). Once it is there a toast would only repeat it: the answer just
    // joins the island's history. With no chat to post in, the toast is the
    // answer.
    const islandOnly = announceSong(result, room);
    if (result.status === 'match') {
      const s = result.song;
      const link = toastLink(s, translate);
      addToast(
        s.album
          ? translate('video-player-song-toast-album', { title: s.title, artist: s.artist, album: s.album })
          : translate('video-player-song-toast', { title: s.title, artist: s.artist }),
        'success',
        link
          ? {
              label: link.label,
              onClick: () => {
                void openSongLink(link.url);
              },
            }
          : undefined,
        { avatarUrl: s.album_art ?? undefined, songKey: s.key ?? undefined, islandOnly },
      );
    } else if (result.status === 'no-match') {
      addToast(translate('video-player-song-unknown'), 'info', undefined, { islandOnly });
    } else {
      addToast(result.message, 'error', undefined, { islandOnly });
    }
  }, []);

  const overlayButtonOn = (id: string) =>
    playerOverlayButtonOn(settings.player_overlay_buttons, id);

  const [shareCopied, setShareCopied] = useState(false);
  const handleSharePlayer = async () => {
    if (!currentStream?.user_login) return;
    try {
      await navigator.clipboard.writeText(await shareLinkFor(currentStream));
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1400);
    } catch (err) {
      Logger.error('[VideoPlayer] Failed to copy share link:', err);
    }
  };

  const fatalErrorCountRef = useRef<number>(0);
  const manifestErrorCountRef = useRef<number>(0);
  const nonFatalErrorCountRef = useRef<number>(0);
  const lastErrorTimeRef = useRef<number>(0);
  const lastSuccessfulPlayRef = useRef<number>(0);
  const lastFragLoadedTimeRef = useRef<number>(0);
  const maxFatalErrorsBeforeOffline = 5;
  const maxManifestErrorsBeforeOffline = 4;
  const maxNonFatalErrorsBeforeOffline = 8;
  const errorResetTimeMs = 30000;
  const minPlayTimeBeforeOfflineMs = 5000;
  const noFragmentTimeoutMs = 15000;

  // Drop any pending pause on unmount so it can't count after the player is
  // gone and wrongly gate a newly opened stream's earning off (Rust's
  // services/earning_gate.rs).
  useEffect(() => {
    return () => {
      invoke('report_player_state', { state: 'teardown' }).catch(() => {});
    };
  }, []);

  // Clips and VODs serve a single MP4, so they get no quality switching.
  useEffect(() => {
    if (streamUrl && currentMediaType === 'live') {
      getAvailableQualities().then(qualities => {
        if (qualities.length > 0) {
          setAvailableQualities(qualities);
          Logger.debug('[Quality] Fetched from resolver:', qualities);
        }
      });
    } else {
      setAvailableQualities([]);
    }
  }, [streamUrl, getAvailableQualities, currentMediaType]);

  const updateQualityMenu = useCallback(() => {
    const container = containerRef.current;
    if (!container || availableQualities.length === 0) return;

    // Reflect the quality actually playing (activeQuality) in the menu state,
    // not the saved preference (settings.quality). They diverge whenever the
    // resolver fell back to the closest available quality because the
    // saved preference wasn't offered for this stream.
    // "Auto" adapting to the link is still "auto" in the menu, whatever
    // rendition it plays right now (Rust names that in `autoQuality`).
    const autoNow = useAppStore.getState().autoQuality;
    const displayedQuality = autoNow ? 'auto' : (activeQuality ?? settings.quality);

    Logger.debug('[Quality] Setting up menu with available qualities:', availableQualities);
    Logger.debug('[Quality] Active quality:', activeQuality, 'saved preference:', settings.quality);

    let attempts = 0;
    const buildMenu = () => {
      const settingsMenu = container.querySelector('.plyr__menu');
      if (!settingsMenu) {
        // Plyr is created on hls.js MANIFEST_PARSED, which can land AFTER the
        // quality list resolves. Retry until the
        // menu DOM exists instead of bailing on the first miss.
        if (attempts++ < 25) {
          setTimeout(buildMenu, 200);
        } else {
          Logger.warn('[Quality] Could not find Plyr settings menu');
        }
        return;
      }

      const existingQualityMenu = settingsMenu.querySelector('[data-quality-menu]');
      if (existingQualityMenu) {
        existingQualityMenu.remove();
      }

      const existingQualityButton = settingsMenu.querySelector('[data-plyr="quality"]');
      if (existingQualityButton) {
        existingQualityButton.remove();
      }

      const currentQualityDisplay = qualityLabel(displayedQuality, t, autoNow, undefined, sourceQuality);

      const settingsHome = settingsMenu.querySelector('[role="menu"]');
      if (settingsHome) {
        const qualityMenuItem = document.createElement('button');
        // --forward: the same chevron Speed's row has, since both open a list.
        qualityMenuItem.className = 'plyr__control plyr__control--forward';
        qualityMenuItem.setAttribute('data-plyr', 'quality');
        qualityMenuItem.setAttribute('type', 'button');
        qualityMenuItem.setAttribute('role', 'menuitem');
        qualityMenuItem.innerHTML = `
          <span>Quality<span class="plyr__menu__value">${currentQualityDisplay}</span></span>
        `;

        qualityMenuItem.addEventListener('click', () => {
          const qualitySubmenu = settingsMenu.querySelector('[data-quality-menu]');
          if (qualitySubmenu) {
            settingsHome.setAttribute('hidden', '');
            qualitySubmenu.removeAttribute('hidden');
          }
        });

        const speedOption = settingsHome.querySelector('[data-plyr="speed"]');
        if (speedOption) {
          settingsHome.insertBefore(qualityMenuItem, speedOption);
        } else {
          settingsHome.appendChild(qualityMenuItem);
        }

        const qualitySubmenu = document.createElement('div');
        qualitySubmenu.setAttribute('role', 'menu');
        qualitySubmenu.setAttribute('data-quality-menu', '');
        qualitySubmenu.setAttribute('hidden', '');
        qualitySubmenu.innerHTML = `
          <button class="plyr__control plyr__control--back" type="button" data-plyr="back">
            <span>Quality</span>
          </button>
          ${availableQualities.map(quality => `
            <button 
              class="plyr__control" 
              type="button" 
              data-quality="${quality}"
              role="menuitemradio"
              aria-checked="${quality.toLowerCase() === displayedQuality.toLowerCase() ? 'true' : 'false'}"
            >
              <span>${qualityLabel(quality, t, undefined, undefined, sourceQuality)}</span>
            </button>
          `).join('')}
        `;

        const menuContainer = settingsMenu.querySelector('.plyr__menu__container');
        if (menuContainer) {
          menuContainer.appendChild(qualitySubmenu);
        }

        const backBtn = qualitySubmenu.querySelector('[data-plyr="back"]');
        backBtn?.addEventListener('click', () => {
          qualitySubmenu.setAttribute('hidden', '');
          settingsHome.removeAttribute('hidden');
        });

        qualitySubmenu.querySelectorAll('[data-quality]').forEach(btn => {
          if (btn.getAttribute('data-plyr') === 'back') return;

          btn.addEventListener('click', async () => {
            const selectedQuality = btn.getAttribute('data-quality');
            if (!selectedQuality) return;

            Logger.debug(`[Quality] User selected: ${selectedQuality}`);

            qualitySubmenu.querySelectorAll('[data-quality]').forEach(b => {
              if (b.getAttribute('data-plyr') === 'back') return;
              b.setAttribute('aria-checked', 'false');
            });
            btn.setAttribute('aria-checked', 'true');

            const qualityValueSpan = settingsHome.querySelector('[data-plyr="quality"] .plyr__menu__value');
            if (qualityValueSpan) {
              qualityValueSpan.textContent = qualityLabel(selectedQuality, t, undefined, undefined, sourceQuality);
            }

            qualitySubmenu.setAttribute('hidden', '');
            settingsHome.removeAttribute('hidden');

            await changeStreamQuality(selectedQuality);
          });
        });
      }
    };
    buildMenu();
  }, [availableQualities, settings.quality, activeQuality, sourceQuality, changeStreamQuality, t]);

  const liveTimeNodeRef = useRef<HTMLElement | null>(null);
  const liveStartedAtRef = useRef<{ raw: string; ms: number } | null>(null);
  // Smoothed distance from the live edge. The raw `buffered.end - currentTime`
  // is a sawtooth that swings by a whole segment, which made this label flip
  // between LIVE and a timestamp, and the timestamp itself jump backwards,
  // several times a minute on a perfectly healthy stream. See utils/liveEdge.
  const liveEdgeRef = useRef(createLiveEdgeTracker());
  const liveTextComputedAtRef = useRef(0);
  const liveTextRef = useRef('LIVE');
  const liveAtLiveRef = useRef(true);
  const liveBtnNodeRef = useRef<HTMLButtonElement | null>(null);
  const liveStateRef = useRef<LiveButtonState>('live');
  const bufferingRef = useRef(false);
  const catchingUpUntilRef = useRef(0);
  const liveActionRef = useRef<() => void>(() => {});
  // The viewer scrubbed back inside the live buffer on purpose; the
  // low-latency watchdog must not "recover" them to the edge.
  const deliberateBehindRef = useRef(false);
  const stopLiveTick = useCallback(() => {
    if (progressUpdateIntervalRef.current !== null) {
      clearInterval(progressUpdateIntervalRef.current);
      progressUpdateIntervalRef.current = null;
    }
  }, []);
  const updateLiveTimeDisplay = useCallback(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container || !isLiveRef.current) return;

    // A hidden window shows nothing; the tick stops while it is hidden.
    if (isWindowHidden()) return;

    // Recomputes the readout and the LIVE button: on a 250 ms tick while the
    // video plays, and at once on play, pause and seeks. Plyr writes its own
    // playback clock into the same node on every timeupdate; liveReadoutRepair
    // (set up with the stream) puts ours back in the same task, before the frame
    // paints, so nothing here has to run every frame.
    const { currentMediaType, currentStream } = useAppStore.getState();
    if (currentMediaType !== 'live') {
      isLiveRef.current = false;
      stopLiveTick();
      return;
    }

    // The control-bar node is cached; a player rebuild replaces the control
    // bar, so revalidate via isConnected (cheap) and re-query only then.
    let currentTimeDisplay = liveTimeNodeRef.current;
    if (!currentTimeDisplay || !currentTimeDisplay.isConnected) {
      currentTimeDisplay = container.querySelector<HTMLElement>('.plyr__time--current');
      liveTimeNodeRef.current = currentTimeDisplay;
      // A rebuilt bar: apply the last known state at once rather than
      // letting Plyr's session clock show until the next 4 Hz tick.
      if (currentTimeDisplay) currentTimeDisplay.hidden = liveAtLiveRef.current;
      const btn = container.querySelector<HTMLButtonElement>('[data-streamnook-live]');
      liveBtnNodeRef.current = btn;
      if (btn) paintLiveButton(btn, liveStateRef.current, t);
    }
    if (currentTimeDisplay) {
      // The VALUE only changes about once a second. Recomputing it faster than
      // the 250 ms tick is what let the raw sawtooth reach the screen, so the
      // gate stays; it sits a little under the tick so a tick never skips, and
      // play, pause and seeks reset it to recompute at once.
      const now = performance.now();
      if (now - liveTextComputedAtRef.current >= 200) {
        liveTextComputedAtRef.current = now;
        let nextText: string | null = null;
        let nextUptimeText = '';
        const nextAtLive = !liveEdgeRef.current.isBehind(video);
        const formatClock = (secs: number) => {
          const clamped = Math.max(0, secs);
          const h = Math.floor(clamped / 3600);
          const m = Math.floor((clamped % 3600) / 60);
          const s = clamped % 60;
          return h > 0
            ? `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
            : `${m}:${s.toString().padStart(2, '0')}`;
        };
        const raw = currentStream?.started_at;
        let totalUptimeSecs: number | null = null;
        if (raw) {
          if (liveStartedAtRef.current?.raw !== raw) {
            liveStartedAtRef.current = { raw, ms: Date.parse(raw) };
          }
          const startedMs = liveStartedAtRef.current.ms;
          if (Number.isFinite(startedMs)) {
            totalUptimeSecs = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
            nextUptimeText = formatClock(totalUptimeSecs);
          }
        }
        if (!nextAtLive) {
          const behindSeconds = Math.floor(liveEdgeRef.current.behind(video));
          if (totalUptimeSecs !== null) {
            nextText = formatClock(totalUptimeSecs - behindSeconds);
          }
          if (nextText === null) {
            const mins = Math.floor(behindSeconds / 60);
            const secs = behindSeconds % 60;
            nextText = `-${mins}:${secs.toString().padStart(2, '0')}`;
          }
        }
        const store = useAppStore.getState();
        const atEdge = nextAtLive && !video.paused && !store.liveRewind && !store.isRestartingStream && !bufferingRef.current;
        let nextState: LiveButtonState = atEdge ? 'live' : 'behind';
        if (atEdge) catchingUpUntilRef.current = 0;
        else if (catchingUpUntilRef.current > now) nextState = 'catching-up';
        liveTextRef.current = nextText ?? '';
        liveAtLiveRef.current = nextAtLive;
        liveStateRef.current = nextState;
        // Plyr never touches `hidden` or the button, so both are written
        // here at 4 Hz; liveReadoutRepair only restores the text.
        if (currentTimeDisplay.hidden !== nextAtLive) currentTimeDisplay.hidden = nextAtLive;
        let uptimeNode = liveUptimeNodeRef.current;
        if (!uptimeNode || !uptimeNode.isConnected) {
          uptimeNode = container.querySelector<HTMLElement>('[data-streamnook-uptime]');
          liveUptimeNodeRef.current = uptimeNode;
        }
        if (uptimeNode) {
          const hideUptime = nextUptimeText.length === 0;
          if (uptimeNode.hidden !== hideUptime) uptimeNode.hidden = hideUptime;
          if (!hideUptime && uptimeNode.textContent !== nextUptimeText) {
            uptimeNode.textContent = nextUptimeText;
          }
        }
        const btn = liveBtnNodeRef.current;
        if (btn && btn.isConnected) paintLiveButton(btn, nextState, t);

        let latencyPill = latencyPillNodeRef.current;
        if (!latencyPill || !latencyPill.isConnected) {
          latencyPill = container.querySelector<HTMLButtonElement>('[data-streamnook-latency]');
          latencyPillNodeRef.current = latencyPill;
        }
        if (latencyPill) {
          const bufferingChanged = lastLatencyBufferingRef.current !== bufferingRef.current;
          if (bufferingChanged || now - latencyComputedAtRef.current >= 900) {
            lastLatencyBufferingRef.current = bufferingRef.current;
            latencyComputedAtRef.current = now;
            const snap = buildLatencySnapshot({
              hls: hlsRef.current as unknown as HlsLatencySource | null,
              video,
              buffering: bufferingRef.current,
              paused: video.paused,
              statsOpen: showStatsRef.current,
              t,
            });
            paintLatencyPill(latencyPill, snap);
          }
        }
      }
      const nextText = liveTextRef.current;
      // Behind the edge the readout is the broadcast timestamp. Written here
      // when it changes; Plyr's own clock, written between ticks, is undone by
      // liveReadoutRepair. Compare against what is ACTUALLY in the DOM, never a
      // cached copy of our own last write; reading textContent does not force
      // layout and the mismatch gate keeps steady-state writes at zero. At the
      // edge the node is hidden (set at 4 Hz above) and the LIVE button carries
      // the state.
      if (!liveAtLiveRef.current && currentTimeDisplay.textContent !== nextText) {
        currentTimeDisplay.textContent = nextText;
      }
    }
  }, [stopLiveTick, t]);

  const createPlayer = useCallback(async () => {
    if (!videoRef.current || !streamUrl) return;

    // Invalidation token closing the async-creation race: the awaits below
    // (LL probes) sit between the destroy-existing phase and `new Hls`, so two
    // overlapping invocations (React StrictMode's dev double-mount, or a fast
    // channel swap racing the deferred recreate) both pass the destroy phase
    // and BOTH construct; the one losing the ref assignment became an
    // unkillable zombie player that kept downloading the stream forever.
    // Any superseding invocation or teardown bumps the sequence; a stale
    // invocation aborts at the next checkpoint.
    const seq = ++createSeqRef.current;
    const video = videoRef.current;

    if (onPlayingRef.current) video.removeEventListener('playing', onPlayingRef.current);
    if (onLoadedMetadataRef.current) video.removeEventListener('loadedmetadata', onLoadedMetadataRef.current);
    if (onSeekingRef.current) video.removeEventListener('seeking', onSeekingRef.current);
    if (onTimeUpdateRef.current) video.removeEventListener('timeupdate', onTimeUpdateRef.current);
    mp4CleanupRef.current?.();
    mp4CleanupRef.current = null;

    if (bufferGateTimeoutRef.current) {
      clearTimeout(bufferGateTimeoutRef.current);
      bufferGateTimeoutRef.current = null;
    }
    if (volumeDebounceRef.current) {
      clearTimeout(volumeDebounceRef.current);
      volumeDebounceRef.current = null;
    }
    autoplayMutedRef.current = false;

    // From the ref so only a real settings change, not volume/muted, recreates the player.
    const currentSettings = playerSettingsRef.current;

    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch (e) {
        Logger.warn('Error destroying existing HLS:', e);
      }
      hlsRef.current = null;
    }

    // ALWAYS destroy existing Plyr instances before recreating!
    // This is explicitly required because Live streams and Clips/VODs have fundamentally
    // different control layouts (progress bars vs none). Reusing instances breaks the UI
    // and can cause phantom black overlays.
    if (playerRef.current) {
      handOffPlayerFullscreen(playerRef.current, { nextPlayerComing: streamUrl !== 'offline' });
      try {
        // CRITICAL: Clear video source BEFORE destroying Plyr.
        // Plyr.destroy() moves the <video> element out of its wrapper back to its
        // original DOM position. If the video is actively decoding (src is set),
        // this DOM re-parenting causes WebView2's hardware video decoder to lose
        // its DirectComposition surface — resulting in audio-but-no-video (black frame).
        video.pause();
        video.removeAttribute('src');
        video.load();
        playerRef.current.destroy();
      } catch (e) {
        Logger.warn('Error destroying existing Plyr:', e);
      }
      playerRef.current = null;
      setPlayerReady(false);
    }

    Logger.debug('Creating HLS.js player for URL:', streamUrl);

    if (streamUrl === 'offline') {
      Logger.debug('[Media] Stream is offline, skipping player creation');
      soloSessionAudio.key = null;
      return;
    }

    // Start volume applies whenever opening a fresh stream/channel/VOD; mid-stream
    // rebuilds (quality switch, ad break, live rewind) keep the current session volume (SN-900).
    const audioKey = resolveAudioSessionKey();
    const carriedByRaid = takeSessionAudioCarry() && soloSessionAudio.key !== null;
    const sameAudioSession = Boolean(audioKey && (soloSessionAudio.key === audioKey || carriedByRaid));
    const initialVolume = sameAudioSession
      ? soloSessionAudio.volume
      : currentSettings.volume;
    soloSessionAudio.key = audioKey;
    soloSessionAudio.volume = initialVolume;
    soloSessionAudio.lastNonZero = sameAudioSession
      ? soloSessionAudio.lastNonZero
      : initialVolume > 0
        ? initialVolume
        : 0.5;

    let urlWithoutQuery = streamUrl.toLowerCase();
    const queryIndex = urlWithoutQuery.indexOf('?');
    if (queryIndex !== -1) {
      urlWithoutQuery = urlWithoutQuery.substring(0, queryIndex);
    }
    const isMp4 = urlWithoutQuery.endsWith('.mp4');

    if (isMp4) {
      Logger.debug('[Media] MP4 stream detected, bypassing Hls.js and Plyr');
      isLiveRef.current = false;

      // MP4 clips use NATIVE <video> controls — NO Plyr.
      // Plyr wraps the <video> element by moving it inside a new container div. This DOM
      // re-parenting destroys WebView2's DirectComposition surface for the hardware video
      // decoder, resulting in audio-only playback (black/frozen frame). React 18 StrictMode
      // doubles the damage by running mount→cleanup→mount, causing TWO re-parenting cycles.
      // Native <video> avoids all of this — no DOM moves, no surface loss.
      video.controls = true;
      video.src = streamUrl;
      video.volume = initialVolume;
      const poppedOutNow = isSoloPoppedOut();
      video.muted = poppedOutNow ? true : soloStartMuted(currentSettings.muted);
      if (!poppedOutNow) {
        lastSyncedAudioRef.current = { volume: video.volume, muted: video.muted };
      }
      video.load();

      const onVolumeChange = () => {
        if (isSoloPoppedOut()) return;
        const wasMuted = (lastSyncedAudioRef.current?.muted ?? false) || autoplayMutedRef.current;
        if (wasMuted && !video.muted && video.volume === 0) {
          const restored = unmuteFallbackVolume();
          recordSessionVolume(restored);
          lastSyncedAudioRef.current = { volume: restored, muted: false };
          video.volume = restored;
          return;
        }
        if (autoplayMutedRef.current) {
          if (video.muted) {
            recordSessionVolume(video.volume);
            lastSyncedAudioRef.current = { volume: video.volume, muted: true };
            return;
          }
          autoplayMutedRef.current = false;
        }
        const v = video.volume;
        const m = video.muted;
        recordSessionVolume(v);
        lastSyncedAudioRef.current = { volume: v, muted: m };
        if (volumeDebounceRef.current) clearTimeout(volumeDebounceRef.current);
        volumeDebounceRef.current = setTimeout(() => persistPlayerVolume(v, m), 300);
      };
      const onEnterNativePip = () => {
        if (document.pictureInPictureElement === video) {
          void document.exitPictureInPicture().catch(() => {});
        }
        void toggleSoloPipRef.current();
      };
      const mp4Abort = new AbortController();
      video.addEventListener('volumechange', onVolumeChange, { signal: mp4Abort.signal });
      video.addEventListener('enterpictureinpicture', onEnterNativePip, { signal: mp4Abort.signal });
      mp4CleanupRef.current = () => mp4Abort.abort();

      if (currentSettings.autoplay && !poppedOutNow) {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            Logger.debug('[Media] MP4 autoplay failed, trying muted:', e);
            autoplayMutedRef.current = true;
            video.muted = true;
            video.play().catch(e2 => Logger.debug('[Media] Muted MP4 play also failed:', e2));
          });
        }
      }
      return;
    } else if (Hls.isSupported()) {
      Logger.debug('[HLS] HLS.js is supported, creating player...');

      // Is the relay's parts-based LL-HLS origin active for this channel? It is brought
      // up at stream start (before this runs), and `lowLatencyMode` can only be chosen at
      // construction, so resolve it now. The experimental-low-latency setting drives the
      // backend origin kill switch, so this single signal already reflects it: when the
      // setting is off (or the channel isn't low-latency) the origin is inactive and this
      // is false, and we use the stable whole-segment path (cushion + governor).
      // Skipped entirely for non-Twitch streams: the origin keys on Twitch's
      // prefetch tags, so it is never active for them and the probe would only
      // cost a round trip to reach the same answer. Read at call time (not from
      // the render closure) so this can never act on a stale platform.
      let isLowLatencyChannel = false;
      // VOD playback (finished, still recording, or a live rewind) as Rust
      // reported it via start_stream's `vod`. A recording VOD is a growing
      // EVENT playlist that hls.js reads as live, so every live mechanism
      // below is gated off this: otherwise it forced the playhead back to the
      // tail and killed seeking (GitHub #216).
      const vodStart = useAppStore.getState().vodPlayback;
      const isVodPlayback = !!vodStart;
      if (!isVodPlayback && streamProvider(useAppStore.getState().currentStream) === 'twitch') {
        try {
          isLowLatencyChannel = await invoke<boolean>('get_stream_low_latency');
        } catch { /* command unavailable / stream gone */ }
      }
      if (seq !== createSeqRef.current) {
        Logger.debug('[HLS] Player init superseded mid-probe; aborting this invocation');
        return;
      }
      Logger.debug(`[HLS] LL-HLS origin active=${isLowLatencyChannel}`);
      // The second relay fact: is this a low-latency BROADCAST (PREFETCH
      // hints) the origin did not take over? That ride is tighter and
      // thinner than a normal-latency one, and the automatic gap differs.
      let prefetchPresent = false;
      if (!isLowLatencyChannel && streamProvider(useAppStore.getState().currentStream) === 'twitch') {
        try {
          prefetchPresent = await invoke<boolean>('get_stream_prefetch_present');
        } catch { /* command unavailable / stream gone */ }
        if (seq !== createSeqRef.current) {
          Logger.debug('[HLS] Player init superseded mid-probe; aborting this invocation');
          return;
        }
      }
      const livePath: LivePath = isLowLatencyChannel ? 'll' : prefetchPresent ? 'promotion' : 'plain';

      // The viewer's preferred behind-live target (displayed seconds), converted to the
      // real cushion/governor value PER PATH so the displayed number tracks the setting
      // either way: on the parts path the edge trails the broadcaster by a measured
      // delay (so the edge target is that much lower), while the plain whole-segment
      // path shows hls.latency directly (so target the number as-is). This applies on EVERY channel — a
      // normal-latency broadcast just can't always sustain the tightest values (whole
      // segments arrive with delivery jitter), so the per-channel stall-adaptive cushion
      // settles it where that channel stays smooth.
      const llTargetDisplayed = resolveLiveEdgeGap(currentSettings.ll_target_latency, livePath);
      const llTargetRaw = isLowLatencyChannel ? edgeTargetForGap(llTargetDisplayed) : llTargetDisplayed;

      // Read from the store, not the closure: createPlayer is memoized on
      // [streamUrl] alone to keep its identity stable, so a captured render value
      // could go stale. Same pattern as the provider check above.
      const playbackProvider = streamProvider(useAppStore.getState().currentStream);
      const isTwitchPlayback = playbackProvider === 'twitch';
      // A video engine with no H.264 or AAC (a Linux build against the prebuilt
      // CEF) plays every stream black and silent; say why once per run instead.
      if (!codecsWarned) {
        codecsWarned = true;
        const missing = missingTwitchCodecs();
        if (missing.length) {
          Logger.error(`[Player] video engine lacks ${missing.join(', ')}`);
          useAppStore.getState().addToast(missingCodecsWords(missing, translate, formatNow()), 'error', undefined, { sticky: true });
        }
      }
      // Provider cushions are learned per channel exactly like Twitch's. Tracked
      // here so the LEVEL_LOADED correction and the stall ramp share one base.
      let providerCushionBase = PROVIDER_LIVE_SYNC_FALLBACK;
      const hls = new Hls({
        // Standard MSE everywhere it exists, macOS included. hls.js otherwise
        // picks WebKit's ManagedMediaSource on a Mac, which may tell it to stop
        // buffering (`endstreaming`) whenever WebKit judges the buffer full
        // enough; on a low-latency cushion of a second or two that drained the
        // buffer into stalls and reloads. Windows (WebView2) and Linux have
        // only standard MSE, so this makes the Mac player behave the same.
        preferManagedMediaSource: false,
        // A custom logger sink ONLY when diagnostics are enabled; otherwise
        // `false` so hls.js does zero internal logging (no per-line string
        // formatting / mirror work). When on, hls.js explains every internal
        // playhead intervention (live-edge resync, start-position seeks, hole
        // skips) through warn/log lines forwarded to the lldiag capture.
        debug: isLLDiagEnabled() ? {
          trace: () => {},
          debug: () => {},
          // info/log are chatty (per-fragment lines), but the MediaSource-EOS
          // chain documents itself ONLY at this level ("buffer reached EOS",
          // "Queueing EOS", "Calling mediaSource.endOfStream()") — mirror just
          // the lines that can explain a wrongly-ended live stream into the
          // capture (not the console).
          log: (...args: unknown[]) => {
            const msg = args.map(String).join(' ');
            if (/EOS|endOfStream|Media source|ENDLIST|live|detach/i.test(msg)) {
              llDiagNote(msg);
            }
          },
          info: (...args: unknown[]) => {
            const msg = args.map(String).join(' ');
            if (/EOS|endOfStream|Media source|ENDLIST|live|detach/i.test(msg)) {
              llDiagNote(msg);
            }
          },
          warn: (...args: unknown[]) => {
            const msg = args.map(String).join(' ');
            // Benign chatter filtered from the console (kept in captures):
            // - segment boundaries overlap ~1ms and hls.js trims each one;
            // - "Need buffer at X but next unloaded part starts at Y" is its
            //   live-edge wait state — the "next unloaded" bookmark sits at the
            //   in-progress segment's start until that segment completes, so
            //   the message cycles ~2-4s behind the buffer forever by design
            //   (verified non-accumulating across a 70-minute capture).
            if (
              !msg.includes('overlapping between fragments detected') &&
              !msg.includes('but next unloaded part starts at')
            ) {
              Logger.debug('[hls.js]', msg);
            }
            llDiagNote(msg);
          },
          error: (...args: unknown[]) => {
            const msg = args.map(String).join(' ');
            Logger.debug('[hls.js:error]', msg);
            llDiagNote(msg);
          },
        } : false,
        // Loading starts when the manifest is parsed (startLoadOnManifest) and
        // after a pause only when the page says so (see pausePark).
        ...HLS_START_CONFIG,
        enableWorker: true,
        lowLatencyMode: isLowLatencyChannel, // Per-channel: true only when the relay LL-HLS origin is serving parts. Universal true would activate hls.js's playback-rate controller on normal channels and fight liveLatencyGovernor.
        startFragPrefetch: false, // Disabled: prefetching double-buffers massive TS chunks in V8 heap
        backBufferLength: 30,
        maxBufferLength: currentSettings.max_buffer_length || 30,
        maxMaxBufferLength: currentSettings.max_buffer_length || 120,
        maxBufferSize: 60 * 1000 * 1000,
        maxBufferHole: 0.5,
        highBufferWatchdogPeriod: 2,
        nudgeOffset: 0.2,
        nudgeMaxRetry: 3,
        maxFragLookUpTolerance: 0.5,
        // The viewer's Live Edge Gap drives the cushion on EVERY path (the slider isn't
        // gated under the Low Latency toggle). The per-channel learned cushion only
        // raises it above the chosen gap where that channel stalled before (normal-channel
        // delivery jitter), so a capable channel/system holds the gap and a jittery one
        // settles where it's smooth. The Low Latency engine (when on) is what lets the
        // lowest gaps stay smooth on supported channels; without it, low gaps self-limit.
        // Twitch's cushion is a per-channel LEARNED value driven by the viewer's Live
        // Edge Gap. Neither half of that transfers to another platform: the learning
        // is keyed by channel and a YouTube stream is addressed by a VIDEO id that
        // changes every broadcast, and the gap itself is tuned against Twitch's ~2s
        // segments. Applied to YouTube's ~5s segments it asks the player to sit less
        // than one segment from the edge, which is why the playhead was observed
        // riding the buffered end with nothing in reserve.
        //
        // Non-Twitch streams get a segment-COUNT cushion instead, refined from the
        // real target duration once the manifest lands (see LEVEL_LOADED below).
        // This is also what the latency governor targets: its default `getTarget`
        // reads `hls.config.liveSyncDuration`, so a too-small value here was being
        // actively enforced rather than merely allowed.
        liveSyncDuration: isTwitchPlayback
          ? learnedLLCushion(currentStream?.user_login, llTargetRaw)
          : learnedLLCushion(
              currentStream?.user_login,
              PROVIDER_LIVE_SYNC_FALLBACK,
              playbackProvider,
              PROVIDER_LIVE_SYNC_HEADROOM,
            ),
        // NOT a memory knob (backBufferLength / maxBufferLength own that). Per hls.js's
        // latency-controller.ts this is the distance from the edge at which hls.js SEEKS
        // FORWARD to liveSyncPosition by itself. Deliberately left far out of reach on the
        // LL path: liveSyncPosition is clamped to `edge - partTarget`, which on this relay
        // is content the origin has promoted but not published, and seeking there
        // mid-playback is the documented freeze. Must stay > liveSyncDuration.
        liveMaxLatencyDuration: isVodPlayback ? undefined : 60,
        // 1 = hls.js's latency controller is fully inert on EVERY path (its rate is
        // quantized to 0.05 steps — dist ~32618 — and each abrupt step is audible
        // through the pitch corrector as a pop/warble, obvious on music, and reads
        // as a micro-hitch; 86 steps in one capture). liveLatencyGovernor owns
        // catch-up on both paths instead, with a smooth ramp.
        maxLiveSyncPlaybackRate: 1,
        // hls.js also raises its internal target latency by this much per
        // stall (capped at one target duration). StreamNook's stall-adaptive
        // cushion owns that reaction, and this second ramp only moved where
        // Go Live lands, a second further back after every seam.
        liveSyncOnStallIncrease: 0,
        liveDurationInfinity: !isVodPlayback, // Live is endless; a VOD (even one still recording) has a real, growing duration
        // Where a VOD begins: the stored resume position or a live rewind's
        // mapped broadcast position (minus any ArrowLeft taps queued while the
        // live->VOD swap was in flight). -1 (live) lets hls.js pick the edge.
        startPosition: (() => {
          if (!isVodPlayback) return -1;
          const basePos = vodStart?.start_position_secs ?? 0;
          const rw = useAppStore.getState().liveRewind;
          if (rw && queuedLiveRewind && queuedLiveRewind.channel === rw.channel.toLowerCase()) {
            const extra = queuedLiveRewind.secs;
            queuedLiveRewind = null;
            return Math.max(0, basePos - extra);
          }
          return basePos;
        })(),
        manifestLoadingTimeOut: 10000,
        manifestLoadingMaxRetry: 3,
        manifestLoadingRetryDelay: 1000,
        levelLoadingTimeOut: 10000,
        levelLoadingMaxRetry: 4,
        levelLoadingRetryDelay: 1000,
        fragLoadingTimeOut: 20000,
        fragLoadingMaxRetry: 6,
        // A part request that dies on a closed keep-alive connection (the
        // relay is local, so the retry is free) must not idle a second on a
        // path whose whole reserve is a few seconds.
        fragLoadingRetryDelay: isLowLatencyChannel ? 250 : 1000,
        startLevel: currentSettings.start_quality || -1,
        abrEwmaDefaultEstimate: 1_500_000, // 1.5 Mbps: a balanced start that prevents an initial bandwidth spike
        abrEwmaFastLive: 3.0,
        abrEwmaSlowLive: 9.0,
        abrBandWidthFactor: 0.95,
        abrBandWidthUpFactor: 0.7,
      });

      // Which delivery path this instance rides, for the stats overlay's latency
      // metric. 'll' = the parts-based LL-HLS origin (hls.latency is honest there, and
      // the overlay subtracts a fixed calibration so the number is Twitch-comparable);
      // 'plain' = the stable whole-segment path (hls.latency shown directly).
      (hls as unknown as { __snPathHint?: string }).__snPathHint = livePath;

      hlsRef.current = hls;
      // A paused live player stops downloading a moment into the pause; a play
      // resumes loading, and past the live window also moves to the edge. A
      // VOD keeps no live pause (it shares its channel's key).
      pauseParkRef.current?.dispose();
      resyncStopRef.current?.();
      resyncStopRef.current = null;
      parkOnPauseRef.current = null;
      if (isVodPlayback) clearPauseIntent('main');
      pauseParkRef.current = isVodPlayback
        ? null
        : createPausePark({
            stopLoad: () => hls.stopLoad(),
            startLoad: () => hls.startLoad(),
            // Past the resync cut-off the relay's origin rebuilds its window at
            // the live edge before loading starts again, so the play never
            // meets the window held across the pause.
            resyncLoad: isLowLatencyChannel
              ? () => {
                  invoke<boolean>('relay_rebuild_live_edge', { tile: null })
                    .catch(() => false)
                    .finally(() => {
                      if (hlsRef.current === hls && !video.paused) hls.startLoad();
                    });
                }
              : undefined,
            stillPaused: () => hlsRef.current === hls && video.paused,
            log: (m) => Logger.warn(`[Player] ${m}`),
            // "When you unpause" (SN-247): read at the pause, so a change in
            // Settings applies to the next one.
            timings: () =>
              windowedPauseTimings(hls, video, unpauseBehaviorOf(playerSettingsRef.current)),
          });
      const park = pauseParkRef.current;
      // The viewer paused this channel before this player was built (a
      // restart, an ad pivot, a quality change), or it is their own channel:
      // stay on the frame with loading stopped and say so to the earning gate.
      // True when it held.
      const holdHeldPause = (): boolean => {
        if (isSoloPoppedOut()) {
          if (playerRef.current) playerRef.current.muted = true;
          else video.muted = true;
          video.pause();
          park?.paused();
          return true;
        }
        const held = isVodPlayback ? null : heldPause('main', liveKeyNow());
        if (!held) return false;
        invoke('report_player_state', { state: 'paused' }).catch(() => {});
        park?.paused(held.at);
        liveStateRef.current = 'behind';
        if (liveBtnNodeRef.current?.isConnected) paintLiveButton(liveBtnNodeRef.current, 'behind', translate);
        Logger.warn('[Player] stays paused: paused before this player was built');
        return true;
      };
      // Dev bundles expose the live hls.js instance beside the store
      // (`window.__snStore`, main.tsx) so a CDP session can read latency,
      // buffer and playing date on every path without the recorder.
      if (import.meta.env.DEV) {
        (window as unknown as { __snHls?: Hls }).__snHls = hls;
      }

      if (isLowLatencyChannel) {
        const channelLabel = (currentStream?.user_login || 'stream').toString();
        void startLLDiagnostics(hls, video, channelLabel);
      }

      // Continuous live-latency maintenance. hls.js's own catch-up is gated off by
      // lowLatencyMode:false, so without this the playhead drifts further behind
      // live across the session. The governor only nudges playbackRate (never seeks,
      // which would freeze a live stream) and reads its target from
      // hls.config.liveSyncDuration, so it adapts to the adaptive cushion set below.
      if (latencyGovernorStopRef.current) {
        latencyGovernorStopRef.current();
        latencyGovernorStopRef.current = null;
      }
      // The governor targets the FORWARD BUFFER, so it speeds up only when there is
      // excess downloaded content to consume (drift) and stays quiet on tight
      // low-latency delivery where the buffer is naturally small — it cannot starve.
      // It owns catch-up on BOTH paths (hls.js's own controller is disabled via
      // maxLiveSyncPlaybackRate: 1 — its 0.05-quantized rate steps are audible).
      // LL channels get the gentle Twitch-parity profile: 1.03 ceiling with a
      // gradual ramp, engaging only past the delivery-jitter band.
      // Real segment length, learned from the first media playlist. Zero until
      // then, which keeps the governor on its default band.
      let segmentSeconds = 0;
      latencyGovernorStopRef.current = isVodPlayback
        ? null
        : isLowLatencyChannel
        ? startLatencyGovernor(hls, video, {
            label: 'solo-ll',
            // Drive BEHIND-LIVE (the playhead's distance from the live edge) toward the
            // viewer's chosen target by speeding up — NOT by shrinking the buffer.
            // hls.latency is honest here (the LL origin lists only real parts). The stats
            // overlay subtracts a fixed calibration so the DISPLAYED number matches the
            // viewer's setting. The `floor` below protects the buffer, so catch-up never
            // stalls; if the chosen target is too tight for a system the stall-adaptive
            // bump raises it for that channel. Read live (not the construction-time
            // llTargetRaw) so moving the gap slider mid-stream takes effect at once.
            // Both in seconds behind the broadcaster as heard: the edge
            // distance plus the measured delay of the origin's edge, so the
            // gap the viewer sets is what they hear against twitch.tv.
            latencyTarget: () => resolveLiveEdgeGap(playerSettingsRef.current.ll_target_latency, 'll'),
            getLatency: () =>
              typeof hls.latency === 'number' && hls.latency > 0 ? behindLiveFromEdge(hls.latency) : null,
            gain: 0.12,
            // 1.05 is the edge of pitch-corrector transparency; 1.08 was audible
            // as crackle whenever a large behind-live excess pinned the rate at
            // the ceiling for minutes.
            ceiling: 1.05,
            // The band must clear LL delivery jitter (parts land in ~0.3-0.5s
            // lurches), or the excess crosses it on every tick and the rate
            // micro-hunts forever (1.001-1.014 churn, measured 56 rate writes
            // in 150s) - continuous work for the pitch corrector. Within
            // +-0.75s of target the rate is exactly 1.0; real drift still
            // engages.
            band: 0.75,
            // Low-buffer protection: when delivery wobbles and the forward buffer dips
            // under the floor, ease down to 0.97x instead of running it dry (a 3%
            // slowdown is imperceptible; it prevents stalls by milliseconds).
            floor: 0.8,
            // Full ceiling only with floor+1.5s of real consumable buffer; a
            // behind-live signal the buffer cannot back (relay at its own edge)
            // resolves to 1.0 instead of overspeed-drain-stall cycles.
            //
            // Do not lower this without a capture in hand. It was cut to 0.75 on
            // the theory that the ramp was throttling normal operation. The next
            // session logged 291 buffer stalls in 4h10m against 6 in a 4h11m
            // session on the same path the day before, and the forward buffer at
            // those stalls measured 0.11s median. Overspeed can only convert
            // buffer that already exists into reduced latency; on this path there
            // is very little of it to spend.
            engageSpan: 1.5,
            slowRate: 0.97,
            tickMs: 500,
            rampStep: 0.01,
            isPausedByUser: () => deliberateBehindRef.current,
            log: Logger.debug,
          })
        : startLatencyGovernor(hls, video, {
            label: 'solo',
            // The band has to clear one whole segment. Delivery adds a segment
            // at a time, so a band narrower than that is overshot on EVERY
            // arrival: the buffer crosses the threshold, the rate goes up, the
            // buffer drains back under, the rate goes down, and it never
            // settles. Observed on a 2s-segment YouTube stream as a 1.000/1.050
            // flip roughly every two seconds. Segment length is only known once
            // a playlist lands, so this is read per tick rather than fixed.
            band: () =>
              segmentSeconds > 0
                ? Math.max(DEFAULT_LATENCY_BAND, segmentSeconds * 1.5)
                : DEFAULT_LATENCY_BAND,
            // And when it does engage, get there gradually. Without a ramp the
            // rate steps the whole way in one tick, which on a 2s cadence is a
            // 5% jump every couple of seconds — the same audible stepping the
            // low-latency profile above uses `rampStep` to avoid. Left off for
            // Twitch (segmentSeconds stays 0 there), whose tuning is unchanged.
            rampStep: () => (segmentSeconds > 0 ? 0.01 : 0),
            isPausedByUser: () => deliberateBehindRef.current,
            log: Logger.debug,
          });

      // A platform's real segment length is only known once a media playlist lands,
      // so the cushion set at construction is a fallback. Correct it here, and only
      // for non-Twitch streams: Twitch's is the viewer's learned Live Edge Gap and
      // must not be overwritten. The governor re-reads this every tick, so raising
      // it takes effect without restarting anything.
      if (!isTwitchPlayback) {
        hls.once(Hls.Events.LEVEL_LOADED, (_e, data) => {
          const target = data?.details?.targetduration;
          // Also what the governor's band is sized against; see above.
          if (typeof target === 'number' && target > 0) segmentSeconds = target;
          providerCushionBase = providerLiveSync(target);
          // Anything this channel had to back off to previously wins over the
          // fresh base, so a known-wobbly stream doesn't re-discover its stalls
          // from scratch every session.
          const cushion = learnedLLCushion(
            currentStream?.user_login,
            providerCushionBase,
            playbackProvider,
            PROVIDER_LIVE_SYNC_HEADROOM,
          );
          if (cushion !== hls.config.liveSyncDuration) {
            hls.config.liveSyncDuration = cushion;
            Logger.debug(
              `[player] provider live cushion ${cushion}s (base ${providerCushionBase}s, targetDuration=${target ?? 'unknown'})`,
            );
          }
        });
      }

      // Behind-live recovery watchdog (LL path only). A transient upstream stall
      // (Twitch's CDN pausing the in-progress segment for >cushion seconds) drains the
      // buffer, stalls, and leaves the playhead re-anchored at the START of the origin's
      // window — ~12s behind live — where rate catch-up alone takes ages, so it rides
      // there forever (observed live). The governor's gentle 1.03 handles small drift,
      // but not a sudden whole-window jump. When the forward buffer sits well past the
      // cushion for a couple of checks, snap back into the buffer to ~cushion behind the
      // edge (the same in-buffer seek Go Live uses — safe because the target is already
      // downloaded; only a truly empty buffer needs a full restart). Cooldown prevents
      // thrashing if upstream is flaky.
      if (behindLiveWatchdogRef.current) {
        clearInterval(behindLiveWatchdogRef.current);
        behindLiveWatchdogRef.current = null;
      }
      // One recovery per player: the resume check, the freeze watchdog and the
      // behind-live watchdog all end here, so a single freeze restarts the
      // stream once, never while a quality change, rewind, return to live or
      // auto-switch confirmation is already swapping it. A restart that fails
      // and leaves this player in place re-arms it with a growing wait, and
      // when those run out the viewer gets a Reload button instead of a frozen
      // frame. A refused call leaves the recovery unused.
      let stopFrozenWatch: (() => void) | null = null;
      let stoppedAt: number | null = null;
      const recover = createRecovery({
        current: () => hlsRef.current === hls,
        refused: () => {
          const s = useAppStore.getState();
          return s.isRestartingStream || s.isAutoSwitching;
        },
        stop: () => {
          stoppedAt = video.currentTime;
          resyncStopRef.current?.();
          resyncStopRef.current = null;
          stopFrozenWatch?.();
          stopFrozenWatch = null;
        },
        // `reason` marks an automatic reload, which Rust counts per channel.
        // Also cap consecutive automatic reloads across `<VideoPlayer key={streamUrl}>`
        // remounts so a looping stream surfaces `StreamStoppedCard` instead of
        // refreshing endlessly (SN-607). Returning `undefined` (not a Promise)
        // tells `createRecovery` to mark itself spent and stop scheduling follow-ups.
        restart: (why: string, quiet: boolean = true, reason?: AutoReloadReason) => {
          Logger.warn(why);
          if (reason) {
            const login = (useAppStore.getState().currentStream?.user_login ?? '').toLowerCase();
            if (!recordAutoReloadAttempt(login)) {
              Logger.warn(`[Player] ${login || 'stream'}: hit ${AUTO_RELOAD_CAP} automatic reloads within 60s; stopping reload loop`);
              try { hls.stopLoad(); } catch { /* ignore */ }
              try { video.pause(); } catch { /* ignore */ }
              setStoppedUrl(useAppStore.getState().streamUrl ?? null);
              return;
            }
          }
          return useAppStore.getState().restartStream({
            quiet,
            ifUrl: useAppStore.getState().streamUrl ?? undefined,
            reason,
          });
        },
        onGiveUp: () => {
          Logger.warn('[Player] stream still frozen after every automatic restart; asking the viewer to reload');
          setStoppedUrl(useAppStore.getState().streamUrl ?? null);
        },
        stillStuck: () =>
          !userInitiatedPauseRef.current &&
          !heldPause('main', liveKeyNow()) &&
          playerStillStuck(video, stoppedAt),
      });
      // Whether the main stream is downloading, for the macOS first-media wait
      // at LEVEL_LOADED below. Tracked from here, ahead of every load: hls.js
      // starts the first download inside its own LEVEL_LOADED handler, before
      // that wait is armed.
      const fragLoads = trackFragLoads();
      if (IS_MAC && isLowLatencyChannel) {
        hls.on(Hls.Events.FRAG_LOADING, (_e, data) => fragLoads.loading(data.frag));
        hls.on(Hls.Events.FRAG_LOADED, (_e, data) => fragLoads.loaded(data.frag));
      }
      if (isLowLatencyChannel) {
        let over = 0;
        let frozen = 0;
        let lastCt = -1;
        let lastRecover = 0;
        const wedge = watchWedge();
        behindLiveWatchdogRef.current = setInterval(() => {
          const v = (hls.media as HTMLVideoElement | null) ?? video;
          // WebKit only, checked before the seeking skip below: a wedged
          // element's seeks never complete, so it would be skipped forever.
          // Timed by the clock with a still playhead: an ordinary in-buffer
          // seek, briefly at HAVE_METADATA, completes in well under a second.
          // Reopening the stream is what gets it playing.
          if (IS_MAC && v) {
            const w = wedge(v, performance.now());
            if (w.wedged) {
              if (w.reload) {
                recover(
                  `[HLS] behind-live watchdog: element stuck at readyState ${v.readyState} at ${v.currentTime.toFixed(1)} with media buffered ahead; reloading the stream`,
                  true,
                  'wedge',
                );
              }
              return;
            }
          }
          if (!v || v.paused || v.seeking) {
            over = 0;
            frozen = 0;
            lastCt = -1;
            return;
          }
          const b = v.buffered;
          const end = b.length > 0 ? b.end(b.length - 1) : 0;
          const cushion =
            typeof hls.config.liveSyncDuration === 'number' && Number.isFinite(hls.config.liveSyncDuration)
              ? hls.config.liveSyncDuration
              : 2;
          const fwd = end - v.currentTime;
          // Has the playhead advanced since the last tick? In a healthy ride it
          // moves ~1 tick-worth per tick (≥1.9s at 2s ticks); a real stall pins it.
          const advanced = lastCt >= 0 && v.currentTime - lastCt > 0.05;
          lastCt = v.currentTime;
          // Beyond cushion + 5s = a real fall-behind (OVERSHOOT: lots of reachable
          // buffer ahead). Normal LL forward buffer is ~cushion (2s); a drought
          // re-anchors the playhead to the start of the origin's ~12s window, so the
          // fall-behind sits far above any legit part-burst spike — the +5 keeps brief
          // spikes from triggering a visible snap. A huge value (DVR scrub-back) is the
          // user's, left alone.
          if (fwd > cushion + 5 && fwd < 120) {
            // The viewer put the playhead here (an in-buffer scrub): not a
            // drought, nothing to recover. Cleared by Go Live, a rebuild, or
            // the playhead catching up on its own below.
            if (deliberateBehindRef.current) {
              over = 0;
              frozen = 0;
              return;
            }
            over += 1;
            frozen = 0;
            if (over >= 2 && Date.now() - lastRecover > 15000) {
              lastRecover = Date.now();
              over = 0;
              if (end === 0) {
                recover(`[HLS] behind-live watchdog: nothing buffered after ${fwd.toFixed(1)}s behind; reloading the stream`, true, 'no-buffer');
              } else {
                const target = end - cushion;
                if (target > v.currentTime + 0.5) {
                  Logger.debug(`[HLS] behind-live watchdog: ${fwd.toFixed(1)}s behind, snapping to edge-${cushion}s`);
                  v.currentTime = target;
                }
              }
            }
          } else if (!advanced && fwd < 1.5) {
            // UNDERSHOOT: the playhead is frozen with no reachable forward buffer —
            // a famine outlasted the local buffer, the player drained to ~0 and
            // hls.js gave up (its catch-up re-anchored to think it is near live, so
            // wallLat then climbs 1s/s forever; observed summit1g 2026-06-12,
            // wallLat 6s -> 78s over 70s with rate pinned at 0.97 and no rescue).
            // The overshoot branch above can never fire here (fwd is below, not
            // above, threshold). After ~8s of a pinned playhead, recover: if fresh
            // live data has landed as a separate buffered range ahead of the hole,
            // snap into it (already downloaded, safe); otherwise restart so the
            // session re-anchors to the live edge instead of drifting forever.
            over = 0;
            frozen += 1;
            if (frozen >= 4 && Date.now() - lastRecover > 15000) {
              lastRecover = Date.now();
              frozen = 0;
              let snapped = false;
              for (let i = 0; i < b.length; i++) {
                // A range strictly ahead of the stuck playhead with real content.
                if (b.start(i) > v.currentTime + 0.1 && b.end(i) - b.start(i) > 0.5) {
                  const target = Math.max(b.start(i) + 0.1, b.end(i) - cushion);
                  Logger.warn(`[HLS] behind-live watchdog: playhead frozen at ${v.currentTime.toFixed(1)}, snapping into live range -> ${target.toFixed(1)}`);
                  v.currentTime = target;
                  snapped = true;
                  break;
                }
              }
              if (!snapped) {
                recover(`[HLS] behind-live watchdog: playhead frozen at ${v.currentTime.toFixed(1)} for ~8s with no reachable buffer; reloading the stream`, true, 'stall');
              }
            }
          } else {
            // No third "drifted far behind while advancing" branch here on purpose.
            // One existed and was removed: it triggered off `hls.latency`, which
            // hls.js computes as `levelDetails.edge + levelDetails.age -
            // currentTime` (latency-controller.ts). The `age` term means a playlist
            // that stops updating inflates the reading by one second per second
            // while playback is completely unaffected, so the branch fired on a
            // measurement artifact and its remedy was a full restartStream().
            // Any future drift handling has to measure the SERVABLE distance (what
            // is downloaded ahead of the playhead), not the advertised edge.
            over = 0;
            frozen = 0;
            if (fwd <= cushion + 1.5) {
              deliberateBehindRef.current = false;
            }
          }
        }, 2000);
      }

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        startLoadOnManifest(hls, park);
        Logger.debug('[HLS] Manifest parsed, starting playback');
        Logger.debug('[HLS] Available quality levels:', data.levels.map(l => `${l.height}p @ ${l.bitrate}bps`).join(', '));

        const selectedLevel = data.levels[data.firstLevel || 0];
        Logger.debug(
          `[HLS-DIAG] MANIFEST | levels=${data.levels.length} | ` +
          `firstLevel=${data.firstLevel} | ` +
          `targetDuration=${selectedLevel?.details?.targetduration ?? 'N/A'} | ` +
          `liveSyncPosition=${hls.liveSyncPosition?.toFixed(1) ?? 'N/A'} | ` +
          `config.liveSyncDuration=${hls.config.liveSyncDuration ?? 'unset'} | ` +
          `config.liveSyncDurationCount=${hls.config.liveSyncDurationCount ?? 'unset'}`
        );

        fatalErrorCountRef.current = 0;
        manifestErrorCountRef.current = 0;

        if (!playerRef.current) {
          // Storyboard seek previews, finished VODs only. Decided here, not
          // later: Plyr hides its seek tooltip the moment previews are on, so
          // enabling without sets would leave the bar with no tooltip at all.
          const previewVariant =
            vodStart && !vodStart.rewound_from_live && vodStart.storyboard
              ? pickStoryboardVariant(vodStart.storyboard)
              : null;
          const previewSets =
            previewVariant && vodStart?.storyboard
              ? storyboardToPlyrThumbnails(previewVariant, vodStart.storyboard.base_url, vodStart.length_seconds ?? 0)
              : [];
          const player = new Plyr(video, {
            controls: [
              'play-large',
              'play',
              'progress',
              'current-time',
              ...(isVodPlayback ? ['duration'] : []),
              'mute',
              'volume',
              'settings',
              'pip',
              'fullscreen',
            ],
            settings: ['speed'],
            speed: {
              selected: 1,
              options: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
            },
            autoplay: false, // Gate controls playback start — wait for enough buffer
            muted: soloStartMuted(currentSettings.muted),
            volume: initialVolume,
            invertTime: false,
            // Player hotkeys are owned by StreamNook's unified keybinding
            // engine (src/keybindings), not Plyr. Disabling Plyr's own keyboard
            // handling prevents double-firing and keeps every player key
            // rebindable from Settings > Keybindings.
            keyboard: { focused: false, global: false },
            tooltips: { controls: true, seek: true },
            hideControls: true,
            // Single click toggles play/pause, double click toggles fullscreen.
            // Both are driven by a manual click/dblclick listener (see effect
            // below) so a double-click never also flickers play state — Plyr's
            // own click-to-play is disabled here.
            clickToPlay: false,
            // Force Plyr's CSS-only fullscreen — the Tauri window is borderless
            // (decorations: false), so HTML5 element-fullscreen ends up scoped
            // to the window viewport instead of the screen. We bridge Plyr's
            // enter/exit events to the Tauri window's true OS fullscreen below.
            fullscreen: { enabled: true, fallback: 'force', iosNative: false },
            i18n: plyrFullscreenI18n(translate),
            storage: { enabled: false },
            // Plyr's typings only know the VTT-url form; a function source is
            // supported (previews.js getThumbnails) and hands the sets over.
            ...(previewSets.length > 0
              ? {
                  previewThumbnails: {
                    enabled: true,
                    src: ((cb: (sets: PlyrThumbnailSet[]) => void) => cb(previewSets)) as unknown as string,
                  },
                }
              : {}),
          });

          playerRef.current = player;
          setTimelineHost(containerRef.current?.querySelector<HTMLElement>('.plyr__progress') ?? null);
          setPlayerReady(true);

          player.on('enterfullscreen', () => syncTauriWindowFullscreen(true));
          player.on('exitfullscreen', () => syncTauriWindowFullscreen(false));
          claimPlayerFullscreen(player);

          isLiveRef.current = useAppStore.getState().currentMediaType === 'live' && !isVodPlayback;

          if (isLiveRef.current) {
            Object.defineProperty(video, 'duration', {
              get: function () {
                const buffered = this.buffered;
                if (buffered.length > 0) {
                  return buffered.end(buffered.length - 1);
                }
                return Infinity;
              },
              configurable: true,
            });
          }

          // Muted while a hold is on: a rebuild never plays over a clip.
          playerRef.current.volume = initialVolume;
          playerRef.current.muted = soloStartMuted(currentSettings.muted);
          lastSyncedAudioRef.current = { volume: playerRef.current.volume, muted: playerRef.current.muted };

          player.on('play', () => {
            userInitiatedPauseRef.current = false;
            clearPauseIntent('main');
          });

          player.on('pause', () => {
            setTimeout(() => {
              if (video.paused) {
                userInitiatedPauseRef.current = true;
                // The viewer's live pause outlives a rebuild of this channel's
                // player. A rebuild pauses the element too, but it destroys this
                // Plyr and clears the ref first, and a restart says so in the
                // store; neither pause is the viewer's.
                const key = liveKeyNow();
                if (
                  playerRef.current === player &&
                  isLiveRef.current &&
                  key &&
                  !video.ended &&
                  !isSoloPoppedOut() &&
                  !useAppStore.getState().isRestartingStream
                ) {
                  notePauseIntent('main', key);
                }
              }
            }, 50);
          });

          player.on('volumechange', () => {
            if (!playerRef.current || isSoloPoppedOut()) return;
            const newVolume = playerRef.current.volume;
            const newMuted = playerRef.current.muted;
            const wasMuted = (lastSyncedAudioRef.current?.muted ?? false) || autoplayMutedRef.current;
            // Unmuting at 0 volume would leave Plyr's mute button visually stuck pressed (SN-787).
            // Only restore on a real muted -> unmuted transition so scrolling/dragging down to 0% stays at 0% (SN-920).
            if (wasMuted && !newMuted && newVolume === 0) {
              const restored = unmuteFallbackVolume();
              recordSessionVolume(restored);
              lastSyncedAudioRef.current = { volume: restored, muted: false };
              playerRef.current.volume = restored;
              return;
            }
            if (autoplayMutedRef.current) {
              if (newMuted) {
                recordSessionVolume(newVolume);
                lastSyncedAudioRef.current = { volume: newVolume, muted: true };
                return;
              }
              autoplayMutedRef.current = false;
            }
            recordSessionVolume(newVolume);
            lastSyncedAudioRef.current = { volume: newVolume, muted: newMuted };

            if (volumeDebounceRef.current) clearTimeout(volumeDebounceRef.current);
            volumeDebounceRef.current = setTimeout(() => persistPlayerVolume(newVolume, newMuted), 300);
          });
        }
        if (isLowLatencyChannel) {
          // LL path: hls.js fires part-based buffering, not the whole-segment
          // FRAG_BUFFERED our gate listens for, so the gate + its 5s fallback are
          // skipped below. Don't play at manifest parse though: on a warm origin
          // (stream refresh) the manifest lands before hls.js has level details, so
          // playing here rolls the clock from 0 while the first data appends at the
          // live position, stalling at @0 until hls.js's own start seek wins (and
          // our stall recovery fights it with +0.5s nudges). Wait one LEVEL_LOADED
          // (details known), put the playhead at the live sync point, then play.
          hls.once(Hls.Events.LEVEL_LOADED, (_e, data) => {
            const cushion =
              typeof hls.config.liveSyncDuration === 'number' ? hls.config.liveSyncDuration : 2;
            const edge = data.details.edge;
            const loadedPos =
              hls.liveSyncPosition ?? (Number.isFinite(edge) ? Math.max(0, edge - cushion) : null);
            const placeLL = () => {
              if (hlsRef.current !== hls) return;
              const rawPos = hls.liveSyncPosition ?? loadedPos;
              if (rawPos != null && Number.isFinite(rawPos) && rawPos > 0) {
                const buf = video.buffered;
                const ranges: Array<[number, number]> = [];
                if (buf && buf.length > 0) {
                  for (let i = 0; i < buf.length; i += 1) {
                    ranges.push([buf.start(i), buf.end(i)]);
                  }
                }
                const { target, skip } = clampToBufferedRange(rawPos, video.currentTime, ranges);
                if (skip) {
                  Logger.debug(`[HLS] Level loaded (LL) — playhead already in buffer at ${video.currentTime.toFixed(2)}`);
                  return;
                }
                video.currentTime = target;
              }
              Logger.debug(
                `[HLS] Level loaded (LL) — starting playback at ${video.currentTime.toFixed(2)}`,
              );
            };
            const playOrPark = () => {
              if (hlsRef.current !== hls) return;
              if (holdHeldPause()) return;
              if (!currentSettings.autoplay) {
                // Autoplay is off: nothing plays, and the wait arms the park so
                // the downloads stop until the viewer presses play.
                park?.paused();
                return;
              }
              video.play().catch(() => {
                autoplayMutedRef.current = true;
                if (playerRef.current) playerRef.current.muted = true;
                else video.muted = true;
                video.play().catch(() => Logger.debug('[HLS] LL muted autoplay also failed'));
              });
            };
            if (!IS_MAC) {
              placeLL();
              playOrPark();
              return;
            }
            // On macOS, not before the first media lands: WebKit can wedge an
            // element whose playhead was set while nothing was appended, at
            // HAVE_METADATA for good with every later seek left pending.
            const wantsPlay =
              currentSettings.autoplay && !heldPause('main', liveKeyNow()) && !park?.loadStopped;
            if (!wantsPlay) {
              // Nothing plays yet: park or hold now, and place the playhead
              // once media lands (after the viewer's play restarts the loads).
              playOrPark();
              hls.once(Hls.Events.FRAG_BUFFERED, placeLL);
              return;
            }
            // A start that buffers nothing reloads instead of sitting black,
            // and a slow first download still in flight is waited out.
            const first = watchFirstMedia({
              now: () => performance.now(),
              inFlight: fragLoads.inFlight,
              schedule: (fn, ms) => {
                bufferGateTimeoutRef.current = setTimeout(fn, ms);
              },
              isCurrent: () => hlsRef.current === hls,
              reload: (why) => {
                // The viewer paused while it waited: nothing to recover. The
                // held pause parks the downloads as on every other route, and
                // the playhead is placed when media lands.
                if (heldPause('main', liveKeyNow())) {
                  playOrPark();
                  hls.once(Hls.Events.FRAG_BUFFERED, placeLL);
                  return true;
                }
                return recover(why, true, 'no-buffer');
              },
              finished: () => unhook(),
            });
            const onProgress = () => first.progress();
            const onMedia = () => {
              if (!first.media()) return;
              placeLL();
              playOrPark();
            };
            const unhook = () => {
              hls.off(Hls.Events.FRAG_LOADING, onProgress);
              hls.off(Hls.Events.FRAG_LOADED, onProgress);
              hls.off(Hls.Events.FRAG_PARSED, onProgress);
              hls.off(Hls.Events.FRAG_BUFFERED, onMedia);
            };
            hls.on(Hls.Events.FRAG_LOADING, onProgress);
            hls.on(Hls.Events.FRAG_LOADED, onProgress);
            hls.on(Hls.Events.FRAG_PARSED, onProgress);
            hls.on(Hls.Events.FRAG_BUFFERED, onMedia);
          });
        } else {
          // Non-LL: don't play here. The FRAG_BUFFERED gate below calls play() once
          // enough buffer exists, then snaps to the cushion. Prevents cold-start stall.
          Logger.debug('[HLS] Manifest parsed — waiting for buffer depth before play...');
        }
      });

      // A codec the probe passed can still fail here. Rust then drops it from
      // selection and says whether restarting gets away from it, so the stream
      // comes back on a tier this device plays instead of looping on the
      // error. hls.js names the failed type only in the non-fatal add-codec
      // error just before the fatal one. Asked once per start; Rust refuses a
      // second restart for the same codec on one channel, so this cannot loop.
      let failedCodecMime: string | null = null;
      let codecReported = false;
      let portraitStallTimestamps: number[] = [];

      hls.on(Hls.Events.ERROR, (_event, data) => {
        Logger.error('[HLS] Error:', JSON.stringify({ type: data.type, details: data.details, fatal: data.fatal }));
        // hls.js packs the precise reason into data.error.message — for a
        // levelParsingError that is the exact parser failure (e.g. "media sequence
        // mismatch …" or "discontinuity sequence mismatch …" with BOTH playlists
        // embedded, or "Missing Target Duration" / "No Segments found"). The line
        // above drops it, which is why level parse failures have been opaque.
        if (data.error?.message) {
          Logger.error('[HLS] Error detail:', data.error.message);
        }

        if (!data.fatal) {
          if (data.details === Hls.ErrorDetails.BUFFER_ADD_CODEC_ERROR && data.sourceBufferName !== 'audio') {
            failedCodecMime = data.mimeType ?? null;
          }
          const now = Date.now();

          if (data.details === 'bufferStalledError') {
            // The outgoing instance of a restart or quality change starves as
            // the relay is torn down under it. That stall says nothing about
            // the channel's delivery, and ramping (and remembering) the cushion
            // for it charged every restart to the viewer's latency.
            if (useAppStore.getState().isRestartingStream) {
              Logger.debug('[HLS] Buffer stalled during a restart; ignored');
              return;
            }
            Logger.debug('[HLS] Buffer stalled, attempting recovery...');

            // A seam, not a drought: buffered media resumes just past the
            // playhead. hls.js seeks over it by itself, and more cushion cannot
            // help because the media on both sides is already downloaded, so
            // ramping (and remembering) the cushion here would charge the
            // viewer latency, permanently per channel, for every lost tail.
            // Read off the event's own buffer geometry.
            const info = data.bufferInfo;
            const seamSecs =
              info && typeof info.nextStart === 'number' && info.nextStart > video.currentTime
                ? info.nextStart - video.currentTime
                : null;
            const seam = seamSecs != null && seamSecs <= SEAM_MAX_SECS;
            if (seam) {
              Logger.debug(
                `[HLS] seam: ${(seamSecs * 1000).toFixed(0)} ms hole at ${video.currentTime.toFixed(2)}; cushion unchanged`,
              );
            }

            // Portrait dual-format ladders ship 1080p60 as HEVC CMAF, which can
            // hit mid-stream decoder stalls without emitting a fatal
            // BUFFER_ADD_CODEC_ERROR. Escalate repeated buffered stalls (never
            // seam holes) to report_solo_codec_failure passing `failedCodecMime`
            // (null lets Rust check link_adapt::playing_family so already-H.264
            // streams never falsely blacklist HEVC or loop restarts, SN-641).
            const isPortraitVideo = video.videoHeight > video.videoWidth && video.videoHeight > 0;
            const bufferedAhead =
              info && typeof info.len === 'number' && Number.isFinite(info.len) ? info.len : 0;
            if (!seam && (isPortraitVideo || failedCodecMime) && !codecReported && bufferedAhead > 0.5) {
              portraitStallTimestamps = portraitStallTimestamps.filter((ts) => now - ts < 18_000);
              portraitStallTimestamps.push(now);
              if (portraitStallTimestamps.length >= 3) {
                codecReported = true;
                invoke<boolean>('report_solo_codec_failure', { mimeType: failedCodecMime })
                  .catch(() => false)
                  .then(async (restart) => {
                    if (hlsRef.current !== hls || !restart) return;
                    Logger.warn('[HLS] repeated portrait/codec stalls; restarting on a tier this device plays');
                    await useAppStore.getState().restartStream({ quiet: true });
                    useAppStore.getState().addToast(translate('video-player-quality-switched'), 'info');
                  });
                return;
              }
            }

            // Stall-adaptive cushion (LL path): each real stall proves this
            // session's delivery is wobblier than the cushion tolerates, so
            // raise the target half a second (cap 3s). Clean channels keep the
            // tight ~2-2.5s ride; unstable ones settle where they stop
            // stuttering instead of stalling at a fixed tight target. The
            // governor and watchdog read liveSyncDuration live, and the buffer
            // that accumulates while delivery recovers simply stops being
            // consumed at the higher target — no seek, no visible action.
            // Session-scoped on purpose: a channel that stalled once will
            // likely wobble again, so the cushion does not decay back.
            // Twitch LL and every provider stream both ride close to the edge, so
            // both back off the same way: climb on a stall, remember it, and let
            // it decay back over days. Only Twitch's NON-LL path is excluded,
            // where the cushion is the viewer's own setting rather than something
            // we discovered.
            if (!seam && (isLowLatencyChannel || !isTwitchPlayback)) {
              const fallbackTarget = isTwitchPlayback ? llTargetRaw : providerCushionBase;
              const cur =
                typeof hls.config.liveSyncDuration === 'number' &&
                Number.isFinite(hls.config.liveSyncDuration)
                  ? hls.config.liveSyncDuration
                  : fallbackTarget;
              // Providers get more headroom than Twitch LL: their segments are
              // whole (no parts), so recovery needs a bigger reserve.
              const cap =
                fallbackTarget + (isTwitchPlayback ? 2 : PROVIDER_LIVE_SYNC_HEADROOM);
              if (cur < cap) {
                hls.config.liveSyncDuration = Math.min(cap, cur + 0.5);
                Logger.debug(
                  `[HLS] stall: cushion ${cur.toFixed(1)}s -> ${hls.config.liveSyncDuration.toFixed(1)}s`,
                );
                rememberLLCushion(
                  currentStream?.user_login,
                  hls.config.liveSyncDuration,
                  playbackProvider,
                );
              }
            }

            if (video.paused && !userInitiatedPauseRef.current && !heldPause('main', liveKeyNow())) {
              Logger.debug('[HLS] Video is paused due to stall, attempting to resume playback');
              video.play().catch(e => Logger.debug('[HLS] Resume play failed:', e));
            }

            // If we have buffered data ahead, try jumping to it. NON-LL path
            // only: on the LL path a forward seek toward the edge mid-playback
            // is the documented freeze (it flushes MSE coded-frame state and
            // invalidates the blocking reload the origin holds for the next
            // part). An LL stall is handled instead by the cushion bump above
            // plus the behind-live watchdog's in-buffer snap, which only ever
            // seeks to already-downloaded content.
            if (!isLowLatencyChannel) {
              const buffered = video.buffered;
              if (buffered.length > 0) {
                const currentTime = video.currentTime;
                const bufferedEnd = buffered.end(buffered.length - 1);

                if (bufferedEnd - currentTime > 2.0) {
                  const seekTarget = currentTime + 0.5;
                  Logger.debug(`[HLS] Seeking forward from ${currentTime} to ${seekTarget} to recover from stall`);
                  video.currentTime = seekTarget;
                }
              }
            }

            if (now - lastErrorTimeRef.current > errorResetTimeMs) {
              nonFatalErrorCountRef.current = 0;
            }

            nonFatalErrorCountRef.current++;
            lastErrorTimeRef.current = now;

            Logger.debug(`[HLS] Non-fatal error count: ${nonFatalErrorCountRef.current}/${maxNonFatalErrorsBeforeOffline}`);
            Logger.debug(`[HLS] Time since last fragment: ${now - lastFragLoadedTimeRef.current}ms`);

            const hasPlayedSuccessfully = lastSuccessfulPlayRef.current > 0;
            const timeSinceLastFrag = now - lastFragLoadedTimeRef.current;
            const fragmentsStalled = lastFragLoadedTimeRef.current > 0 && timeSinceLastFrag > noFragmentTimeoutMs;

            const shouldTriggerOffline =
              nonFatalErrorCountRef.current >= maxNonFatalErrorsBeforeOffline &&
              hasPlayedSuccessfully &&
              fragmentsStalled &&
              !isAutoSwitchingRef.current;

            if (shouldTriggerOffline) {
              Logger.warn('[HLS] Multiple non-fatal errors with stalled fragments detected. Stream appears to have ended.');
              Logger.warn(`[HLS] Non-fatal errors: ${nonFatalErrorCountRef.current}, Time since frag: ${timeSinceLastFrag}ms`);

              nonFatalErrorCountRef.current = 0;
              fatalErrorCountRef.current = 0;
              manifestErrorCountRef.current = 0;

              handleStreamOfflineRef.current('player');
              return;
            }
          }

          if (data.details === 'fragParsingError' || data.details === 'bufferNudgeOnStall') {
            if (now - lastErrorTimeRef.current > errorResetTimeMs) {
              nonFatalErrorCountRef.current = 0;
            }

            nonFatalErrorCountRef.current++;
            lastErrorTimeRef.current = now;

            Logger.debug(`[HLS] Non-fatal error (${data.details}) count: ${nonFatalErrorCountRef.current}/${maxNonFatalErrorsBeforeOffline}`);
          }

          return;
        }

        if (data.fatal) {
          // A rejected refresh on a live channel: accept the next one rather
          // than stall against the stale playlist. Not a sign of an offline
          // channel, so it does not count toward the offline threshold.
          if (recoverFromSequenceMismatch(hls, data, () => !park?.loadStopped)) {
            Logger.warn('[HLS] playlist refresh rejected for a sequence mismatch; accepting the next refresh');
            return;
          }

          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !codecReported && isCodecFailure(data.details)) {
            codecReported = true;
            invoke<boolean>('report_solo_codec_failure', { mimeType: failedCodecMime })
              .catch(() => false)
              .then(async (restart) => {
                if (hlsRef.current !== hls) return; // the stream moved on meanwhile
                if (!restart) {
                  hls.recoverMediaError();
                  resumeLoadAfterRecover(hls, park);
                  return;
                }
                Logger.warn('[HLS] codec failed to decode; restarting on a tier this device plays');
                await useAppStore.getState().restartStream({ quiet: true });
                useAppStore.getState().addToast(translate('video-player-quality-switched'), 'info');
              });
            return;
          }

          const now = Date.now();

          if (now - lastErrorTimeRef.current > errorResetTimeMs) {
            fatalErrorCountRef.current = 0;
          }

          fatalErrorCountRef.current++;
          lastErrorTimeRef.current = now;

          Logger.debug(`[HLS] Fatal error count: ${fatalErrorCountRef.current}/${maxFatalErrorsBeforeOffline}`);

          if (fatalErrorCountRef.current >= maxFatalErrorsBeforeOffline && !isAutoSwitchingRef.current) {
            Logger.warn(`[HLS] Max fatal errors reached (last: ${data.type}/${data.details}), stream appears to be offline. Triggering auto-switch...`);

            fatalErrorCountRef.current = 0;

            handleStreamOfflineRef.current('player');
            return;
          }

          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              Logger.debug('[HLS] Fatal network error, attempting recovery...');

              if (data.details === 'manifestLoadError' ||
                data.details === 'manifestLoadTimeOut' ||
                data.details === 'manifestParsingError' ||
                data.details === 'levelLoadError' ||
                data.details === 'levelLoadTimeOut') {
                Logger.debug(`[HLS] Manifest/level loading failed: ${data.details}`);

                manifestErrorCountRef.current++;
                Logger.debug(`[HLS] Manifest error count: ${manifestErrorCountRef.current}/${maxManifestErrorsBeforeOffline}`);

                const timeSinceStart = Date.now() - lastSuccessfulPlayRef.current;
                const hasPlayedSuccessfully = lastSuccessfulPlayRef.current > 0;
                const shouldTriggerOffline = manifestErrorCountRef.current >= maxManifestErrorsBeforeOffline &&
                  (!hasPlayedSuccessfully || timeSinceStart > minPlayTimeBeforeOfflineMs);

                if (shouldTriggerOffline && !isAutoSwitchingRef.current) {
                  Logger.warn(`[HLS] Multiple manifest errors (last: ${data.details}), stream likely offline. Triggering auto-switch...`);
                  Logger.debug(`[HLS] Has played: ${hasPlayedSuccessfully}, Time since start: ${timeSinceStart}ms`);
                  manifestErrorCountRef.current = 0;
                  fatalErrorCountRef.current = 0;
                  handleStreamOfflineRef.current('player');
                  return;
                }
              }

              // A parked player stopped its downloads on purpose; its play restarts them.
              if (!park?.loadStopped) hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              Logger.debug('[HLS] Fatal media error, attempting recovery...');
              hls.recoverMediaError();
              resumeLoadAfterRecover(hls, park);
              break;
            default:
              Logger.error('[HLS] Fatal error, cannot recover. Recreating player...');
              setTimeout(() => {
                if (videoRef.current && isLiveRef.current && !isAutoSwitchingRef.current) {
                  createPlayer();
                }
              }, 2000);
              break;
          }
        }
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        const level = hls.levels[data.level];
        Logger.debug(`[HLS] Level switched to: ${data.level} (${level?.height}p @ ${level?.bitrate}bps)`);

        if (playerRef.current && hls.currentLevel === -1) {
          const qualityBadge = containerRef.current?.querySelector('.plyr__menu__container [data-plyr="quality"][aria-checked="true"]');
          if (qualityBadge && level) {
            Logger.debug(`[HLS] Auto selected: ${level.height}p`);
          }
        }
      });

      // Track rolling observed video bitrate from loaded fragments/parts so
      // Stream Stats displays live bitrate on proxied single-variant playlists
      // where hls.levels[0].bitrate is 0 (SN-582).
      const observedBitrateSamples: number[] = [];
      hls.on(Hls.Events.FRAG_LOADED, (_event, data) => {
        lastFragLoadedTimeRef.current = Date.now();
        nonFatalErrorCountRef.current = 0;
        const src = data.part ?? data.frag;
        const bytes = src?.stats?.loaded ?? 0;
        const dur = src?.duration ?? 0;
        if (bytes > 0 && Number.isFinite(dur) && dur > 0.05 && data.frag?.sn !== 'initSegment') {
          const bps = (bytes * 8) / dur;
          if (Number.isFinite(bps) && bps > 10_000 && bps < 100_000_000) {
            observedBitrateSamples.push(bps);
            if (observedBitrateSamples.length > 6) observedBitrateSamples.shift();
            const avg =
              observedBitrateSamples.reduce((acc, v) => acc + v, 0) / observedBitrateSamples.length;
            (hls as unknown as { __snObservedBitrateBps?: number }).__snObservedBitrateBps = avg;
          }
        }
        if (Math.random() < 0.05) {
          Logger.debug(`[HLS] Fragment loaded: sn=${data.frag.sn} dur=${data.frag.duration.toFixed(1)}s`);
        }
      });

      // Rust's link governor ("Auto" on a struggling connection) judges the
      // link by the whole segments this player downloads and the stalls it
      // sees. Parts come from the relay over loopback and say nothing about
      // the link, so the parts path reports stalls only.
      if (!isVodPlayback && !isLowLatencyChannel) {
        hls.on(Hls.Events.FRAG_LOADED, (_event, data) => {
          if (data.part || hlsRef.current !== hls) return;
          const { loaded, loading } = data.frag.stats;
          reportSegment(loaded, loading.end - loading.start, undefined, {
            cc: data.frag.cc,
            durationMs: data.frag.duration * 1000,
          });
        });
      }

      // Twitch segments are ~2s. Wait for a little buffer so a cold start doesn't
      // stall, THEN snap the playhead to the live-sync point. The snap is the
      // load-bearing part: the buffer this gate accumulates piles up BEHIND the
      // advancing live edge, so without it the cold-start buffer (not
      // liveSyncDuration) decides how far back we play, pinning latency ~6-8s no
      // matter the configured cushion. Snapping to (freshest buffered edge minus
      // liveSyncDuration), clamped into the buffered range, makes the cushion
      // actually control latency. This mirrors a manual "scrub close to live",
      // which sustains without stalling.
      // Threshold is 3, not 4: two 2s segments measure as ~3.96s, which just
      // misses a 4 threshold and forces a ~2s wait for a freshly-produced third
      // segment (the slow-load regression). 3 clears on the two already-available
      // segments instead.
      let playStarted = false;
      // On the LL path hls.js positions at the live edge itself; we only need a tiny
      // buffer before starting and must NOT snap (hls.js owns the playhead). On the
      // non-LL path keep the 3s gate + snap that makes the cushion control latency.
      const GATE_THRESHOLD = isLowLatencyChannel ? 1 : 3;

      hls.on(Hls.Events.FRAG_BUFFERED, () => {
        // LL path started playback in MANIFEST_PARSED and positions via hls.js; the
        // whole-segment gate doesn't apply (and FRAG_BUFFERED is unreliable per-part).
        if (playStarted || isLowLatencyChannel) return;
        if (!currentSettings.autoplay) {
          // Autoplay is off: nothing will play, so a held or own-channel pause
          // reports and arms the park, and a plain wait arms it too, which
          // stops the downloads until the viewer presses play.
          playStarted = true;
          if (!holdHeldPause()) park?.paused();
          return;
        }

        const buffered = video.buffered;
        if (buffered.length === 0) return;

        const bufStart = buffered.start(0);
        const bufEnd = buffered.end(buffered.length - 1);
        const depth = bufEnd - bufStart;
        if (depth < GATE_THRESHOLD) return;

        playStarted = true;

        // Snap to the live-sync point (cushion behind the freshest buffered edge),
        // clamped so we never seek into an unbuffered hole. No-op when the buffer
        // is already within the cushion (e.g. low-latency off), so it never pushes
        // anyone CLOSER than their setting asks for. Skipped on the LL path — hls.js's
        // low-latency controller owns positioning there, and a manual seek would fight it.
        const syncDur = hls.config.liveSyncDuration ?? 4;
        const target = Math.max(bufStart, bufEnd - syncDur);
        if (!isLowLatencyChannel && !isVodPlayback && target > video.currentTime + 0.5) {
          video.currentTime = target;
        }

        if (holdHeldPause()) return;
        Logger.debug(`[HLS] Buffer gate cleared: ${depth.toFixed(1)}s buffered, edge ${bufEnd.toFixed(1)}, snap to ${target.toFixed(1)} — starting playback`);
        video.play().catch(e => {
          Logger.debug('[HLS] Autoplay failed:', e);
          autoplayMutedRef.current = true;
          if (playerRef.current) playerRef.current.muted = true;
          else video.muted = true;
          video.play().catch(() => Logger.debug('[HLS] Muted autoplay also failed'));
        });
      });

      // Fallback timeout (non-LL only: the LL path already started in MANIFEST_PARSED).
      if (!isLowLatencyChannel) {
        bufferGateTimeoutRef.current = setTimeout(() => {
          if (!playStarted && currentSettings.autoplay) {
            playStarted = true;
            if (holdHeldPause()) return;
            Logger.debug('[HLS] Buffer gate timeout — starting playback');
            video.play().catch(() => {});
          }
        }, 5000);
      }

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      const onLoadedMetadata = () => {
        Logger.debug(`[Video] Metadata loaded: ${video.videoWidth}x${video.videoHeight}`);
      };

      const onPlaying = () => {
        Logger.debug(`[Video] Playing: ${video.videoWidth}x${video.videoHeight}, paused: ${video.paused}, readyState: ${video.readyState}`);
        Logger.debug(`[Video] Audio state: muted=${video.muted}, volume=${video.volume}`);

        if (lastSuccessfulPlayRef.current === 0) {
          lastSuccessfulPlayRef.current = Date.now();
          Logger.debug('[Video] First successful playback recorded');
        }

        fatalErrorCountRef.current = 0;
        manifestErrorCountRef.current = 0;
        nonFatalErrorCountRef.current = 0;
      };

      onLoadedMetadataRef.current = onLoadedMetadata;
      onPlayingRef.current = onPlaying;

      video.addEventListener('loadedmetadata', onLoadedMetadata);
      video.addEventListener('playing', onPlaying);

      // Parts origin: the first frame plays further behind the edge than the
      // cushion asks, by however long the first parts took to arrive. The
      // buffer at that moment already holds the media between here and the
      // target (parts stream in faster than real time), so one forward seek
      // into it lands the session on its gap at once, silently. The
      // alternative, the governor stretching audio at 1.03 to 1.05x for tens
      // of seconds, is what a viewer hears as distortion. Same kind of
      // in-buffer forward seek Go Live makes; never past the reserve.
      if (isLowLatencyChannel && !isVodPlayback) {
        // The buffer holds only ~1 s at the first frame (the gate starts play
        // there); the backlog between here and the target lands over the next
        // second or two. So the snap waits on timeupdate until the buffer can
        // cover the jump plus a reserve, and gives up after a few seconds
        // (the governor then finishes the job).
        let snapDeadline = 0;
        const trySnap = () => {
          if (snapDeadline === 0) snapDeadline = performance.now() + COLD_START_SNAP_WINDOW_MS;
          const done = () => {
            video.removeEventListener('timeupdate', trySnap);
            onFirstPlayingRef.current = null;
          };
          // Skip mid-start forward seek on portrait (HEVC CMAF) streams where
          // flushing MSE coded-frame state can freeze playback a few seconds in (SN-641).
          if (video.videoHeight > video.videoWidth && video.videoHeight > 0) {
            done();
            return;
          }
          const latency =
            typeof hls.latency === 'number' && Number.isFinite(hls.latency) && hls.latency > 0
              ? behindLiveFromEdge(hls.latency)
              : null;
          if (latency == null) {
            if (performance.now() > snapDeadline) done();
            return;
          }
          const target = resolveLiveEdgeGap(playerSettingsRef.current.ll_target_latency, 'll');
          const over = latency - target;
          if (over < COLD_START_SNAP_MIN_SECS) {
            done();
            return;
          }
          const b = video.buffered;
          const end = b.length > 0 ? b.end(b.length - 1) : 0;
          const fwd = end - video.currentTime;
          if (fwd >= over + COLD_START_SNAP_RESERVE_SECS) {
            Logger.debug(`[HLS] first seconds ${over.toFixed(2)}s past the gap; snapping forward into ${fwd.toFixed(2)}s of buffer`);
            video.currentTime = video.currentTime + over;
            done();
            return;
          }
          if (performance.now() > snapDeadline) done();
        };
        onFirstPlayingRef.current = trySnap;
        video.addEventListener('timeupdate', trySnap);
      }

      // Scrubbing BACK on a live Twitch stream. The live window cannot hold a
      // position: the low-latency origin serves ~12 s and its watchdog snaps
      // a lagging playhead to the edge within seconds, and the whole-segment
      // path is force-seeked by hls.js past 60 s behind. So a deliberate
      // backward scrub past what the buffer already holds becomes a rewind
      // into the broadcast recording (Rust maps "this far behind live" onto
      // the VOD), with "Back to live" to return. Every programmatic seek in
      // this file moves FORWARD (edge snaps, stall nudges, Go Live), so
      // "backward by more than a few seconds" is the user's own intent.
      lastPlayheadRef.current = 0;
      deliberateBehindRef.current = false;
      bufferingRef.current = false;
      const onTimeUpdate = () => {
        if (!video.seeking) lastPlayheadRef.current = video.currentTime;
      };
      const onSeeking = () => {
        const from = lastPlayheadRef.current;
        const to = video.currentTime;
        // Every seek re-bases the live-edge smoothing window by exactly the
        // jump, so a small forward seek does not leave the readout on the
        // pre-seek distance for a full window.
        if (isLiveRef.current && from > 0) liveEdgeRef.current.shift(to - from);
        // Two seeks inside one timeupdate interval must not both measure
        // from the same origin: the second would re-apply the first shift.
        // The hand-off below re-seeks to `from`, which fires this again and
        // shifts back by exactly as much.
        lastPlayheadRef.current = to;
        if (isVodPlayback || !isTwitchPlayback) return;
        const store = useAppStore.getState();
        if (store.currentMediaType !== 'live' || store.liveRewind || store.isRestartingStream) return;
        if (!(from > 0) || to > from - LIVE_SCRUB_HANDOFF_SECS) return;
        const b = video.buffered;
        const edge = b.length > 0 ? b.end(b.length - 1) : from;
        const held = b.length > 0 ? b.start(0) : from;
        // Inside what is already buffered, and inside the 60 s hls.js
        // tolerates, the live player serves the scrub itself on both paths.
        // Remember it was the viewer's choice so the low-latency watchdog does
        // not "recover" them to the edge (it exists for droughts, not drags).
        if (to >= held && edge - to < LIVE_DVR_MAX_BEHIND_SECS) {
          deliberateBehindRef.current = true;
          return;
        }
        const behind = Math.max(0, edge - to);
        if (store.liveRewindAvailable === false) {
          // Nothing to rewind into: keep the live position and say why, once
          // per scrub, instead of silently snapping back to the edge.
          video.currentTime = from;
          store.addToast(
            store.liveRewindReason ?? noRewindWords(store.currentStream?.user_name),
            'info',
          );
          return;
        }
Logger.debug(`[player] live scrub back ${behind.toFixed(0)}s past the live window; rewinding into the recording`);
        // Hold the playhead where it was so nothing plays from the dead spot
        // while Rust resolves the recording (~1 s); the relay swap recreates
        // the player at the mapped position.
        video.currentTime = from;
        void store.rewindLive({ behindSecs: behind });
      };
      onTimeUpdateRef.current = onTimeUpdate;
      onSeekingRef.current = onSeeking;
      video.addEventListener('timeupdate', onTimeUpdate);
      video.addEventListener('seeking', onSeeking);
      // Buffering greys the LIVE button: a stalled playhead is not at the
      // edge whatever the buffer geometry says.
      const onWaiting = () => {
        bufferingRef.current = true;
      };
      const onPlayingFlag = () => {
        bufferingRef.current = false;
      };
      onWaitingRef.current = onWaiting;
      onPlayingFlagRef.current = onPlayingFlag;
      video.addEventListener('waiting', onWaiting);
      video.addEventListener('playing', onPlayingFlag);

      // Stalls for the link governor: a freeze while playing, not a pause, a
      // seek or the cold start.
      linkReportRef.current?.listeners.abort();
      linkReportRef.current?.stalls.cancel();
      linkReportRef.current = null;
      if (!isVodPlayback) {
        const stalls = createStallReporter();
        const listeners = new AbortController();
        const opts = { signal: listeners.signal };
        video.addEventListener('waiting', () => {
          if (!video.paused && !video.seeking && video.currentTime > 0) stalls.begin();
        }, opts);
        video.addEventListener('playing', () => stalls.end(), opts);
        video.addEventListener('pause', () => stalls.cancel(), opts);
        video.addEventListener('seeking', () => stalls.cancel(), opts);
        // The park arms on a pause after this player played. A rebuild's own
        // teardown pause lands before that and must not stop the new player
        // while it waits to start; a held pause arms it at the autoplay point.
        let playedHere = false;
        video.addEventListener('playing', () => {
          playedHere = true;
        }, opts);
        // The element's pause (attachPauseRoutes) lands here: a pause during a
        // resume cancels it, and one after play arms the park.
        parkOnPauseRef.current = () => {
          resyncStopRef.current?.();
          resyncStopRef.current = null;
          if (!playedHere || video.ended || useAppStore.getState().isRestartingStream) return;
          park?.paused();
        };
        video.addEventListener('play', () => {
          const outcome = park?.play();
          // Resuming at the paused frame is the viewer's place; the watchdog
          // must not read it as a drought and snap to the edge.
          if (outcome === 'resume') deliberateBehindRef.current = true;
          if (outcome !== 'resync') return;
          clearPauseIntent('main');
          Logger.warn('[Player] paused past the live window; loading again from the live edge');
          resyncStopRef.current?.();
          resyncStopRef.current = followLiveAfterResync(
            hls,
            video,
            () => recover('[Player] no video after the resync; restarting the stream'),
            (m) => Logger.info(`[Player] ${m}`),
          );
        }, opts);
        // A pinned playhead while playing on the whole-segment path restarts
        // the stream (the low-latency path has its own watchdog above). The
        // watch starts when playback does and ends with the listeners.
        if (!isLowLatencyChannel) {
          video.addEventListener('playing', () => {
            if (stopFrozenWatch) return;
            stopFrozenWatch = watchStalls(video, {
              onFrozen: () => {
                if (heldPause('main', liveKeyNow())) return;
                recover('[Player] playhead frozen while playing; restarting the stream');
              },
            });
          }, opts);
          opts.signal.addEventListener('abort', () => {
            stopFrozenWatch?.();
            stopFrozenWatch = null;
          }, { once: true });
        }
        linkReportRef.current = { stalls, listeners };
      }

    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      Logger.debug('[HLS] Using native HLS support');
      video.src = streamUrl;

      const vodStart = useAppStore.getState().vodPlayback;
      const previewVariant =
        vodStart && !vodStart.rewound_from_live && vodStart.storyboard
          ? pickStoryboardVariant(vodStart.storyboard)
          : null;
      const previewSets =
        previewVariant && vodStart?.storyboard
          ? storyboardToPlyrThumbnails(previewVariant, vodStart.storyboard.base_url, vodStart.length_seconds ?? 0)
          : [];
      const player = new Plyr(video, {
        controls: [
          'play-large',
          'play',
          'progress',
          'current-time',
          'mute',
          'volume',
          'settings',
          'pip',
          'fullscreen',
        ],
        settings: ['speed'],
        speed: {
          selected: 1,
          options: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
        },
        autoplay: currentSettings.autoplay,
        muted: soloStartMuted(currentSettings.muted),
        volume: initialVolume,
        invertTime: false,
        keyboard: { focused: true, global: true },
        tooltips: { controls: true, seek: true },
        clickToPlay: false,
        // See note in the HLS.js path above: CSS-only fullscreen, promoted to
        // a real OS window fullscreen via Tauri.
        fullscreen: { enabled: true, fallback: 'force', iosNative: false },
        i18n: plyrFullscreenI18n(translate),
        storage: { enabled: false },
        ...(previewSets.length > 0
          ? {
              previewThumbnails: {
                enabled: true,
                src: ((cb: (sets: PlyrThumbnailSet[]) => void) => cb(previewSets)) as unknown as string,
              },
            }
          : {}),
      });

      playerRef.current = player;
      setTimelineHost(containerRef.current?.querySelector<HTMLElement>('.plyr__progress') ?? null);
      playerRef.current.volume = initialVolume;
      playerRef.current.muted = soloStartMuted(currentSettings.muted);
      lastSyncedAudioRef.current = { volume: playerRef.current.volume, muted: playerRef.current.muted };

      player.on('enterfullscreen', () => syncTauriWindowFullscreen(true));
      player.on('exitfullscreen', () => syncTauriWindowFullscreen(false));
      claimPlayerFullscreen(player);

      player.on('volumechange', () => {
        if (!playerRef.current || isSoloPoppedOut()) return;
        const newVolume = playerRef.current.volume;
        const newMuted = playerRef.current.muted;
        const wasMuted = (lastSyncedAudioRef.current?.muted ?? false) || autoplayMutedRef.current;
        if (wasMuted && !newMuted && newVolume === 0) {
          const restored = unmuteFallbackVolume();
          recordSessionVolume(restored);
          lastSyncedAudioRef.current = { volume: restored, muted: false };
          playerRef.current.volume = restored;
          return;
        }
        if (autoplayMutedRef.current) {
          if (newMuted) {
            recordSessionVolume(newVolume);
            lastSyncedAudioRef.current = { volume: newVolume, muted: true };
            return;
          }
          autoplayMutedRef.current = false;
        }
        recordSessionVolume(newVolume);
        lastSyncedAudioRef.current = { volume: newVolume, muted: newMuted };

        if (volumeDebounceRef.current) clearTimeout(volumeDebounceRef.current);
        volumeDebounceRef.current = setTimeout(() => persistPlayerVolume(newVolume, newMuted), 300);
      });

      const onSafariLoadedMetadata = () => {
        if (isSoloPoppedOut()) {
          video.muted = true;
          return;
        }
        video.play().catch(e => Logger.debug('Initial play failed:', e));
      };
      
      onLoadedMetadataRef.current = onSafariLoadedMetadata;
      video.addEventListener('loadedmetadata', onSafariLoadedMetadata);

    } else {
      Logger.error('[HLS] HLS is not supported in this browser');
    }
    // Depends on streamUrl only: settings, isAutoSwitching and handleStreamOffline
    // are read from refs, so volume/muted changes never recreate the player.
  }, [streamUrl]);

  // Freeze the loader the moment a restart begins. The backend (relay + LL
  // origin) stops before the new stream URL arrives, so without this the old
  // hls.js instance keeps polling a dead origin for the ~1-2s of resolve time and
  // churns non-fatal errors (fragGap "GAP tag found", empty loads) that count
  // toward the auto-switch error budget. The [streamUrl] effect below does the
  // real teardown when the new URL lands; this only stops network activity.
  useEffect(() => {
    if (!isRestartingStream) return;
    try {
      hlsRef.current?.stopLoad();
    } catch {
      /* instance may be mid-teardown */
    }
  }, [isRestartingStream]);

  useEffect(() => {
    // The offline room plays nothing live: no pause to keep.
    if (streamUrl === 'offline') clearPauseIntent('main');
    const videoElement = videoRef.current;
    if (!videoElement || !streamUrl) return;

    const video = videoElement;

    // The readout's 250 ms tick runs only while the video plays (or seeks) and
    // the window is shown; a paused or hidden player costs no wakes at all.
    const syncLiveTick = () => {
      const wanted = liveTickWanted({
        live: isLiveRef.current,
        paused: video.paused,
        seeking: video.seeking,
        hidden: isWindowHidden(),
      });
      if (wanted && progressUpdateIntervalRef.current === null) {
        progressUpdateIntervalRef.current = setInterval(updateLiveTimeDisplay, 250);
      } else if (!wanted) {
        stopLiveTick();
      }
    };
    // Play, pause and seeks change what the readout says, so they recompute at
    // once instead of waiting for the next tick; every event re-checks the tick.
    const wakeLiveTime = (e: Event) => {
      if (e.type === 'pause') {
        bufferingRef.current = false;
      }
      if (liveWake(e.type).recompute) {
        liveTextComputedAtRef.current = 0;
        latencyComputedAtRef.current = 0;
        updateLiveTimeDisplay();
      }
      syncLiveTick();
    };
    const wakeEvents = ['play', 'pause', 'seeking', 'seeked', 'timeupdate'] as const;
    for (const ev of wakeEvents) video.addEventListener(ev, wakeLiveTime);
    const offLiveVisibility = onWindowVisibility(() => {
      if (!isWindowHidden()) {
        liveTextComputedAtRef.current = 0;
        latencyComputedAtRef.current = 0;
        updateLiveTimeDisplay();
      }
      syncLiveTick();
    });
    // Plyr writes its own clock into the readout on every timeupdate; this
    // puts ours back in the same task, before the frame paints. It watches the
    // whole player, so a rebuilt control bar is found again.
    const liveRoot = containerRef.current;
    const stopLiveRepair = liveRoot
      ? liveReadoutRepair({
          root: liveRoot,
          find: () => liveRoot.querySelector<HTMLElement>('.plyr__time--current'),
          text: () => (isLiveRef.current && !liveAtLiveRef.current ? liveTextRef.current : null),
        })
      : null;
    updateLiveTimeDisplay();
    syncLiveTick();

    // Held in an effect-scoped variable so the single cleanup below always
    // tears everything down.
    let recreateTimeoutId: ReturnType<typeof setTimeout> | null = null;

    // HLS.js doesn't handle reusing instances well after detach/attach cycles.
    if (hlsRef.current) {
      Logger.debug('[HLS] Stream URL changed, destroying old HLS instance before creating new one:', streamUrl);

      try {
        hlsRef.current.stopLoad();
        hlsRef.current.detachMedia();
        hlsRef.current.destroy();
      } catch (e) {
        Logger.warn('[HLS] Error destroying old HLS instance:', e);
      }
      hlsRef.current = null;

      video.pause();
      video.removeAttribute('src');

      if (video.srcObject) {
        video.srcObject = null;
      }

      video.load();

      // Small delay to ensure video element is fully reset before loading new stream
      // This prevents corrupted TS packets from old stream mixing with new stream
      recreateTimeoutId = setTimeout(() => {
        createPlayer();
      }, 100);
    } else {
      createPlayer();
    }

    return () => {
      createSeqRef.current++;
      if (recreateTimeoutId) clearTimeout(recreateTimeoutId);
      mp4CleanupRef.current?.();
      mp4CleanupRef.current = null;
      stopLiveTick();
      stopLiveRepair?.();
      offLiveVisibility();

      if (latencyGovernorStopRef.current) {
        latencyGovernorStopRef.current();
        latencyGovernorStopRef.current = null;
      }

      if (behindLiveWatchdogRef.current) {
        clearInterval(behindLiveWatchdogRef.current);
        behindLiveWatchdogRef.current = null;
      }

      stopLLDiagnostics();

      for (const ev of wakeEvents) videoElement.removeEventListener(ev, wakeLiveTime);
      pauseParkRef.current?.dispose();
      pauseParkRef.current = null;
      parkOnPauseRef.current = null;
      resyncStopRef.current?.();
      resyncStopRef.current = null;

      if (hlsRef.current) {
        try {
          hlsRef.current.destroy();
        } catch (e) {
          Logger.warn('Error destroying HLS on cleanup:', e);
        }
        hlsRef.current = null;
      }

      // CRITICAL: Stop the video decoder BEFORE Plyr.destroy() re-parents the <video> element.
      // React 18 StrictMode double-fires effects (mount → cleanup → mount). If the video is
      // actively decoding when Plyr moves it in the DOM, WebView2's hardware decoder loses its
      // DirectComposition surface — resulting in audio-only playback (black/frozen frame).
      const nextUrl = useAppStore.getState().streamUrl;
      if (!nextUrl || nextUrl === 'offline') {
        soloSessionAudio.key = null;
        cancelPendingLiveRewind();
        queuedLiveRewind = null;
      }

      if (playerRef.current) {
        // A switch to another stream builds the next player right after this
        // cleanup (the player is keyed on its URL); stopping the stream (no
        // URL) or going offline does not.
        handOffPlayerFullscreen(playerRef.current, { nextPlayerComing: !!nextUrl && nextUrl !== 'offline' });
        if (videoElement) {
          videoElement.pause();
          videoElement.removeAttribute('src');
          videoElement.load();
        }
        playerRef.current.destroy();
        playerRef.current = null;
        setTimelineHost(null);
      }

      isLiveRef.current = true;
      userInitiatedPauseRef.current = false;

      if (videoElement) {
        const playingHandler = onPlayingRef.current;
        const metadataHandler = onLoadedMetadataRef.current;
        const seekingHandler = onSeekingRef.current;
        const timeUpdateHandler = onTimeUpdateRef.current;
        const waitingHandler = onWaitingRef.current;
        const firstPlayingHandler = onFirstPlayingRef.current;
        if (firstPlayingHandler) videoElement.removeEventListener('timeupdate', firstPlayingHandler);
        onFirstPlayingRef.current = null;
        const playingFlagHandler = onPlayingFlagRef.current;
        if (playingHandler) videoElement.removeEventListener('playing', playingHandler);
        if (metadataHandler) videoElement.removeEventListener('loadedmetadata', metadataHandler);
        if (seekingHandler) videoElement.removeEventListener('seeking', seekingHandler);
        if (timeUpdateHandler) videoElement.removeEventListener('timeupdate', timeUpdateHandler);
        if (waitingHandler) videoElement.removeEventListener('waiting', waitingHandler);
        if (playingFlagHandler) videoElement.removeEventListener('playing', playingFlagHandler);
      }
      linkReportRef.current?.listeners.abort();
      linkReportRef.current?.stalls.cancel();
      linkReportRef.current = null;
      const debouncer = volumeDebounceRef.current;
      const gateTimeout = bufferGateTimeoutRef.current;
      if (debouncer) clearTimeout(debouncer);
      if (gateTimeout) clearTimeout(gateTimeout);

      fatalErrorCountRef.current = 0;
      manifestErrorCountRef.current = 0;
      nonFatalErrorCountRef.current = 0;
      lastSuccessfulPlayRef.current = 0;
      lastErrorTimeRef.current = 0;
      lastFragLoadedTimeRef.current = 0;
    };
  // createPlayer is intentionally excluded: its only dep is streamUrl (already listed).
  // Including it causes double-creation on fresh mounts because React gives useCallback
  // a new identity on the very first render, firing this effect twice.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamUrl, updateLiveTimeDisplay]);

  // Update volume when Start volume or muted changes externally (still muted while a hold is on).
  // Compare Start volume against lastStartVolumeRef so persisting muted never snaps an
  // in-session player slider change back to Start volume (SN-787, SN-900).
  useEffect(() => {
    const startVolumeChanged = lastStartVolumeRef.current !== playerSettings.volume;
    lastStartVolumeRef.current = playerSettings.volume;
    const prev = lastSyncedAudioRef.current;
    const mutedChanged = prev.muted !== playerSettings.muted && !isOwnMuteEcho(playerSettings.muted);
    if (startVolumeChanged) {
      recordSessionVolume(playerSettings.volume);
    }
    lastSyncedAudioRef.current = {
      volume: startVolumeChanged ? playerSettings.volume : prev.volume,
      muted: isOwnMuteEcho(playerSettings.muted) ? prev.muted : playerSettings.muted,
    };
    const target = playerRef.current ?? videoRef.current;
    if (!target) return;
    if (startVolumeChanged && target.volume !== playerSettings.volume) {
      target.volume = playerSettings.volume;
    }
    if (mutedChanged && !autoplayMutedRef.current) {
      const targetMuted = soloStartMuted(playerSettings.muted);
      if (target.muted !== targetMuted) {
        target.muted = targetMuted;
      }
    }
  }, [playerSettings.volume, playerSettings.muted]);

  // Clear pending live-rewind debounce/queue if the viewer switches channels (SN-910).
  const activeChannelLogin = currentStream?.user_login?.toLowerCase() ?? null;
  useEffect(() => {
    if (pendingLiveRewind && pendingLiveRewind.channel !== activeChannelLogin) {
      cancelPendingLiveRewind();
    }
    if (queuedLiveRewind && queuedLiveRewind.channel !== activeChannelLogin) {
      queuedLiveRewind = null;
    }
  }, [activeChannelLogin]);

  // The cushion is baked into the hls.js instance at construction, so a restart
  // is the only way to apply the toggle in BOTH directions: loosening (on -> off)
  // cannot be eased in without seeking the playhead backward, which is unsafe on
  // a live stream.
  //
  // Compared against the PREVIOUS value (seeded to the current one) rather than a
  // first-run flag: a first-run flag lets StrictMode's second invoke fire a
  // restart on mount, which remounts and loops (the toast spam).
  const prevLowLatencyRef = useRef(playerSettings.experimental_low_latency);
  useEffect(() => {
    if (prevLowLatencyRef.current === playerSettings.experimental_low_latency) return;
    prevLowLatencyRef.current = playerSettings.experimental_low_latency;
    // Rust applied the new mode to the origin kill switch when the setting was
    // saved (the store only updates after that write), so the restarted stream's
    // origin probe already honors it.
    if (currentStream && currentMediaType === 'live') {
      Logger.debug('[HLS] Low Latency toggled — restarting stream to apply');
      restartStream();
    }
  }, [playerSettings.experimental_low_latency]); // eslint-disable-line react-hooks/exhaustive-deps

  // Expose an imperative control adapter to the keybinding engine. Methods read
  // playerRef.current at call time so they survive player recreation; isActive()
  // reports false for native-control MP4 clips (no Plyr instance), which keeps
  // player-context hotkeys from firing when there is nothing to control.
  useEffect(() => {
    const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
    const controls: PlayerControls = {
      isActive: () => playerRef.current !== null,
      getCurrentTime: () => {
        const v = videoRef.current;
        return v && Number.isFinite(v.currentTime) ? v.currentTime : null;
      },
      togglePlay: () => playerRef.current?.togglePlay(),
      toggleMute: () => {
        const p = playerRef.current;
        if (!p) return;
        const fallback = unmuteFallbackVolume();
        const next = toggleVolumeMute(p, fallback);
        recordSessionVolume(next.volume);
        lastSyncedAudioRef.current = { volume: next.volume, muted: next.muted };
      },
      toggleFullscreen: () => playerRef.current?.fullscreen.toggle(),
      // Shares stepVolume with the wheel so the hotkey and the mouse can't drift
      // apart on step size or on what happens to mute at the rails.
      volumeUp: () => {
        const p = playerRef.current;
        if (p) stepVolume(p, 1, WHEEL_VOLUME_STEP);
      },
      volumeDown: () => {
        const p = playerRef.current;
        if (p) stepVolume(p, -1, WHEEL_VOLUME_STEP);
      },
      seekForward: () => {
        cancelPendingLiveRewind();
        const p = playerRef.current;
        if (!p) return;
        p.forward(10);
        const v = videoRef.current;
        if (v && deliberateBehindRef.current && v.buffered.length > 0) {
          const edge = v.buffered.end(v.buffered.length - 1);
          if (edge - v.currentTime <= 3) deliberateBehindRef.current = false;
        }
      },
      seekBackward: () => {
        const STEP = 10;
        const store = useAppStore.getState();
        const isLive = store.currentMediaType === 'live' && !store.liveRewind;
        const channelLogin = store.currentStream?.user_login?.toLowerCase() ?? null;
        const isLiveTwitch =
          isLive &&
          channelLogin !== null &&
          store.currentStream != null &&
          streamProvider(store.currentStream) === 'twitch';

        if (!isLiveTwitch) {
          if (isLive) deliberateBehindRef.current = true;
          playerRef.current?.rewind(STEP);
          return;
        }

        if (rewindInFlightChannel === channelLogin) {
          queuedLiveRewind = {
            channel: channelLogin,
            secs: (queuedLiveRewind?.channel === channelLogin ? queuedLiveRewind.secs : 0) + STEP,
          };
          return;
        }
        if (store.isRestartingStream) return;

        if (pendingLiveRewind && pendingLiveRewind.channel === channelLogin) {
          if (pendingLiveRewind.timer) clearTimeout(pendingLiveRewind.timer);
          pendingLiveRewind.behindSecs += STEP;
          const targetBehind = pendingLiveRewind.behindSecs;
          pendingLiveRewind.timer = setTimeout(() => {
            pendingLiveRewind = null;
            launchLiveRewind(channelLogin, targetBehind);
          }, 280);
          return;
        }

        const video = videoRef.current;
        if (!video) {
          playerRef.current?.rewind(STEP);
          return;
        }
        const b = video.buffered;
        const edge = b.length > 0 ? b.end(b.length - 1) : video.currentTime;
        const held = b.length > 0 ? b.start(0) : 0;
        const desired = video.currentTime - STEP;
        const hls = hlsRef.current;
        const playing = hls ? (hls.levels[hls.currentLevel] ?? hls.levels[hls.loadLevel]) : undefined;
        const move =
          b.length > 0
            ? liveKeyRewind({
                currentTime: video.currentTime,
                step: STEP,
                bufferStart: held,
                bufferEnd: edge,
                windowStart: playing?.details?.fragments?.[0]?.start ?? null,
                maxBehind: LIVE_DVR_MAX_BEHIND_SECS,
              })
            : { kind: 'recording' as const };
        if (move.kind === 'seek') {
          deliberateBehindRef.current = true;
          video.currentTime = move.to;
          return;
        }

        if (store.liveRewindAvailable === false) {
          store.addToast(
            store.liveRewindReason ?? noRewindWords(store.currentStream?.user_name),
            'info',
          );
          return;
        }

        const initialBehind = Math.max(edge - desired, 45);
        pendingLiveRewind = {
          channel: channelLogin,
          behindSecs: initialBehind,
          timer: setTimeout(() => {
            pendingLiveRewind = null;
            launchLiveRewind(channelLogin, initialBehind);
          }, 280),
        };
      },
      togglePip: () => {
        void toggleSoloPipRef.current();
      },
      speedUp: () => {
        const p = playerRef.current;
        if (!p) return;
        const i = SPEEDS.indexOf(p.speed);
        p.speed = SPEEDS[Math.min(SPEEDS.length - 1, (i < 0 ? 3 : i) + 1)];
      },
      speedDown: () => {
        const p = playerRef.current;
        if (!p) return;
        const i = SPEEDS.indexOf(p.speed);
        p.speed = SPEEDS[Math.max(0, (i < 0 ? 3 : i) - 1)];
      },
      goLive: () => {
        cancelPendingLiveRewind();
        liveActionRef.current();
      },
    };
    registerPlayerControls(controls);
    return () => registerPlayerControls(null);
  }, []);

  // Solo Picture-in-Picture via a dedicated always-on-top Tauri popout window
  // instead of Chromium's native requestPictureInPicture (which hardcodes the
  // window title to "tauri.localhost") (SN-933). State lives in utils/soloPopout
  // so <VideoPlayer key={streamUrl} /> remounts never close the popout.
  const soloPoppedOut = useSoloPoppedOut();
  const toggleSoloPipRef = useRef<() => Promise<void>>(async () => {});

  const buildSoloPopoutSeed = useCallback(() => {
    const store = useAppStore.getState();
    const s = store.currentStream;
    if (!s || !store.streamUrl || store.streamUrl === 'offline') return null;
    const prov = streamProvider(s);
    const v = videoRef.current;
    const p = playerRef.current;
    const mt = store.currentMediaType;
    const isRecordedMedia =
      mt === 'video' ||
      mt === 'clip' ||
      Boolean(store.liveRewind) ||
      (mt === 'offline_chat' && store.streamUrl !== 'offline');
    const mediaType: 'live' | 'video' | 'clip' =
      mt === 'clip' ? 'clip' : isRecordedMedia ? 'video' : 'live';
    const startTimeSecs =
      mediaType !== 'live' && v && Number.isFinite(v.currentTime) && v.currentTime > 0
        ? v.currentTime
        : undefined;
    const saved = getSavedSoloPopoutAudio();
    const volume = isSoloPoppedOut()
      ? (saved?.volume ?? lastSyncedAudioRef.current.volume)
      : (p?.volume ?? v?.volume ?? lastSyncedAudioRef.current.volume ?? 1);
    const muted = isSoloPoppedOut()
      ? (saved?.muted ?? lastSyncedAudioRef.current.muted)
      : (p?.muted ?? v?.muted ?? lastSyncedAudioRef.current.muted ?? false);
    return {
      slotId: 'solo-pip',
      provider: prov,
      channelLogin: s.user_login,
      channelId: s.user_id || undefined,
      channelName: s.user_name || s.user_login,
      profileImageUrl: s.profile_image_url || undefined,
      title: s.title || undefined,
      gameName: s.game_name || undefined,
      broadcasterType: s.broadcaster_type || undefined,
      streamUrl: store.streamUrl,
      volume,
      muted,
      allMuted: false,
      quality: store.settings.quality || undefined,
      startedAt: s.started_at || undefined,
      alwaysOnTop: true,
      mediaType,
      startTimeSecs,
    };
  }, []);

  const toggleSoloPip = useCallback(async () => {
    if (isSoloPoppedOut()) {
      await closeSoloPopout();
      return;
    }
    const seed = buildSoloPopoutSeed();
    if (!seed) return;
    const opened = await openSoloPopout(seed, { volume: seed.volume, muted: seed.muted });
    if (opened) {
      const v = videoRef.current;
      if (v) {
        if (playerRef.current) playerRef.current.muted = true;
        else v.muted = true;
        v.pause();
        pauseParkRef.current?.paused();
      }
      return;
    }
    const p = playerRef.current;
    if (p) {
      try {
        p.pip = !p.pip;
      } catch {
        // ignore
      }
    }
  }, [buildSoloPopoutSeed]);

  useEffect(() => {
    toggleSoloPipRef.current = toggleSoloPip;
  }, [toggleSoloPip]);

  // Intercept Plyr's native PiP toolbar button click so it opens StreamNook's
  // titled solo popout window instead of Chromium's "tauri.localhost" PiP (SN-933).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onClickCapture = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest?.('[data-plyr="pip"]')) return;
      e.preventDefault();
      e.stopPropagation();
      void toggleSoloPipRef.current();
    };
    el.addEventListener('click', onClickCapture, true);
    return () => el.removeEventListener('click', onClickCapture, true);
  }, []);

  // Listen for Solo PiP close + retry so inline playback resumes at the right
  // VOD timestamp, volume/mute, and pause state.
  useEffect(() => {
    const unClosed = onSoloPopoutClosed((ret) => {
      const v = videoRef.current;
      const p = playerRef.current;
      const store = useAppStore.getState();
      const mt = store.currentMediaType;
      const isRecordedMedia =
        mt === 'video' ||
        mt === 'clip' ||
        Boolean(store.liveRewind) ||
        (mt === 'offline_chat' && store.streamUrl !== 'offline');
      const saved = getSavedSoloPopoutAudio();
      const restoreVol = ret
        ? Math.max(0, Math.min(1, ret.volumePct / 100))
        : (saved?.volume ?? lastSyncedAudioRef.current.volume);
      const restoreMuted = ret
        ? ret.muted
        : (saved?.muted ?? lastSyncedAudioRef.current.muted);
      lastSyncedAudioRef.current = { volume: restoreVol, muted: restoreMuted };
      if (p) {
        p.volume = restoreVol;
        p.muted = restoreMuted;
      } else if (v) {
        v.volume = restoreVol;
        v.muted = restoreMuted;
      }
      if (ret) {
        persistPlayerVolume(restoreVol, restoreMuted);
      }
      if (v && isRecordedMedia && ret && ret.currentTimeMs !== null && Number.isFinite(ret.currentTimeMs)) {
        try {
          v.currentTime = ret.currentTimeMs / 1000;
        } catch {
          // ignore
        }
      }
      if (v && !(ret?.paused)) {
        // Leave pausePark.play() to the <video> 'play' listener so a live
        // return past the resync window still runs followLiveAfterResync().
        v.play().catch(() => {});
      }
    });
    const unRetry = onSoloPopoutRetry(() => {
      void useAppStore.getState().restartStream();
    });
    return () => {
      unClosed();
      unRetry();
    };
  }, []);

  // Keep the open Solo PiP window synced when title, channel, or streamUrl updates,
  // and close it automatically if the stream goes offline or closes.
  useEffect(() => {
    if (!soloPoppedOut) return;
    if (!streamUrl || streamUrl === 'offline' || !currentStream) {
      void closeSoloPopout();
      return;
    }
    const seed = buildSoloPopoutSeed();
    if (seed) {
      void syncSoloPopout(seed);
    }
  }, [
    soloPoppedOut,
    streamUrl,
    currentStream?.user_login,
    currentStream?.user_name,
    currentStream?.title,
    currentStream?.game_name,
    currentMediaType,
    liveRewind,
    buildSoloPopoutSeed,
    currentStream,
  ]);

  // The <video> element's own routes (utils/pauseRoutes.ts). Click vs
  // double-click on the video surface (live/VOD Plyr path only): a single click
  // toggles play/pause, a double click leaves fullscreen to Plyr and only
  // cancels the pending click, so it never blips play/pause (which on a live
  // stream would force a rebuffer).
  // Listeners live on the <video> node itself, so clicks on the controls bar and
  // the overlay buttons are unaffected. Clip playback uses native controls (no
  // Plyr); there playerRef is null and the click routes no-op, leaving native
  // behavior intact. Every pause of the element reports to Rust's earning gate
  // (which counts it only once it outlives its grace window, so the transient
  // pause of a source reload never gates earning off) and reaches the park.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    return attachPauseRoutes(video, {
      togglePlay: () => playerRef.current?.togglePlay(),
      clickToPause: () => playerSettingsRef.current.click_to_pause === true,
      releaseFocus: releaseTypingFocus,
      reportPaused: () => {
        if (isSoloPoppedOut()) return;
        invoke('report_player_state', { state: 'paused' }).catch(() => {});
      },
      parkPaused: () => parkOnPauseRef.current?.(),
    });
  }, []);

  // Mouse volume: wheel to change it, middle click to mute. One-handed control
  // for people who don't want to reach for the keyboard.
  //
  // Listeners sit on the player container and nowhere else, so chat, the
  // sidebar, settings and every menu keep their own scrolling — they aren't in
  // this subtree at all. Inside the subtree, ignoresPlayerMouse steps aside for
  // Plyr's menus and its volume slider (which runs its own wheel handler).
  //
  // Registered natively with passive: false because React's onWheel is passive
  // at the root, where preventDefault does nothing. Settings are read from a ref
  // so this stays mounted for the component's life, like the click handler above.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const volumeTarget = () => playerRef.current ?? videoRef.current;

    const onWheel = (e: WheelEvent) => {
      const s = playerSettingsRef.current;
      // Shift claims the wheel for the channel About reveal whenever both
      // gestures are enabled. Return without consuming so the event bubbles up
      // to ChannelAboutReveal, which owns that half.
      if (e.shiftKey && aboutRevealNeedsShift(s)) return;
      if (!scrollVolumeOn(s)) return;
      // A purely horizontal scroll isn't ours. Chromium turns Shift + wheel into
      // one, so this also keeps a shift-scroll from being swallowed to no effect
      // when the About reveal is switched off.
      if (e.deltaY === 0) return;
      if (ignoresPlayerMouse(e.target)) return;
      const target = volumeTarget();
      if (!target) return;

      // Consume the event even when the accumulator hasn't reached a whole step
      // yet: a sub-notch trackpad nudge must not fall through to the channel
      // About reveal listening on the wrapper above us.
      e.preventDefault();
      e.stopPropagation();

      const steps = wheelAccumRef.current(e, performance.now());
      if (steps === 0) return;
      const next = stepVolume(target, steps, s?.wheel_volume_step ?? WHEEL_VOLUME_STEP);
      showOsd(next.volume, next.muted);
    };

    // Suppress the middle-click autoscroll ring before it starts. Preventing the
    // default here does not stop the auxclick that follows.
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 1) return;
      if (!(playerSettingsRef.current?.middle_click_mute ?? true)) return;
      if (ignoresPlayerMouse(e.target)) return;
      e.preventDefault();
    };

    const onAuxClick = (e: MouseEvent) => {
      if (e.button !== 1) return;
      if (!(playerSettingsRef.current?.middle_click_mute ?? true)) return;
      if (ignoresPlayerMouse(e.target)) return;
      const target = volumeTarget();
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      const fallback = unmuteFallbackVolume();
      const next = toggleVolumeMute(target, fallback);
      recordSessionVolume(next.volume);
      lastSyncedAudioRef.current = { volume: next.volume, muted: next.muted };
      showOsd(next.volume, next.muted);
    };

    // Plyr shows the mute button as pressed when volume === 0 even if muted === false;
    // clicking it once would otherwise flip muted false -> true (requiring a second click
    // to restore audio). Handle the 0% unmuted case in one click (SN-920).
    const onMuteButtonClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement | null)?.closest?.('button[data-plyr="mute"]');
      if (!btn) return;
      const target = volumeTarget();
      if (!target || target.muted || target.volume > 0) return;
      e.preventDefault();
      e.stopPropagation();
      const fallback = unmuteFallbackVolume();
      const next = toggleVolumeMute(target, fallback);
      recordSessionVolume(next.volume);
      lastSyncedAudioRef.current = { volume: next.volume, muted: next.muted };
      showOsd(next.volume, next.muted);
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    container.addEventListener('mousedown', onMouseDown, { capture: true });
    container.addEventListener('auxclick', onAuxClick);
    container.addEventListener('click', onMuteButtonClick, { capture: true });
    return () => {
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('mousedown', onMouseDown, { capture: true });
      container.removeEventListener('auxclick', onAuxClick);
      container.removeEventListener('click', onMuteButtonClick, { capture: true });
    };
  }, [showOsd]);

  // Plyr's seek bar reads whole-pixel mouse coordinates; hand it the exact
  // pointer so a drop lands on the thumb at every display scale. On the
  // container, so it outlives every player rebuild.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    return exactSeekPointer(container);
  }, []);

  useEffect(() => {
    if (availableQualities.length > 0 && playerReady) {
      updateQualityMenu();
    }
  }, [availableQualities, playerReady, updateQualityMenu]);

  // Rust moved "Auto" to another rendition: only the label changes, so an
  // open menu stays where it is.
  const autoQuality = useAppStore((s) => s.autoQuality);
  useEffect(() => {
    const value = containerRef.current?.querySelector('[data-plyr="quality"] .plyr__menu__value');
    if (!value) return;
    value.textContent = qualityLabel(autoQuality ? 'auto' : (activeQuality ?? settings.quality), t, autoQuality, undefined, sourceQuality);
  }, [autoQuality, activeQuality, settings.quality, sourceQuality, t]);

  // The menu DOM can appear after this fires, so retry until it exists.
  useEffect(() => {
    if (!playerReady) return;
    const container = containerRef.current;
    if (!container) return;
    if (!statsAvailable) {
      container.querySelector('[data-streamnook-stats]')?.remove();
      return;
    }
    let attempts = 0;
    let cancelled = false;
    const inject = () => {
      if (cancelled) return;
      const settingsHome = container.querySelector('.plyr__menu [role="menu"]');
      if (!settingsHome) {
        if (attempts++ < 25) setTimeout(inject, 200);
        return;
      }
      if (settingsHome.querySelector('[data-streamnook-stats]')) return;
      const item = document.createElement('button');
      item.className = 'plyr__control';
      item.setAttribute('data-streamnook-stats', '');
      item.setAttribute('type', 'button');
      item.setAttribute('role', 'menuitem');
      item.innerHTML = `<span>Stats<span class="plyr__menu__value" data-stats-value>${showStatsRef.current ? 'On' : 'Off'}</span></span>`;
      item.addEventListener('click', toggleStats);
      settingsHome.appendChild(item);
    };
    inject();
    return () => {
      cancelled = true;
    };
  }, [playerReady, statsAvailable, toggleStats]);

  const flipVideoHorizontal = settings.video_player?.flip_video_horizontal === true;
  const flipVideoHorizontalRef = useRef(flipVideoHorizontal);
  flipVideoHorizontalRef.current = flipVideoHorizontal;
  const toggleFlipVideoHorizontal = useCallback(() => {
    const cur = useAppStore.getState().settings;
    void useAppStore.getState().updateSettings({
      ...cur,
      video_player: {
        ...cur.video_player,
        flip_video_horizontal: !cur.video_player?.flip_video_horizontal,
      },
    });
  }, []);

  useEffect(() => {
    if (!playerReady) return;
    const container = containerRef.current;
    if (!container) return;
    let attempts = 0;
    let cancelled = false;
    const inject = () => {
      if (cancelled) return;
      const settingsHome = container.querySelector('.plyr__menu [role="menu"]');
      if (!settingsHome) {
        if (attempts++ < 25) setTimeout(inject, 200);
        return;
      }
      if (settingsHome.querySelector('[data-streamnook-flip]')) return;
      const item = document.createElement('button');
      item.className = 'plyr__control';
      item.setAttribute('data-streamnook-flip', '');
      item.setAttribute('type', 'button');
      item.setAttribute('role', 'menuitem');
      const label = document.createElement('span');
      const labelText = document.createElement('span');
      labelText.setAttribute('data-flip-label', '');
      labelText.textContent = t('player-menu-flip-horizontal');
      const value = document.createElement('span');
      value.className = 'plyr__menu__value';
      value.setAttribute('data-flip-value', '');
      value.textContent = flipVideoHorizontalRef.current ? t('common-on') : t('common-off');
      label.appendChild(labelText);
      label.appendChild(value);
      item.appendChild(label);
      item.addEventListener('click', toggleFlipVideoHorizontal);
      settingsHome.appendChild(item);
    };
    inject();
    return () => {
      cancelled = true;
    };
  }, [playerReady, t, toggleFlipVideoHorizontal]);

  useEffect(() => {
    const item = containerRef.current?.querySelector('[data-streamnook-flip]');
    if (!item) return;
    const label = item.querySelector('[data-flip-label]');
    if (label) label.textContent = t('player-menu-flip-horizontal');
    const value = item.querySelector('[data-flip-value]');
    if (value) value.textContent = flipVideoHorizontal ? t('common-on') : t('common-off');
  }, [flipVideoHorizontal, t]);

  useEffect(() => {
    const span = containerRef.current?.querySelector('[data-streamnook-stats] [data-stats-value]');
    if (span) span.textContent = showStats ? 'On' : 'Off';
  }, [showStats]);

  /// True while one of Plyr's settings menus (Quality, Speed, Captions, our
  /// injected Quality submenu) is open.
  ///
  /// Plyr marks the open menu with `aria-expanded="true"` on its toggle, which
  /// is the only reliable signal — the menu itself is only visually hidden, so
  /// checking for its presence in the DOM is always true.
  ///
  /// The Songs popover counts too. It is portaled to the page's body, so it
  /// is found on the document, not inside the player.
  const isPlayerMenuOpen = useCallback(
    () => !!containerRef.current?.querySelector('.plyr__menu [aria-expanded="true"]') || songsFlyoutOpen(document),
    [],
  );
  // The seek bar is held: a fine drag on a VOD, or Plyr's own range mid-drag.
  // Someone holding still to read a frame has not walked away.
  const isSeekHeld = useCallback(
    () => !!containerRef.current?.querySelector('.plyr__progress.sn-scrubbing, .plyr__progress input:active'),
    [],
  );

  const startOverlayHideTimer = useCallback(() => {
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    if (alwaysShowStreamInfoRef.current) return;
    overlayTimerRef.current = setTimeout(() => {
      // Never time the overlay out from under an open menu or a held seek
      // bar: both live inside the overlay, so hiding it mid-interaction
      // cancels whatever the user was in the middle of choosing.
      if (alwaysShowStreamInfoRef.current || isPlayerMenuOpen() || isSeekHeld()) {
        startOverlayHideTimer();
        return;
      }
      setShowOverlay(false);
    }, OVERLAY_HIDE_DELAY);
  }, [isPlayerMenuOpen, isSeekHeld]);

  // A real VOD timeline: Plyr's full VOD bar, where muted marks are useful.
  // A rewind is excluded because it always plays a RECORDING VOD, for which
  // Twitch reports no mute info at all (probed 2026-09-12).
  const isVodTimeline = !!vodPlayback && !vodPlayback.rewound_from_live;
  const mutedRanges = isVodTimeline ? (vodPlayback.muted_segments ?? NO_MUTED_RANGES) : NO_MUTED_RANGES;
  const activeMute = useMutedSegmentNotice(videoRef, mutedRanges);
  // Chapters: the categories the broadcast ran under, for the bar gaps, the
  // hover name and the list. From two chapters (one is the category the
  // card already shows). Same gate as the muted marks: a real VOD timeline.
  const chapters = isVodTimeline ? (vodPlayback.chapters ?? NO_CHAPTERS) : NO_CHAPTERS;
  const hasChapters = chapters.length >= 2;
  const currentChapter = useCurrentChapter(videoRef, chapters);
  // The top-right action row, as an element: it mounts with the hover overlay
  // and the fit's observer follows it (SN-757).
  const [headerRowEl, setHeaderRowEl] = useState<HTMLDivElement | null>(null);
  const headerFit = usePlayerHeaderFit(headerRowEl);
  // The same pick the Plyr constructor makes, so "has a preview" here is
  // exactly whether Plyr was given frames. O(variants), no expansion.
  const hasPreview = isVodTimeline && !!vodPlayback.storyboard && pickStoryboardVariant(vodPlayback.storyboard) !== null;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!hasChapters) {
      container.querySelector('[data-streamnook-chapters]')?.remove();
      return;
    }
    if (!playerReady) return;
    return injectPlyrControl(container, {
      attr: 'data-streamnook-chapters',
      className: 'sn-chapters-btn',
      html: CHAPTERS_BUTTON_HTML,
      onClick: () => setChaptersOpen((o) => !o),
      place: (controls) => {
        const times = controls.querySelectorAll(':scope > .plyr__time');
        const last = times[times.length - 1];
        if (last) return { after: last };
        const menu = controls.querySelector('.plyr__menu');
        return menu ? { before: menu } : null;
      },
      onInserted: (btn) => {
        const label = btn.querySelector('.sn-chapters-btn__label');
        if (label) label.textContent = currentChapterTitleRef.current ?? 'Chapters';
      },
    });
  }, [playerReady, hasChapters]);

  // The label follows the playhead's chapter (two renders per chapter, see
  // useCurrentChapter). The ref covers a control inserted after this ran.
  useEffect(() => {
    currentChapterTitleRef.current = currentChapter?.title ?? null;
    if (!hasChapters) return;
    const label = containerRef.current?.querySelector('[data-streamnook-chapters] .sn-chapters-btn__label');
    if (label) label.textContent = currentChapter?.title ?? 'Chapters';
  }, [currentChapter, playerReady, hasChapters]);

  // Capture phase, like the Audio Boost popover, so it runs before the player's
  // own handlers; the control itself is excluded so a second click closes it.
  useEffect(() => {
    if (!chaptersOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Handled: the same press must not also leave full screen.
      e.preventDefault();
      setChaptersOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      const panel = chaptersMenuRef.current;
      const btn = containerRef.current?.querySelector('[data-streamnook-chapters]');
      const target = e.target as Node;
      if (panel && !panel.contains(target) && !(btn && btn.contains(target))) {
        setChaptersOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown, true);
    };
  }, [chaptersOpen]);

  // Rust decides what a report may write from the `play_id` it stamped on the
  // start: only a VOD the viewer opened files a Continue Watching entry. A live
  // rewind (which the `seeking` handler in this file starts by itself for any
  // backward scrub over 3 s) only updates the live session's bookmark, in
  // memory. The page must not grow its own "is this deliberate?" test again: a
  // wrong answer here is what once filed a card for every stream watched.
  useVodProgressReporter(
    videoRef,
    vodPlayback
      ? {
          videoId: vodPlayback.video_id,
          playId: vodPlayback.play_id,
          channelLogin: vodPlayback.channel_login ?? currentStream?.user_login,
          channelName: currentStream?.user_name,
          title: vodPlayback.title ?? currentStream?.title,
          thumbnailUrl: vodPlayback.thumbnail_url ?? currentStream?.thumbnail_url,
        }
      : null,
  );
  useEffect(() => {
    if (!vodPlayback || vodPlayback.rewound_from_live) return;
    const at = vodPlayback.start_position_secs;
    if (!at || at < 1) return;
    if (resumeToastedRef.current === vodPlayback.video_id) return;
    resumeToastedRef.current = vodPlayback.video_id;
    useAppStore.getState().addToast(translate('video-player-resumed', { time: formatVodTime(at) }), 'info', undefined, { notice: 'vod_resumed' });
  }, [vodPlayback]);
  const rewindLive = useAppStore((s) => s.rewindLive);
  const returnToLive = useAppStore((s) => s.returnToLive);
  const [timelineHost, setTimelineHost] = useState<HTMLElement | null>(null);
  // One "Resumed from" toast per VOD: StrictMode runs mount effects twice.
  const resumeToastedRef = useRef<string | null>(null);
  const timelineAnchor = liveRewindAnchor ?? currentStream?.started_at ?? null;

  useEffect(() => {
    const video = videoRef.current;
    if (!timelineHost || !isVodTimeline || !video) return;
    return attachFineScrub(timelineHost, video);
  }, [timelineHost, isVodTimeline]);

  // Never seek to an unbuffered position: a live hls.js stream parked beyond its
  // buffer freezes, and hls.liveSyncPosition can sit AHEAD of anything
  // downloadable when the relay promotes prefetch hints (the declared edge
  // includes still-encoding segments). So the jump is clamped inside the
  // buffered range with ~2s of forward buffer left to play on. If even the
  // buffered frontier is far behind the sync position the DOWNLOAD itself fell
  // behind (e.g. after system sleep); no seek can fix that, so restart the
  // stream, which cold-starts at the edge. The threshold is 5 because a healthy
  // promotion playlist legitimately declares ~2-4s the player cannot fetch yet.
  const goLive = useCallback(() => {
    const hls = hlsRef.current;
    const video = videoRef.current;
    if (!hls || !video) return;
    deliberateBehindRef.current = false;
    const b = video.buffered;
    const bufferedEnd = b.length > 0 ? b.end(b.length - 1) : 0;
    const pos = hls.liveSyncPosition;
    const syncPos = pos != null && Number.isFinite(pos) ? pos : null;
    if (bufferedEnd === 0 || (syncPos != null && syncPos - bufferedEnd > 5)) {
      restartStream();
      return;
    }
    const target = Math.min(syncPos ?? Infinity, bufferedEnd - 2);
    if (Number.isFinite(target) && target > video.currentTime + 0.25) {
      video.currentTime = target;
    }
    if (video.paused) video.play().catch(() => { /* autoplay policy / teardown */ });
  }, [restartStream]);

  // What the LIVE button (and the go-live hotkey) does: back to the edge,
  // or back out of the recording. Held in a ref so the DOM listener the
  // injection bound once never goes stale.
  useEffect(() => {
    liveActionRef.current = () => {
      const rewound = !!useAppStore.getState().liveRewind;
      if (!rewound && liveStateRef.current === 'live') {
        goLive();
        return;
      }
      catchingUpUntilRef.current = performance.now() + 6000;
      liveStateRef.current = 'catching-up';
      const btn = liveBtnNodeRef.current;
      if (btn && btn.isConnected) paintLiveButton(btn, 'catching-up', t);
      if (rewound) void returnToLive();
      else goLive();
    };
  }, [returnToLive, goLive, t]);

  // Mirror the overlay state to the store only while fullscreen, so the
  // fullscreen chat column can fade with the controls. Windowed hover never
  // writes the store.
  useEffect(() => {
    if (!useAppStore.getState().isPlayerFullscreen) return;
    useAppStore.setState({ playerOverlayVisible: overlayVisible });
  }, [overlayVisible]);

  useEffect(() => {
    if (!alwaysShowStreamInfo) {
      startOverlayHideTimer();
    }
  }, [alwaysShowStreamInfo, startOverlayHideTimer]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = () => {
      setShowOverlay(true);
      startOverlayHideTimer();
    };

    const handleMouseEnter = () => {
      setShowOverlay(true);
      startOverlayHideTimer();
    };

    const handleMouseLeave = () => {
      // An open Plyr menu can extend past the player's bounds, and moving the
      // pointer onto that overflowing part makes WebKit fire `mouseleave` on
      // the container. Hiding here would tear the menu out from under the
      // cursor — which is exactly why the quality menu could not be used on
      // macOS: the menu opened, and reaching for an option dismissed it.
      //
      // Guarded rather than made macOS-only on purpose: nothing about the
      // reasoning is platform-specific, Windows just happens not to trigger it.
      if (isPlayerMenuOpen()) return;

      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }
      setShowOverlay(false);
    };

    // The gear opens on its main list on the glaze every time (SN-277). Capture
    // runs before Plyr's own click handler opens the menu.
    const handleSettingsOpen = (e: MouseEvent) => {
      const gear = (e.target as Element | null)?.closest?.('[data-plyr="settings"]');
      if (!gear || gear.getAttribute('aria-expanded') === 'true') return;
      const menu = gear.parentElement?.querySelector('.plyr__menu__container');
      if (menu) prepareSettingsMenu(menu);
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseenter', handleMouseEnter);
    container.addEventListener('mouseleave', handleMouseLeave);
    container.addEventListener('click', handleSettingsOpen, true);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseenter', handleMouseEnter);
      container.removeEventListener('mouseleave', handleMouseLeave);
      container.removeEventListener('click', handleSettingsOpen, true);
      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }
    };
  }, [startOverlayHideTimer, isPlayerMenuOpen]);

  // NOTE: PIP exit handling is done in App.tsx, not here
  // App.tsx correctly differentiates between "Back to tab" (returns to stream view)
  // and "X" button (stops stream) by checking if video is paused

  const handleAddToMultiNook = useCallback(async () => {
    const stream = currentStream;
    if (!stream?.user_login) return;

    const login = stream.user_login;
    const mn = usemultiNookStore.getState();
    const provider = streamProvider(stream);
    const addKey = makeKey(provider, login);
    const alreadyPresent = mn.slots.some(
      (s) => makeKey(s.provider ?? 'twitch', s.channelLogin) === addKey
    );

    // MultiNook holds at most 25 tiles. addSlot enforces this too (with its own
    // toast), but checking first avoids closing the current stream when there's
    // no room left to add it.
    if (!alreadyPresent && mn.slots.length >= 25) {
      useAppStore.getState().addToast(translate('video-player-max-streams', { max: 25 }), 'warning');
      return;
    }

    // Await the add so slots is non-empty before we toggle. Otherwise
    // toggleMultiNook treats this as an empty entry and reloads the stored
    // lineup, dropping the channel we just added.
    await mn.addSlot(login, provider);

    // Focus MultiNook chat on the channel we came from, keyed the way every
    // consumer compares it (provider:login). Keeping the selection on this same
    // channel means the chat connection carries straight over instead of
    // churning to another tile.
    usemultiNookStore.getState().setActiveChatChannelId(addKey);

    // Enter the grid BEFORE tearing down the solo stream so the chat hook never
    // sees the channel disappear (MultiNook's active slot is this same channel).
    if (!usemultiNookStore.getState().isMultiNookActive) {
      await usemultiNookStore.getState().toggleMultiNook();
    }

    // Stop only the solo video proxy and clear its state. preserveBackend keeps
    // the chat bridge, EventSub and drops alive for MultiNook to inherit, and
    // leaves the grid on screen instead of raising Home.
    await exitStream({ preserveBackend: true });
  }, [currentStream, exitStream]);

  // Letterbox fill behind the object-fit video. Cinema Mode keeps it solid black;
  // otherwise it mirrors the title bar exactly (its secondary tint composited over
  // the app base), so the bars and title bar read as one surface and track theme
  // changes automatically since both tokens are theme-driven.
  const letterboxStyle = playerSettings?.cinema_mode
    ? { backgroundColor: '#000', backgroundImage: 'none' }
    : {
        backgroundColor: 'var(--color-background)',
        backgroundImage: 'linear-gradient(var(--color-background-secondary), var(--color-background-secondary))',
      };

  const categoryLink = currentCategoryTarget(currentStream, currentMediaType);
  const paidLabel = isSubscribed
    ? (youtube ? t('video-player-gift-youtube') : t('video-player-gift'))
    : hasSubHistory
      ? (youtube ? t('video-player-resub-youtube') : t('video-player-resub'))
      : (youtube ? t('video-player-sub-youtube') : t('video-player-sub'));
  const fmtDate = (iso: string) => fmt.date(new Date(iso), { month: 'short', day: 'numeric', year: 'numeric' });
  // What follows the category: nothing live, the date for the offline room's
  // broadcast (it carries no view count), views and date for clips and VODs.
  const categorySuffix =
    !currentStream || currentMediaType === 'live' || streamUrl === 'offline'
      ? null
      : currentMediaType === 'offline_chat'
        ? currentStream.started_at ? `• ${fmtDate(currentStream.started_at)}` : null
        : t('video-player-views-suffix', {
            count: currentStream.viewer_count || 0,
            shown: fmt.number(currentStream.viewer_count || 0),
            date: fmtDate(currentStream.started_at),
          });

  // A narrow player (half a screen, a portrait monitor) fits its top row by
  // stages: labels, then icon-only buttons, then the title below the row
  // (SN-757). The title always keeps clear of the row instead of running
  // under it.
  const headerCompact = headerFit.density > 0;
  const headerInsets = headerTitleInsets(headerFit.density, headerFit.row);
  // When the title bar tucks and drops down over the video (Theater mode,
  // auto-hide, or player fullscreen), keep both top overlays clear of its 40px
  // strip so they stay aligned and never fight the bar for clicks (SN-768, GitHub #259).
  const titleBarAutoHides = useTitleBarAutoHide();
  const isPlayerFullscreen = useAppStore((s) => s.isPlayerFullscreen);
  const clearsFloatingBar = titleBarAutoHides || isPlayerFullscreen;
  const overlayTopPad = (clearsFloatingBar ? 40 : 12) + headerInsets.top;

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center video-player-container group"
      data-immersive={immersive ? 'true' : undefined}
      data-always-show-overlay={alwaysShowStreamInfo ? 'true' : undefined}
      style={{
        minHeight: 0,
        position: 'relative',
        ...letterboxStyle,
      }}
      onContextMenu={(e) => {
        if (currentStream) {
          useContextMenuStore.getState().openMenu(e, currentStream);
        } else {
          e.preventDefault();
        }
      }}
    >
      {/* The picture's own light, landing on the letterbox. Rendered before
          the video and left at z-index 0 so it paints over the container's
          background but under the picture. */}
      {immersive && (
        <div className="sn-immersive-clip" aria-hidden="true">
          <div className="sn-immersive-frame">
            <div className="sn-immersive sn-immersive--top" />
            <div className="sn-immersive sn-immersive--bottom" />
          </div>
        </div>
      )}

      {/* Static, unkeyed, stacking-context-free host for Plyr's imperative
          reparenting of <video> into .plyr > .plyr__video-wrapper. Isolating
          <video> here guarantees React never calls insertBefore(..., videoEl)
          on containerRef when conditional siblings like .sn-immersive-clip
          unmount and remount (Ticket #0009). */}
      <div data-plyr-host className="w-full h-full min-w-0 min-h-0 flex items-center justify-center">
        <video
          ref={videoRef}
          className="w-full h-full"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            transform: flipVideoHorizontal ? 'scaleX(-1)' : undefined,
            // Deliberately NOT letterboxStyle. `object-fit: contain` only leaves
            // the bars transparent if the element itself paints nothing there,
            // and the container already paints the identical background - so
            // this looks the same and lets the immersive layers show through.
          }}
          playsInline
          onLoadedMetadata={(e) => {
          const video = e.target as HTMLVideoElement;
          Logger.debug(`[Video] Metadata loaded: ${video.videoWidth}x${video.videoHeight}`);
          if (!Hls?.isSupported() && video.canPlayType('application/vnd.apple.mpegurl')) {
            if (!isSoloPoppedOut()) {
              video.play().catch(err => Logger.debug('Initial play failed:', err));
            }
          }
        }}
        onPlaying={(e) => {
          const video = e.target as HTMLVideoElement;
          Logger.debug(`[Video] Playing: ${video.videoWidth}x${video.videoHeight}, paused: ${video.paused}, readyState: ${video.readyState}`);
          Logger.debug(`[Video] Audio state: muted=${video.muted}, volume=${video.volume}`);

          // Frames are on screen, so nothing is loading. The overlay is gated on
          // the store's `isLoading` alone, which stays up through the rest of the
          // session setup (stream info, EventSub, drops) after the video begins,
          // and which a start path can leave set. This is the one moment the
          // answer is certain.
          if (useAppStore.getState().isLoading) {
            useAppStore.setState({ isLoading: false });
          }

          if (lastSuccessfulPlayRef.current === 0) {
            lastSuccessfulPlayRef.current = Date.now();
            Logger.debug('[Video] First successful playback recorded');
          }

          fatalErrorCountRef.current = 0;
          manifestErrorCountRef.current = 0;
          nonFatalErrorCountRef.current = 0;

          // The earning gate (services/earning_gate.rs): playing counts at
          // once and cancels a pending pause, so an ad-pivot or quality reload
          // finishing keeps earning uninterrupted.
          invoke('report_player_state', { state: 'playing' }).catch(() => {});
        }}
        />
      </div>

      <AnimatePresence>
        {streamUrl === 'offline' && currentMediaType === 'offline_chat' && <OfflineRoomScreen />}
      </AnimatePresence>
      <OfflineRoomLivePill />
      <StreamReconnectingPill />
      <StreamStoppedCard
        stoppedUrl={stoppedUrl}
        onReload={(url) => {
          resetAutoReloadTrack();
          void useAppStore.getState().restartStream({ ifUrl: url });
        }}
      />

      <AnimatePresence>
        {showStreamNote && !overlayVisible && streamNote && currentMediaType === 'live' && (
          <motion.div
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="absolute top-4 left-4 z-50 max-w-xs pointer-events-none"
          >
            <div className="glass-panel p-3 rounded-lg border border-accent/30 bg-background/80 backdrop-blur-md">
              <div className="flex items-start gap-2">
                {streamNote.tone === 'good' ? (
                  <ShieldCheck size={16} weight="fill" className="text-success flex-shrink-0 mt-0.5" />
                ) : (
                  <ShieldWarning size={16} weight="fill" className="text-warning flex-shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="text-textPrimary text-xs font-medium">{streamNote.title}</p>
                  <p className="text-textSecondary text-xs leading-relaxed">{streamNote.body}</p>
                  {streamNote.extra && (
                    <p className="text-textMuted text-[10px] leading-relaxed">{streamNote.extra}</p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Not over the offline room's card, which already says who this is. */}
      <AnimatePresence>
        {currentStream && overlayVisible && !(currentMediaType === 'offline_chat' && streamUrl === 'offline') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="stream-title-overlay absolute top-0 left-0 right-0 z-40 pointer-events-none"
          >
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/20 to-transparent" />
          {/* Kept clear of the action row on the right: beside it while the
              title has room, below it when it does not (SN-757). */}
          <div
            className="relative px-4 pt-3 pb-6 flex items-start gap-2"
            style={
              headerInsets.right || overlayTopPad !== 12
                ? { paddingRight: 16 + headerInsets.right, paddingTop: overlayTopPad }
                : undefined
            }
          >
            {!isHomeActive && (
              currentMediaType === 'offline_chat' && streamUrl !== 'offline' ? (
                // The room's latest broadcast: back to the room, chat untouched.
                <Tooltip content={t('video-player-back-to-chat', { name: currentStream.user_name || currentStream.user_login })} side="bottom" delay={200}>
                  <button
                    onClick={() => void leaveOfflineRoomVod()}
                    className="shrink-0 mt-0.5 flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted pointer-events-auto"
                  >
                    <ArrowLeft size={16} weight="bold" className="text-white" />
                  </button>
                </Tooltip>
              ) : currentMediaType === 'clip' || currentMediaType === 'video' ? (
                <Tooltip content={streamOriginCategory ? (streamOriginCategory.name ? t('video-player-back-to-named', { name: streamOriginCategory.name }) : t('video-player-back-to-category')) : t('common-back')} side="bottom" delay={200}>
                  <button
                    onClick={async () => {
                      if (streamOriginCategory) {
                        setHomeActiveTab('category');
                        setHomeSelectedCategory(streamOriginCategory);
                      } else if (!isAuthenticated && useAppStore.getState().homeActiveTab === 'following') {
                        useAppStore.getState().autoSelectHomeTab('recommended');
                      }
                      await exitStream();
                    }}
                    className="shrink-0 mt-0.5 flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted pointer-events-auto"
                  >
                    <ArrowLeft size={16} weight="bold" className="text-white" />
                  </button>
                </Tooltip>
              ) : streamOriginCategory ? (
                <Tooltip content={t('video-player-back-to-category')} side="bottom" delay={200}>
                  <button
                    onClick={() => {
                      setHomeActiveTab('category');
                      setHomeSelectedCategory(streamOriginCategory);
                      toggleHome();
                    }}
                    className="shrink-0 mt-0.5 flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted pointer-events-auto"
                  >
                    <ArrowLeft size={16} weight="bold" className="text-white" />
                  </button>
                </Tooltip>
              ) : (
                null
              )
            )}
            <div className="min-w-0 flex-1">
              {/* Mirrors the mobile player's info block so both clients read the
                  same. The live ring is gated on media type: this overlay also
                  serves VODs, clips, and offline chat, where it would be a lie. */}
              <div className="player-name-row flex min-w-0 items-center gap-2">
              {isTwitchStream && (currentStream.user_id || currentStream.user_login) ? (
                <Tooltip content={t('video-player-open-profile', { name: currentStream.user_name || currentStream.user_login })} side="bottom" delay={300}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      openStreamerMedia(currentStream);
                    }}
                    className="group/chan pointer-events-auto cursor-pointer flex items-center gap-2 min-w-0 text-left rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                  >
                    {currentStream.profile_image_url ? (
                      <SevenTvAvatar
                        cosmeticsId={sevenTvIdForStream(currentStream)}
                        px={28}
                        motion="animate"
                        src={currentStream.profile_image_url}
                        alt=""
                        draggable={false}
                        className={`w-7 h-7 rounded-full object-cover shrink-0 ${
                          currentMediaType === 'live' ? 'ring-2 ring-live/80' : ''
                        }`}
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-white/15 shrink-0 flex items-center justify-center text-[12px] font-bold text-white">
                        {(currentStream.user_name || currentStream.user_login || '?')
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                    )}
                    {/* min-w-0: a flex item won't shrink below its content width by
                        default, which makes `truncate` a no-op and overflows instead. */}
                    <span className="text-white text-[13.5px] font-semibold truncate min-w-0 drop-shadow-lg group-hover/chan:underline">
                      {currentStream.user_name || currentStream.user_login}
                    </span>
                    {currentStream.broadcaster_type === 'partner' && (
                      <TwitchVerifiedMark size={13} className="text-[#9146FF] shrink-0" />
                    )}
                  </button>
                </Tooltip>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  {currentStream.profile_image_url ? (
                    <SevenTvAvatar
                      cosmeticsId={sevenTvIdForStream(currentStream)}
                      px={28}
                      motion="animate"
                      src={currentStream.profile_image_url}
                      alt=""
                      draggable={false}
                      className={`w-7 h-7 rounded-full object-cover shrink-0 ${
                        currentMediaType === 'live' ? 'ring-2 ring-live/80' : ''
                      }`}
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-white/15 shrink-0 flex items-center justify-center text-[12px] font-bold text-white">
                      {(currentStream.user_name || currentStream.user_login || '?')
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}
                  {/* min-w-0: a flex item won't shrink below its content width by
                      default, which makes `truncate` a no-op and overflows instead. */}
                  <span className="text-white text-[13.5px] font-semibold truncate min-w-0 drop-shadow-lg">
                    {currentStream.user_name || currentStream.user_login}
                  </span>
                  {currentStream.broadcaster_type === 'partner' && (
                    <TwitchVerifiedMark size={13} className="text-[#9146FF] shrink-0" />
                  )}
                </div>
              )}
              {isTwitchStream && currentMediaType === 'live' && currentStream.user_id && currentStream.user_login && (
                <PlayerTogether login={currentStream.user_login} userId={currentStream.user_id} />
              )}
              </div>
              {currentStream.title?.trim() && (
                <Tooltip content={currentStream.title} side="bottom" delay={300}>
                <h3
                  className="text-white text-sm font-medium line-clamp-1 drop-shadow-lg mt-1"
                >
                  <StreamTitleWithEmojis title={currentStream.title} />
                </h3>
                </Tooltip>
              )}
              {/* A clip or VOD keeps its views and date when it has no category. */}
              {(currentStream.game_name || currentMediaType === 'clip' || currentMediaType === 'video') && (
                // With the chip the line is a flex row, so the date beside it
                // centers on the chip instead of riding its text baseline.
                <p className={`text-white/70 text-xs drop-shadow-md ${categoryLink ? 'mt-1 flex items-center gap-1.5 min-w-0' : 'mt-0.5'}`}>
                  {categoryLink ? (
                    // A quiet chip, so it reads as something to press without a
                    // link's underline. The dark fill matches the back button's
                    // glass and holds on bright video. Padding is even at rest;
                    // the arrow's slot opens on hover rather than sitting empty.
                    // Named group: the player root is a `group` too, and would
                    // open the arrow from anywhere over the video.
                    <button
                      type="button"
                      aria-label={t('video-player-browse', { name: currentStream.game_name })}
                      onClick={(e) => {
                        // Focus left here would let Space reopen it after coming back.
                        e.currentTarget.blur();
                        openStreamCategory(categoryLink);
                      }}
                      className="group/cat pointer-events-auto cursor-pointer inline-flex shrink-0 items-center px-2 py-0.5 rounded-full bg-black/30 border border-white/15 text-white/85 transition-colors hover:bg-black/45 hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                    >
                      <span className="truncate max-w-[220px]">{currentStream.game_name}</span>
                      <span
                        aria-hidden="true"
                        className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-150 ease-out group-hover/cat:grid-cols-[1fr] group-focus-visible/cat:grid-cols-[1fr]"
                      >
                        <span className="flex min-w-0 items-center overflow-hidden">
                          <CaretRight
                            size={10}
                            weight="bold"
                            className="ml-1 shrink-0 opacity-0 transition-opacity duration-150 group-hover/cat:opacity-100 group-focus-visible/cat:opacity-100"
                          />
                        </span>
                      </span>
                    </button>
                  ) : (
                    currentStream.game_name || null
                  )}
                  {categorySuffix &&
                    (!currentStream.game_name
                      ? categorySuffix.replace(/^• /, '')
                      : categoryLink
                        ? <span className="truncate">{categorySuffix}</span>
                        : ` ${categorySuffix}`)}
                </p>
              )}
              {/* The live stream's tags, a line of their own (SN-298). The
                  overlay is absolutely placed, so the line pushes nothing. */}
              <PlayerTagLine />
            </div>
          </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Muted-audio bands over Plyr's own VOD progress bar. A VOD never
          mounts BroadcastTimeline (that one is live-anchored), so these
          decorate the native range instead. */}
      {isVodTimeline && mutedRanges.length > 0 && (
        <VodMutedMarks
          host={timelineHost}
          ranges={mutedRanges}
          videoRef={videoRef}
          fallbackLengthSecs={vodPlayback?.length_seconds ?? 0}
        />
      )}

      {hasChapters && (
        <VodChapterMarks
          host={timelineHost}
          chapters={chapters}
          videoRef={videoRef}
          fallbackLengthSecs={vodPlayback?.length_seconds ?? 0}
          hasPreview={hasPreview}
        />
      )}
      <AnimatePresence>
        {chaptersOpen && hasChapters && (
          <VodChaptersMenu
            ref={chaptersMenuRef}
            chapters={chapters}
            current={currentChapter}
            onSeek={(secs) => {
              const v = videoRef.current;
              if (v) v.currentTime = secs;
              setChaptersOpen(false);
            }}
          />
        )}
      </AnimatePresence>

      {/* Why the audio went silent, for as long as it is silent. Static text
          per range: a ticking countdown would re-render the player every
          second for three minutes. Skip jumps to where the sound comes back
          (SN-282). */}
      {activeMute && (
        <div className="glass-badge absolute left-3 top-3 z-20 flex items-center rounded text-[11px] font-medium text-white">
          <span role="status" className="pointer-events-none flex items-center gap-1.5 py-1 pl-2 pr-2">
            <VolumeX size={12} />
            {t('video-player-audio-muted', { time: formatVodTime(activeMute.end_secs - activeMute.start_secs) })}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const v = videoRef.current;
              if (v) v.currentTime = skipMutedTarget(activeMute, v.duration);
            }}
            className="flex items-center gap-1 self-stretch rounded-r border-l border-white/15 px-2 font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={t('video-player-skip-muted')}
          >
            {t('common-skip')}
            <SkipForward size={11} />
          </button>
        </div>
      )}

      {/* Only when the channel keeps a recording (or we are already in it); a
          VODs-off channel keeps Plyr's session bar. */}
      {isTwitchStream && currentMediaType === 'live' && streamUrl && streamUrl !== 'offline' && timelineAnchor && (liveRewindAvailable || !!liveRewind) && (
        <BroadcastTimeline
          host={timelineHost}
          videoRef={videoRef}
          anchorIso={timelineAnchor}
          rewound={!!liveRewind}
          liveSeekWindowSecs={LIVE_DVR_MAX_BEHIND_SECS}
          visible={overlayVisible}
          leftOffSecs={liveLeftOffSecs}
          onSeekLive={(t) => {
            const v = videoRef.current;
            if (v) v.currentTime = t;
          }}
          onGoLive={goLive}
          onRewindTo={(pos) => void rewindLive({ positionSecs: pos })}
          onReturnToLive={() => void returnToLive()}
        />
      )}

      {statsAvailable && (
        <PlayerStatsOverlay
          hlsRef={hlsRef}
          videoRef={videoRef}
          open={showStats}
          onToggle={toggleStats}
          onGoLive={goLive}
          adSource={adSource}
        />
      )}

      <AnimatePresence>
        {currentStream && overlayVisible && (currentMediaType === 'live' || currentMediaType === 'offline_chat' || currentMediaType === 'video') && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            // One line, never wrapped or squeezed: each button keeps its own
            // size and the row gives way by going icon-only instead (SN-757).
            // Clear the 40px strip whenever the floating title bar tucks over
            // the player (Theater mode, auto-hide, or player fullscreen; GitHub #259).
            ref={setHeaderRowEl}
            className={`subscribe-overlay absolute ${clearsFloatingBar ? 'top-10' : 'top-3'} right-3 z-50 flex items-center gap-2 [&>*]:shrink-0 ${
              headerFit.density === 2 ? 'flex-wrap justify-end max-w-[calc(100%-24px)]' : 'whitespace-nowrap'
            }`}
          >
          {/* Live alerts, left of Follow so its arrival never moves Follow.
              It rides the Follow overlay option. */}
          {overlayButtonOn('follow') && (
            <LiveAlertBell
              provider={streamProvider(currentStream)}
              userId={currentStream.user_id}
              userLogin={currentStream.user_login}
              userName={currentStream.user_name}
              isFollowing={isFollowing}
              buttonClassName="flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted"
              iconClassName="w-4 h-4"
            />
          )}
          {overlayButtonOn('follow') && (
          <Tooltip content={checkingFollowStatus
                ? t('video-player-follow-checking')
                : followLoading
                  ? t('video-player-follow-processing')
                  : unfollowArmed
                    ? t(youtube ? 'video-player-unfollow-armed-youtube' : 'video-player-unfollow-armed', { name: currentStream.user_name })
                    : isFollowing
                      ? t(youtube ? 'video-player-unfollow-youtube' : 'video-player-unfollow', { name: currentStream.user_name })
                      : t(youtube ? 'video-player-follow-youtube' : 'video-player-follow', { name: currentStream.user_name })} side="bottom">
          <button
            onClick={handleFollowClick}
            onMouseLeave={disarmUnfollow}
            disabled={followLoading || checkingFollowStatus}
            aria-pressed={unfollowArmed || undefined}
            className={`flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted ${followLoading || checkingFollowStatus
              ? 'opacity-60 cursor-wait'
              : ''
              } ${unfollowArmed ? ARMED_DANGER_CLASS : ''}`}
          >
            {followLoading || checkingFollowStatus ? (
              <Loader2 className="w-4 h-4 animate-spin text-textSecondary" />
            ) : heartDropAnimation ? (
              <HeartBreak
                weight="fill"
                className="w-4 h-4 text-red-400 animate-heart-drop"
              />
            ) : isFollowing ? (
              <HeartBreak
                weight="fill"
                className="w-4 h-4 text-red-400 drop-shadow-[0_0_5px_color-mix(in_srgb,var(--color-error)_70%,transparent)]"
              />
            ) : (
              <Heart
                weight="fill"
                className="w-4 h-4 text-emerald-400 drop-shadow-[0_0_5px_color-mix(in_srgb,var(--color-success)_70%,transparent)]"
              />
            )}
          </button>
          </Tooltip>
          )}

          {/* Hidden when the channel sells no paid tier: most YouTube channels have
              no memberships, and a Join button that leads nowhere is worse than no
              button. Twitch and Kick always report true. */}
          {overlayButtonOn('subscribe') && offersMembership && (
          <Tooltip content={isSubscribed
                ? (membershipTier || membershipDuration
                    ? [membershipTier, membershipDuration].filter(Boolean).join(' · ')
                    : (youtube ? t('video-player-gift-tip-youtube', { name: currentStream.user_name }) : t('video-player-gift-tip', { name: currentStream.user_name })))
                : hasSubHistory
                  ? (youtube
                      ? t('video-player-resub-tip-youtube', { name: currentStream.user_name, months: cumulativeMonths + 1 })
                      : t('video-player-resub-tip', { name: currentStream.user_name, months: cumulativeMonths + 1 }))
                  : (youtube ? t('video-player-sub-tip-youtube', { name: currentStream.user_name }) : t('video-player-sub-tip', { name: currentStream.user_name }))} side="bottom">
          <button
            onClick={handleSubscribeClick}
            aria-label={paidLabel}
            // Icon-only it is the badge in a square, the size of the icon
            // buttons beside it (6 + 20 + 6 = 32 px); the tooltip names it.
            className={`flex items-center justify-center chrome-glaze chrome-glaze--control chrome-glaze--frosted text-white text-sm font-semibold ${
              headerCompact ? 'p-1.5 aspect-square' : 'gap-2 px-4 py-2'
            }`}
          >
            {!headerCompact && (
              <span>
                {paidLabel}
              </span>
            )}
            {subscriberBadgeUrl ? (
              <img 
                src={subscriberBadgeUrl} 
                alt={t('video-player-sub-badge')}
                className="w-5 h-5 object-contain"
                referrerPolicy="no-referrer"
              />
            ) : subscriberBadgePending ? (
              <span aria-hidden className="w-5 h-5" />
            ) : (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            )}
          </button>
          </Tooltip>
          )}

          {/* Donate: only while the channel runs a Twitch Charity fundraiser
              (Together for Good). It rides the Subscribe overlay option. */}
          {overlayButtonOn('subscribe') && charity && (
            <DonateButton
              campaign={charity}
              onClick={() => void handleDonateClick()}
              className={`flex items-center justify-center chrome-glaze chrome-glaze--control chrome-glaze--frosted text-white text-sm font-semibold ${
                headerCompact ? 'p-1.5 aspect-square' : 'gap-2 px-4 py-2'
              }`}
              iconOnly={headerCompact}
            />
          )}

          {overlayButtonOn('clip') && canClip && (
            <Tooltip content={t('video-player-create-clip')} side="bottom">
            <button
              onClick={() => createClip()}
              className="flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted"
            >
              <Clapperboard className="w-4 h-4 text-white hover:text-accent transition-colors duration-200" />
            </button>
            </Tooltip>
          )}

          {overlayButtonOn('song') && AUDIO_GRAPH_SUPPORTED && (
            <SongsSplitButton
              onIdentify={() => void handleIdentifySong()}
              supported={AUDIO_GRAPH_SUPPORTED}
              refusal={t(AUDIO_GRAPH_REFUSAL_KEY)}
            />
          )}

          {overlayButtonOn('share') && currentStream && (
            <Tooltip content={shareCopied ? t('video-player-link-copied') : t('video-player-share', { name: currentStream.user_name })} side="bottom">
            <button
              onClick={handleSharePlayer}
              className="flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted"
            >
              <span key={shareCopied ? 'copied' : 'share'} className="inline-flex animate-in zoom-in-50 duration-200">
                {shareCopied ? (
                  <Check className="w-4 h-4 text-green-400" />
                ) : (
                  <Share2 className="w-4 h-4 text-white hover:text-accent transition-colors duration-200" />
                )}
              </span>
            </button>
            </Tooltip>
          )}

          {/* Twitch-only: the library is Helix clips + videos, so a provider
              channel id would query an unrelated Twitch broadcaster. The text
              label needs no tooltip until a narrow player makes it an icon. */}
          {overlayButtonOn('clipsvods') && isTwitchStream && currentStream && currentStream.user_id && (
            headerCompact ? (
              <Tooltip content={t('video-player-clips-vods')} side="bottom">
              <button
                onClick={() => openStreamerMedia(currentStream)}
                aria-label={t('video-player-clips-vods')}
                className="flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted"
              >
                <ListVideo className="w-4 h-4 text-white hover:text-accent transition-colors duration-200" />
              </button>
              </Tooltip>
            ) : (
              <button
                onClick={() => openStreamerMedia(currentStream)}
                className="flex items-center justify-center px-3 py-2 chrome-glaze chrome-glaze--control chrome-glaze--frosted text-sm font-semibold text-white hover:text-accent"
              >
                {t('video-player-clips-vods')}
              </button>
            )
          )}

          {/* Shown for every platform, disabled with the reason on the ones the
              grid cannot run: hiding it reads as a missing feature. The handler
              also exits the current stream, so an ungated click on a platform the
              grid cannot run would tear down what you were watching. */}
          {overlayButtonOn('multinook') && currentMediaType === 'live' && (
            <Tooltip
              content={gridRefusal(streamProvider(currentStream), t) ?? t('video-player-add-multinook')}
              side="bottom"
            >
            <button
              onClick={handleAddToMultiNook}
              disabled={!canGridProvider(streamProvider(currentStream))}
              className="flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted disabled:opacity-40 disabled:cursor-default"
            >
              <LayoutGrid className="w-4 h-4 text-white hover:text-accent transition-colors duration-200" />
            </button>
            </Tooltip>
          )}

          {overlayButtonOn('refresh') && currentMediaType === 'live' && (
            <Tooltip content={t('video-player-reload')} side="bottom">
            <button
              onClick={async () => {
                resetAutoReloadTrack();
                setIsRestarting(true);
                try {
                  await reloadStreamAndChat();
                } finally {
                  setIsRestarting(false);
                }
              }}
              disabled={isRestarting}
              className={`flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted ${
                isRestarting ? 'cursor-wait opacity-70' : ''
              }`}
            >
              {isRestarting ? (
                <Loader2 className="w-4 h-4 text-accent animate-spin" />
              ) : (
                <RefreshCcw className="w-4 h-4 text-white hover:text-accent transition-colors duration-200" />
              )}
            </button>
            </Tooltip>
          )}

          {overlayButtonOn('close') && (
          <Tooltip content={t('video-player-close-stream')} side="bottom">
          <button
            onClick={() => exitStream()}
            className="flex items-center justify-center p-2 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted"
            style={{ backgroundImage: 'linear-gradient(rgb(239 68 68 / 0.25), rgb(239 68 68 / 0.25))' }}
          >
            <XIcon weight="bold" className="w-4 h-4 text-red-400" />
          </button>
          </Tooltip>
          )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stops pointer events so it never toggles play/pause underneath. */}
      <AnimatePresence>
        {audioPanelOpen && (
          <motion.div
            ref={audioPanelRef}
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            data-no-wheel-volume
            className="player-fs-popover glass-flyout absolute bottom-16 right-3 z-[60] rounded-xl !p-4"
            style={{ width: 'min(460px, calc(100% - 24px))' }}
          >
            <AudioBoostControls
              boost={resolvedBoost}
              onPatch={applyBoostPatch}
              footer={
                <button
                  onClick={() => {
                    setAudioPanelOpen(false);
                    useAppStore.getState().openSettings('Player', 'settings-section-audio-boost');
                  }}
                  className="text-xs text-textSecondary underline-offset-2 hover:text-textPrimary hover:underline"
                >
                  {t('video-player-open-settings')}
                </button>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Solo Picture-in-Picture placeholder while the stream/VOD plays in the
          titled always-on-top popout window (SN-933). */}
      <AnimatePresence>
        {soloPoppedOut && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/80 p-6 text-center backdrop-blur-md"
          >
            <p className="text-sm font-semibold text-white">{t('video-player-pip-playing')}</p>
            {currentStream && (
              <p className="max-w-md truncate text-xs text-white/70">
                {currentStream.user_name || currentStream.user_login}
                {currentStream.title ? `: ${currentStream.title}` : ''}
              </p>
            )}
            <button
              type="button"
              onClick={() => void toggleSoloPip()}
              className="glass-button flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-white hover:bg-white/15"
            >
              {t('video-player-pip-return')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Volume readout for wheel/middle-click changes. globals.css lifts it over
          Plyr's fullscreen element, which is fixed at z-index 10000000. */}
      <PlayerVolumeOsd osd={osd} boost={audioBoostEnabled && AUDIO_GRAPH_SUPPORTED ? resolvedBoost.gain : 1} />
    </div>
  );
};

/** Every automatic restart of `stoppedUrl` failed: said inside the player, on
 *  the layer its full-screen badges use, with a Reload for that stream. Shown
 *  only while that stream is still the one in the player. While a restart runs
 *  it says Reloading; a restart that leaves the same stream brings the stopped
 *  words back, and a new stream URL clears it. */
export function StreamStoppedCard({ stoppedUrl, onReload }: { stoppedUrl: string | null; onReload: (url: string) => void }) {
  const streamUrl = useAppStore((s) => s.streamUrl);
  const reloading = useAppStore((s) => s.isRestartingStream);
  const homeActive = useAppStore((s) => s.isHomeActive);
  const t = useT();
  return (
    <AnimatePresence>
      {stoppedUrl !== null && stoppedUrl === streamUrl && !homeActive && (
        <motion.div
          data-stream-stopped
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            role="alert"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className="glass-flyout pointer-events-auto flex max-w-xs flex-col items-center gap-3 text-center"
            style={{ borderRadius: 16, padding: 20 }}
          >
            <p className="text-sm font-medium text-textPrimary">
              {reloading ? t('video-player-stopped-reloading') : t('video-player-stopped')}
            </p>
            <button
              type="button"
              disabled={reloading}
              onClick={() => onReload(stoppedUrl)}
              className="glass-button flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-textPrimary disabled:cursor-default disabled:opacity-60"
            >
              <RefreshCcw className={`h-4 w-4 ${reloading ? 'animate-spin' : ''}`} />
              {reloading ? t('video-player-reloading') : t('video-player-reload-button')}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The streamer dropped and Rust is waiting it out on the same stream: say so
 *  over the last frame, the way the platform's own player keeps you there. */
function StreamReconnectingPill() {
  const t = useT();
  const titleBarAutoHides = useTitleBarAutoHide();
  const isPlayerFullscreen = useAppStore((s) => s.isPlayerFullscreen);
  const name = useAppStore((s) => {
    const watching = s.currentStream;
    if (!watching || !s.streamReconnecting || watching.user_login !== s.streamReconnecting) return null;
    return watching.user_name || watching.user_login;
  });
  return (
    <AnimatePresence>
      {name && (
        <motion.div
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className={`glass-flyout pointer-events-none absolute left-1/2 ${titleBarAutoHides || isPlayerFullscreen ? 'top-10' : 'top-3'} z-50 flex -translate-x-1/2 items-center gap-2 text-xs font-medium text-textPrimary`}
          style={{ borderRadius: 999, padding: '6px 12px' }}
        >
          <Loader2 aria-hidden className="h-3 w-3 shrink-0 animate-spin text-textSecondary" />
          {t('video-player-reconnecting', { name })}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default VideoPlayer;
