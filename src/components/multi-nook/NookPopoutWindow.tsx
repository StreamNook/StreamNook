/**
 * Standalone desktop popout window for a single MultiNook stream. Reuses the
 * slot's existing local relay stream URL while syncing non-audio metadata from
 * the main window and persisting popout-owned volume/mute changes back to Rust.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { AnimatePresence } from 'framer-motion';
import {
  CircleAlert,
  Loader2,
  Plus,
  Radio,
} from 'lucide-react';
import {
  ArrowDownLeft,
  ChatText,
  CornersIn,
  CornersOut,
  Minus,
  PushPin,
  PushPinSlash,
  Trash,
  X,
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import {
  applyFont,
  applyGlassBlur,
  applyGlassStrength,
  applyTheme,
  DEFAULT_FONT_ID,
  DEFAULT_GLASS_BLUR,
  DEFAULT_GLASS_TRANSPARENCY,
  DEFAULT_THEME_ID,
  getOledTheme,
  getThemeById,
  getThemeByIdWithCustom,
  OLED_THEME_ID,
} from '../../themes';
import { listenForSettingsUpdates } from '../../utils/settingsBroadcast';
import { IS_MAC } from '../../utils/platform';
import { handleTitleBarMouseDown } from '../../utils/titleBarDrag';
import { buildProviderUrl } from '../../utils/streamProvider';
import {
  createWheelAccumulator,
  ignoresPlayerMouse,
  scrollVolumeOn,
  stepVolume,
  toggleVolumeMute,
  WHEEL_VOLUME_STEP,
} from '../../utils/playerMouseControls';
import { Logger } from '../../utils/logger';
import { canGridProvider, type ProviderId } from '../../types/providers';
import type { NookPopoutAction, NookPopoutSeed } from '../../types';
import { useOfflineRoom } from '../../hooks/useOfflineRoom';
import { useVolumeOsd } from '../../hooks/useVolumeOsd';
import { OfflineCard } from '../OfflineRoomScreen';
import { PlayerVolumeOsd } from '../PlayerVolumeOsd';
import { Tooltip } from '../ui/Tooltip';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { TwitchVerifiedMark } from '../ui/TwitchGlyph';
import { ProviderLogo } from '../ProviderLogo';
import StreamTitleWithEmojis from '../StreamTitleWithEmojis';
import { CODEC_UNPLAYABLE, useMultiNookPlayer } from './useMultiNookPlayer';
import { attachPlyrQualityMenu, updatePlyrQualityLabel } from './plyrQualityMenu';
import { prepareSettingsMenu } from '../../utils/plyrSettingsMenu';
import { useT } from '../../i18n';

function readSlotIdFromHash(): string {
  const hash = window.location.hash;
  const queryStart = hash.indexOf('?');
  if (queryStart < 0) return '';
  return new URLSearchParams(hash.slice(queryStart + 1)).get('slotId') ?? '';
}

const NookPopoutWindow: React.FC = () => {
  const t = useT();
  const [slotId] = useState(readSlotIdFromHash);
  const isSoloPip = slotId === 'solo-pip';
  const [seed, setSeed] = useState<NookPopoutSeed | null>(null);
  const [seedLoaded, setSeedLoaded] = useState(() => !readSlotIdFromHash());
  const [localVolume, setLocalVolume] = useState(1);
  const [localMuted, setLocalMuted] = useState(false);
  const [allMuted, setAllMuted] = useState(false);
  const [allMutedBreakout, setAllMutedBreakout] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [barHovered, setBarHovered] = useState(false);
  const [availableQualities, setAvailableQualities] = useState<string[]>([]);

  const rootRef = useRef<HTMLDivElement>(null);
  const localVolumeRef = useRef(localVolume);
  const localMutedRef = useRef(localMuted);
  const prevAllMutedRef = useRef(false);

  useEffect(() => {
    localVolumeRef.current = localVolume;
    localMutedRef.current = localMuted;
  }, [localVolume, localMuted]);

  const settings = useAppStore((s) => s.settings);
  const isPlayerFullscreen = useAppStore((s) => s.isPlayerFullscreen);
  const { osd, showOsd } = useVolumeOsd();

  useEffect(() => {
    void useAppStore
      .getState()
      .loadSettings()
      .catch((err) => Logger.warn('[NookPopout] loadSettings failed:', err));

    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void listenForSettingsUpdates(() => {
      void useAppStore.getState().loadSettings();
    }).then((u) => {
      if (cancelled) {
        u();
        return;
      }
      unlisten = u;
    });
    return () => {
      cancelled = true;
      void Promise.resolve(unlisten?.()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    const themeId = settings.theme || DEFAULT_THEME_ID;
    const theme =
      themeId === OLED_THEME_ID
        ? getOledTheme(settings.oled_accent)
        : getThemeByIdWithCustom(themeId, settings.custom_themes || []) ||
          getThemeById(DEFAULT_THEME_ID);
    if (theme) applyTheme(theme);
    applyGlassBlur(settings.glass_blur ?? DEFAULT_GLASS_BLUR);
    applyGlassStrength(settings.glass_transparency ?? DEFAULT_GLASS_TRANSPARENCY);
    applyFont(settings.font ?? DEFAULT_FONT_ID, settings.font_custom);
  }, [
    settings.theme,
    settings.custom_themes,
    settings.glass_transparency,
    settings.glass_blur,
    settings.font,
    settings.font_custom,
    settings.oled_accent,
  ]);

  useEffect(() => {
    let active = true;
    let unlistenResize: (() => void) | undefined;
    const win = getCurrentWindow();
    void win
      .isMaximized()
      .then((max) => {
        if (active) setIsMaximized(max);
      })
      .catch(() => {});
    void win
      .onResized(() => {
        void win
          .isMaximized()
          .then((max) => {
            if (active) setIsMaximized(max);
          })
          .catch(() => {});
      })
      .then((u) => {
        if (!active) {
          u();
          return;
        }
        unlistenResize = u;
      })
      .catch(() => {});
    return () => {
      active = false;
      unlistenResize?.();
    };
  }, []);

  useEffect(() => {
    if (!slotId) return;
    let cancelled = false;
    void invoke<NookPopoutSeed | null>('get_nook_popout_seed', { slotId })
      .then((initial) => {
        if (cancelled) return;
        if (initial) {
          setSeed(initial);
          localVolumeRef.current = initial.volume;
          localMutedRef.current = initial.muted;
          setLocalVolume(initial.volume);
          setLocalMuted(initial.muted);
          setAllMuted(Boolean(initial.allMuted));
          setAllMutedBreakout(false);
          prevAllMutedRef.current = Boolean(initial.allMuted);
          if (initial.alwaysOnTop) {
            setAlwaysOnTop(true);
          }
        }
        setSeedLoaded(true);
      })
      .catch((err) => {
        Logger.warn('[NookPopout] get_nook_popout_seed failed:', err);
        if (!cancelled) setSeedLoaded(true);
      });

    let unlisten: (() => void) | undefined;
    void listen<NookPopoutSeed>('nook-popout-sync', (event) => {
      const incoming = event.payload;
      if (!incoming || incoming.slotId !== slotId) return;
      const nextAllMuted = Boolean(incoming.allMuted);
      if (!prevAllMutedRef.current && nextAllMuted) {
        setAllMutedBreakout(false);
      }
      prevAllMutedRef.current = nextAllMuted;
      setAllMuted(nextAllMuted);
      setSeed((prev) => {
        if (!prev) return incoming;
        return {
          ...prev,
          provider: incoming.provider,
          channelLogin: incoming.channelLogin,
          channelId: incoming.channelId,
          channelName: incoming.channelName,
          profileImageUrl: incoming.profileImageUrl,
          title: incoming.title,
          gameName: incoming.gameName,
          broadcasterType: incoming.broadcasterType,
          streamUrl: incoming.streamUrl,
          allMuted: nextAllMuted,
          quality: incoming.quality,
          startedAt: incoming.startedAt,
          offline: incoming.offline,
          loadError: incoming.loadError,
          raid: incoming.raid,
          mediaType: incoming.mediaType,
          startTimeSecs: incoming.startTimeSecs,
        };
      });
    }).then((u) => {
      if (cancelled) {
        u();
        return;
      }
      unlisten = u;
    });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [slotId]);

  useEffect(() => {
    if (!seed?.provider && !seed?.channelLogin) return;
    return () => {
      setAvailableQualities([]);
    };
  }, [seed?.provider, seed?.channelLogin]);

  const provider: ProviderId = seed?.provider ?? 'twitch';
  const displayName = seed?.channelName || seed?.channelLogin || 'Stream';

  useEffect(() => {
    if (!seed) return;
    const title = seed.title?.trim();
    document.title = title ? `${displayName}: ${title} - StreamNook` : `${displayName} - StreamNook`;
  }, [seed, displayName]);

  const sendAction = useCallback(
    (action: NookPopoutAction) => {
      if (!slotId) return;
      void invoke('nook_popout_action', { slotId, action }).catch((err) =>
        Logger.warn('[NookPopout] nook_popout_action failed:', err),
      );
    },
    [slotId],
  );

  const handleRetry = useCallback(() => {
    sendAction({ kind: 'retry' });
  }, [sendAction]);

  const effectiveAllMuted = allMuted && !allMutedBreakout;
  const effectiveMuted = localMuted || effectiveAllMuted;

  const handleAudioChange = useCallback(
    (patch: { volume: number; muted?: boolean; liftAllMuted?: boolean }) => {
      const nextVol = Number.isFinite(patch.volume)
        ? Math.min(1, Math.max(0, patch.volume))
        : localVolumeRef.current;
      if (patch.liftAllMuted && patch.muted === false) {
        setAllMutedBreakout(true);
      }
      const nextMuted = patch.muted !== undefined ? patch.muted : localMutedRef.current;
      localVolumeRef.current = nextVol;
      localMutedRef.current = nextMuted;
      setLocalVolume(nextVol);
      setLocalMuted(nextMuted);
      if (slotId && !isSoloPip) {
        void invoke('set_multi_nook_slot_audio', {
          slotId,
          volume: nextVol,
          muted: nextMuted,
        }).catch((err) => Logger.warn('[NookPopout] Failed to persist audio:', err));
      }
    },
    [slotId, isSoloPip],
  );

  const { videoRef, playerRef, isPlaying, isBuffering, error, showControls } = useMultiNookPlayer({
    streamUrl: seed?.streamUrl,
    streamId: slotId,
    volume: localVolume,
    muted: effectiveMuted,
    isMinimized: false,
    startedAt: seed?.offline || seed?.loadError ? undefined : seed?.startedAt,
    hideUptime: seed?.mediaType === 'video' || seed?.mediaType === 'clip',
    isAllMuted: effectiveAllMuted,
    onAudioChange: handleAudioChange,
    onRetry: handleRetry,
    disableKeyboard: true,
    mediaType: seed?.mediaType,
    startTimeSecs: seed?.startTimeSecs,
    effectiveQuality: seed?.quality,
    onStepDownQuality: isSoloPip
      ? undefined
      : (quality) => sendAction({ kind: 'change_quality', quality }),
  });

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !seed?.streamUrl || !slotId) return;
    const report = (state: 'playing' | 'paused' | 'teardown') =>
      invoke('report_player_state', isSoloPip ? { state } : { state, slot: slotId }).catch(() => {});
    const onPlaying = () => report('playing');
    const onPause = () => report('paused');
    if (!el.paused && el.readyState > 2) onPlaying();
    el.addEventListener('playing', onPlaying);
    el.addEventListener('pause', onPause);
    return () => {
      report('teardown');
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('pause', onPause);
    };
  }, [videoRef, seed?.streamUrl, slotId, isSoloPip]);

  useEffect(() => {
    if (!seed?.streamUrl || !slotId || isSoloPip) return;
    if (!canGridProvider(provider)) return;
    let cancelled = false;
    void invoke<string[]>('get_multi_nook_tile_qualities', {
      streamId: slotId,
      url: buildProviderUrl(provider, seed.channelLogin),
      provider,
    })
      .then((qs) => {
        if (!cancelled && qs?.length) setAvailableQualities(qs);
      })
      .catch((err) => Logger.warn('[NookPopout] Failed to fetch qualities:', err));
    return () => {
      cancelled = true;
    };
  }, [seed?.streamUrl, seed?.channelLogin, slotId, provider, isSoloPip]);

  useEffect(() => {
    if (availableQualities.length === 0) return;
    const timer = window.setTimeout(() => {
      const container = (
        playerRef.current as unknown as { elements?: { container?: HTMLElement } } | null
      )?.elements?.container;
      if (!container) return;
      attachPlyrQualityMenu({
        container,
        availableQualities,
        currentQuality: seed?.quality,
        t,
        onSelectQuality: (quality) => sendAction({ kind: 'change_quality', quality }),
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [availableQualities, seed?.quality, seed?.streamUrl, isPlaying, showControls, playerRef, sendAction, t]);

  useEffect(() => {
    const container = (
      playerRef.current as unknown as { elements?: { container?: HTMLElement } } | null
    )?.elements?.container;
    if (!container) return;
    const onClick = (e: MouseEvent) => {
      const gear = (e.target as Element | null)?.closest?.('[data-plyr="settings"]');
      if (!gear || gear.getAttribute('aria-expanded') === 'true') return;
      const menu = gear.parentElement?.querySelector('.plyr__menu__container');
      if (menu) prepareSettingsMenu(menu);
    };
    container.addEventListener('click', onClick, true);
    return () => container.removeEventListener('click', onClick, true);
  }, [isPlaying, showControls, seed?.streamUrl, playerRef]);

  useEffect(() => {
    const container = (
      playerRef.current as unknown as { elements?: { container?: HTMLElement } } | null
    )?.elements?.container;
    updatePlyrQualityLabel(container, t, seed?.quality);
  }, [seed?.quality, playerRef, t]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const accumulate = createWheelAccumulator();
    const playerSettings = () => useAppStore.getState().settings.video_player;
    const volumeTarget = () => playerRef.current ?? videoRef.current;

    const onWheel = (e: WheelEvent) => {
      const s = playerSettings();
      if (!scrollVolumeOn(s)) return;
      if (e.deltaY === 0) return;
      if (ignoresPlayerMouse(e.target)) return;
      const target = volumeTarget();
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      const steps = accumulate(e, performance.now());
      if (steps === 0) return;
      const next = stepVolume(target, steps, s?.wheel_volume_step ?? WHEEL_VOLUME_STEP);
      showOsd(next.volume, next.muted);
    };

    const middleClickBlocked = (e: MouseEvent) => {
      if (e.button !== 1) return true;
      if (!(playerSettings()?.middle_click_mute ?? true)) return true;
      const target = e.target as HTMLElement;
      return ignoresPlayerMouse(target) || !!target.closest?.('button');
    };

    const onMouseDown = (e: MouseEvent) => {
      if (middleClickBlocked(e)) return;
      e.preventDefault();
    };

    const onAuxClick = (e: MouseEvent) => {
      if (middleClickBlocked(e)) return;
      const target = volumeTarget();
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      const next = toggleVolumeMute(target);
      showOsd(next.volume, next.muted);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('mousedown', onMouseDown, { capture: true });
    el.addEventListener('auxclick', onAuxClick);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('mousedown', onMouseDown, { capture: true });
      el.removeEventListener('auxclick', onAuxClick);
    };
  }, [playerRef, videoRef, showOsd]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      const key = e.key;
      if (key === ' ') {
        if (target?.closest?.('button, a, input, textarea, select, [role^="menuitem"]')) return;
        e.preventDefault();
        if (playerRef.current) {
          playerRef.current.togglePlay();
        } else if (videoRef.current) {
          if (videoRef.current.paused) void videoRef.current.play().catch(() => {});
          else videoRef.current.pause();
        }
        return;
      }
      if (seed?.mediaType === 'video' || seed?.mediaType === 'clip') {
        const seekDelta =
          key === 'ArrowLeft'
            ? -5
            : key === 'ArrowRight'
              ? 5
              : key === 'j' || key === 'J'
                ? -10
                : key === 'l' || key === 'L'
                  ? 10
                  : 0;
        if (seekDelta !== 0) {
          if (target?.closest?.('button, a, input, textarea, select, [role^="menuitem"]')) return;
          const el = videoRef.current;
          if (el && Number.isFinite(el.currentTime)) {
            e.preventDefault();
            const dur = Number.isFinite(el.duration) ? el.duration : Infinity;
            el.currentTime = Math.max(0, Math.min(dur, el.currentTime + seekDelta));
          }
          return;
        }
      }
      if (key === 'm' || key === 'M') {
        if (target?.closest?.('input, textarea, select')) return;
        const audioTarget = playerRef.current ?? videoRef.current;
        if (!audioTarget) return;
        e.preventDefault();
        const next = toggleVolumeMute(audioTarget);
        showOsd(next.volume, next.muted);
        return;
      }
      if (key === 'f' || key === 'F') {
        if (target?.closest?.('input, textarea, select')) return;
        e.preventDefault();
        playerRef.current?.fullscreen.toggle();
        return;
      }
      if (key === 'Escape' && playerRef.current?.fullscreen.active) {
        e.preventDefault();
        playerRef.current.fullscreen.exit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playerRef, videoRef, showOsd, seed?.mediaType]);

  const offlineRoom = useOfflineRoom(
    seed?.loadError && provider === 'twitch' ? seed.channelLogin : null,
  );

  const toggleAlwaysOnTop = useCallback(async () => {
    const next = !alwaysOnTop;
    try {
      await getCurrentWindow().setAlwaysOnTop(next);
      setAlwaysOnTop(next);
    } catch (err) {
      Logger.warn('[NookPopout] setAlwaysOnTop failed:', err);
    }
  }, [alwaysOnTop]);

  const handlePopOutChat = useCallback(async () => {
    if (!seed || provider !== 'twitch') return;
    try {
      const { openMultiChatWindow } = await import('../../utils/multichatWindow');
      await openMultiChatWindow({
        channel: seed.channelLogin,
        channelId: seed.channelId || undefined,
        channelName: seed.channelName || undefined,
      });
    } catch (err) {
      Logger.warn('[NookPopout] openMultiChatWindow failed:', err);
    }
  }, [seed, provider]);

  const reportSoloState = useCallback(async () => {
    if (!isSoloPip) return;
    const el = videoRef.current;
    const current_time_ms =
      el && Number.isFinite(el.currentTime) && el.currentTime >= 0
        ? Math.round(el.currentTime * 1000)
        : null;
    // Read volume/muted directly from the media element when available so a
    // volumechange listener firing before handleAudioChange still reports the
    // latest audio state cleanly.
    const rawVol = el && Number.isFinite(el.volume) ? el.volume : localVolumeRef.current;
    const volume_pct = Math.max(0, Math.min(100, Math.round(rawVol * 100)));
    const mutedNow = el ? el.muted : localMutedRef.current;
    try {
      await invoke('nook_popout_action', {
        slotId: 'solo-pip',
        action: {
          kind: 'report_state',
          current_time_ms,
          volume_pct,
          muted: mutedNow,
          paused: el ? el.paused : false,
        },
      });
    } catch {
      // ignore if window is tearing down
    }
  }, [isSoloPip, videoRef]);

  useEffect(() => {
    if (!isSoloPip) return;
    const el = videoRef.current;
    if (!el) return;
    let lastSent = 0;
    const onTimeUpdate = () => {
      const now = performance.now();
      if (now - lastSent < 1000) return;
      lastSent = now;
      void reportSoloState();
    };
    const onImmediate = () => {
      lastSent = performance.now();
      void reportSoloState();
    };
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('play', onImmediate);
    el.addEventListener('pause', onImmediate);
    el.addEventListener('volumechange', onImmediate);
    window.addEventListener('beforeunload', onImmediate);
    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('play', onImmediate);
      el.removeEventListener('pause', onImmediate);
      el.removeEventListener('volumechange', onImmediate);
      window.removeEventListener('beforeunload', onImmediate);
    };
  }, [isSoloPip, videoRef, seed?.streamUrl, reportSoloState]);

  const handleCloseWindow = useCallback(() => {
    void reportSoloState().finally(() => {
      void getCurrentWindow().close().catch(() => {});
    });
  }, [reportSoloState]);

  const handleMinimize = useCallback(() => {
    void getCurrentWindow().minimize().catch(() => {});
  }, []);

  const handleToggleMaximize = useCallback(() => {
    void getCurrentWindow().toggleMaximize().catch(() => {});
  }, []);

  const isLoading = !seedLoaded || (!!seed && !seed.streamUrl && !seed.loadError);
  const alwaysShowStreamInfo = settings.video_player?.always_show_stream_info === true;
  const titlebarVisible =
    alwaysShowStreamInfo ||
    showControls ||
    barHovered ||
    isBuffering ||
    !!error ||
    !seed?.streamUrl ||
    !!seed?.loadError ||
    !!seed?.offline ||
    !!seed?.raid;
  const glassButton =
    'flex items-center justify-center p-1.5 aspect-square chrome-glaze chrome-glaze--control chrome-glaze--frosted text-white/85 hover:text-white';

  return (
    <div
      ref={rootRef}
      style={
        {
          '--color-background-tertiary': '#141418',
          '--color-surface': '#1e1e24',
          '--color-text-primary': '#f4f4f5',
          '--color-text-secondary': '#a1a1aa',
          '--color-text-muted': '#71717a',
        } as React.CSSProperties
      }
      data-always-show-overlay={alwaysShowStreamInfo ? 'true' : undefined}
      className="video-player-container relative w-screen h-screen overflow-hidden bg-black flex items-center justify-center select-none [&_.plyr]:w-full [&_.plyr]:h-full [&_.plyr]:absolute [&_.plyr]:inset-0"
    >
      {/* Static, unkeyed, stacking-context-free host isolating Plyr's
          imperative reparenting of <video> from sibling reconciliation. */}
      <div data-plyr-host className="w-full h-full min-w-0 min-h-0 flex items-center justify-center">
        <video
          ref={videoRef}
          className="w-full h-full"
          style={{
            backgroundColor: '#000',
            objectFit: 'contain',
            transform: settings.video_player?.flip_video_horizontal ? 'scaleX(-1)' : undefined,
          }}
          playsInline
        />
      </div>

      {(isLoading || isBuffering) && !error && !seed?.loadError && !seed?.raid && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10 pointer-events-none">
          <Loader2 className="h-8 w-8 animate-spin text-white/80" strokeWidth={2.25} />
        </div>
      )}

      {seedLoaded && !seed && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center">
          <p className="text-sm font-semibold text-white/90">{t('nook-popout-window-inactive')}</p>
          <button
            type="button"
            onClick={handleCloseWindow}
            className="px-3.5 py-1.5 text-xs font-semibold chrome-glaze chrome-glaze--control chrome-glaze--frosted text-white"
          >
            {t('nook-popout-window-close-window')}
          </button>
        </div>
      )}

      <AnimatePresence>
        {seed?.loadError && !seed.raid && (
          <OfflineCard
            room={offlineRoom}
            fallbackName={displayName}
            fallbackAvatar={seed.profileImageUrl}
            live={offlineRoom?.live ?? null}
            joining={false}
            onWatchLive={handleRetry}
          />
        )}
      </AnimatePresence>

      {error && !seed?.raid && (
        <div className="absolute inset-0 z-10 flex items-center justify-center px-4 pointer-events-none [.video-player-container:has(.plyr)_&]:pb-[52px]">
          <div className="flex max-w-full flex-col items-center rounded-xl bg-glass-ink/85 px-4 py-2.5 text-center backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-sm font-medium text-rose-400">
              <CircleAlert className="h-4 w-4 shrink-0" strokeWidth={2.25} />
              <p>{error === CODEC_UNPLAYABLE ? t('nook-popout-window-cant-play-quality') : error}</p>
            </div>
            {error === CODEC_UNPLAYABLE && (
              <p className="mt-0.5 text-xs text-white/60">{t('nook-popout-window-pick-another')}</p>
            )}
          </div>
        </div>
      )}

      {seed?.raid && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 backdrop-blur-sm z-30 px-4 text-center">
          {seed.raid.target_image ? (
            <SevenTvAvatar
              cosmeticsId={seed.raid.target_id}
              px={56}
              motion="animate"
              src={seed.raid.target_image}
              alt=""
              className="w-14 h-14 rounded-full object-cover ring-2 ring-accent/60"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-white/[0.06] flex items-center justify-center">
              <Radio className="w-5 h-5 text-textMuted" />
            </div>
          )}
          <div className="min-w-0 max-w-[280px]">
            <p className="text-xs text-textMuted truncate">{t('nook-popout-window-raided', { name: displayName })}</p>
            <p className="text-sm font-semibold text-white/95 truncate">{seed.raid.target_name}</p>
            {seed.raid.target_title && (
              <p className="text-xs text-textSecondary truncate mt-0.5">{seed.raid.target_title}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => sendAction({ kind: 'add_raid_target' })}
              className="flex items-center gap-1.5 px-3 py-1.5 chrome-glaze chrome-glaze--control chrome-glaze--frosted text-accent hover:text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('nook-popout-window-add-to-nook')}
            </button>
            <Tooltip content={t('nook-popout-window-show-again')} delay={300} side="bottom">
              <button
                type="button"
                onClick={() => sendAction({ kind: 'dismiss_raid' })}
                className="flex items-center gap-1.5 px-3 py-1.5 chrome-glaze chrome-glaze--control chrome-glaze--frosted text-textSecondary hover:text-white text-xs font-semibold"
              >
                {t('common-dismiss')}
              </button>
            </Tooltip>
          </div>
        </div>
      )}

      <div
        className={`stream-title-overlay absolute top-0 left-0 right-0 z-40 transition-opacity duration-200 focus-within:opacity-100 focus-within:pointer-events-auto ${
          titlebarVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none" />
        <div
          onMouseEnter={() => setBarHovered(true)}
          onMouseLeave={() => setBarHovered(false)}
          onMouseDown={
            IS_MAC
              ? undefined
              : (e) => handleTitleBarMouseDown(e, isMaximized, { fullscreen: isPlayerFullscreen })
          }
          onDoubleClick={(e) => e.stopPropagation()}
          data-tauri-drag-region={IS_MAC && !isPlayerFullscreen ? true : undefined}
          className={`relative flex h-10 items-center justify-between px-3 ${IS_MAC ? 'pl-20' : ''}`}
        >
          <div className="pointer-events-none flex min-w-0 flex-1 items-center gap-2 pr-3">
            {seed?.profileImageUrl ? (
              <SevenTvAvatar
                cosmeticsId={provider === 'twitch' ? seed.channelId : undefined}
                px={24}
                motion="hover"
                src={seed.profileImageUrl}
                alt=""
                draggable={false}
                className="w-6 h-6 rounded-full object-cover shrink-0 bg-black/20"
              />
            ) : (
              <div className="w-6 h-6 text-[11px] rounded-full bg-white/15 shrink-0 flex items-center justify-center font-bold text-white">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[13.5px] font-semibold truncate text-white/95 drop-shadow">
                  {displayName}
                </span>
                {provider === 'twitch' && seed?.broadcasterType === 'partner' && (
                  <TwitchVerifiedMark size={13} className="text-[#9146FF] shrink-0" />
                )}
                {provider !== 'twitch' && (
                  <ProviderLogo provider={provider} size={13} className="shrink-0" />
                )}
              </div>
              {(seed?.title?.trim() || seed?.gameName?.trim()) && (
                <p className="text-[11px] text-white/70 truncate leading-tight drop-shadow">
                  {seed?.gameName?.trim() && (
                    <span className="text-white/85 font-medium">
                      {seed.gameName.trim()}
                      {seed?.title?.trim() ? ' · ' : ''}
                    </span>
                  )}
                  {seed?.title?.trim() && <StreamTitleWithEmojis title={seed.title} />}
                </p>
              )}
            </div>
          </div>

          <div
            data-tauri-drag-region="false"
            className="flex items-center gap-1.5 shrink-0"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <Tooltip content={alwaysOnTop ? t('nook-popout-window-unpin-top') : t('nook-popout-window-always-top')} delay={200} side="bottom">
              <button
                type="button"
                aria-label={alwaysOnTop ? t('nook-popout-window-unpin-top') : t('nook-popout-window-always-top')}
                aria-pressed={alwaysOnTop}
                onClick={() => void toggleAlwaysOnTop()}
                className={`${glassButton} ${alwaysOnTop ? '!text-accent ring-1 ring-accent/50' : ''}`}
              >
                {alwaysOnTop ? <PushPinSlash size={14} weight="bold" /> : <PushPin size={14} weight="bold" />}
              </button>
            </Tooltip>

            {provider === 'twitch' && (
              <Tooltip content={t('nook-popout-window-pop-out-chat')} delay={200} side="bottom">
                <button
                  type="button"
                  aria-label={t('nook-popout-window-pop-out-chat')}
                  onClick={() => void handlePopOutChat()}
                  className={glassButton}
                >
                  <ChatText size={14} weight="bold" />
                </button>
              </Tooltip>
            )}

            <Tooltip content={isSoloPip ? t('nook-popout-window-return-to-player') : t('nook-popout-window-pop-back-nook')} delay={200} side="bottom">
              <button
                type="button"
                aria-label={isSoloPip ? t('nook-popout-window-return-to-player') : t('nook-popout-window-pop-back-nook')}
                onClick={handleCloseWindow}
                className={glassButton}
              >
                <ArrowDownLeft size={14} weight="bold" />
              </button>
            </Tooltip>

            {!isSoloPip && (
              <>
                <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

                <Tooltip content={t('nook-popout-window-remove-stream')} delay={200} side="bottom">
                  <button
                    type="button"
                    aria-label={t('nook-popout-window-remove-stream')}
                    onClick={() => sendAction({ kind: 'remove' })}
                    className={glassButton}
                    style={{
                      backgroundImage:
                        'linear-gradient(rgb(239 68 68 / 0.22), rgb(239 68 68 / 0.22))',
                    }}
                  >
                    <Trash size={14} weight="bold" className="text-red-400" />
                  </button>
                </Tooltip>
              </>
            )}

            {!IS_MAC && (
              <div className="flex items-center titlebar-window-controls -mr-3 ml-1">
                <Tooltip content={t('nook-popout-window-minimize')} delay={200} side="bottom">
                  <button
                    type="button"
                    aria-label={t('nook-popout-window-minimize')}
                    onClick={handleMinimize}
                    data-tauri-drag-region="false"
                    className="titlebar-window-btn !text-white/80 hover:!text-white"
                  >
                    <Minus size={14} />
                  </button>
                </Tooltip>
                {!isPlayerFullscreen && (
                  <Tooltip content={isMaximized ? t('nook-popout-window-restore') : t('nook-popout-window-maximize')} delay={200} side="bottom">
                    <button
                      type="button"
                      aria-label={isMaximized ? t('nook-popout-window-restore') : t('nook-popout-window-maximize')}
                      onClick={handleToggleMaximize}
                      data-tauri-drag-region="false"
                      className="titlebar-window-btn !text-white/80 hover:!text-white"
                    >
                      {isMaximized ? <CornersIn size={14} /> : <CornersOut size={14} />}
                    </button>
                  </Tooltip>
                )}
                <Tooltip content={t('nook-popout-window-pop-back-in')} delay={200} side="bottom">
                  <button
                    type="button"
                    aria-label={t('nook-popout-window-pop-back-in')}
                    onClick={handleCloseWindow}
                    data-tauri-drag-region="false"
                    className="titlebar-window-btn titlebar-window-btn-close !text-white/80 hover:!text-white"
                  >
                    <X size={14} />
                  </button>
                </Tooltip>
              </div>
            )}
          </div>
        </div>
      </div>

      <PlayerVolumeOsd osd={osd} />
    </div>
  );
};

export default NookPopoutWindow;
