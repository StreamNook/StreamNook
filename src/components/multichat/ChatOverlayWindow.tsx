// Transparent, always-on-top chat overlay window (`#/chat-overlay`).
//
// A viewer, not a chat client: one channel's messages floating on a glass
// slab over a borderless game or any other app. No composer, no header
// chrome at rest. Hovering reveals a slim control strip (drag, opacity,
// click-through, close); leaving hides it again so only the messages float.
// "Click-through" hands mouse events to the window underneath. Rust owns it
// (set_chat_overlay_click_through): the control buttons stay clickable, so
// the button that turned it on turns it off, and it stays faintly on screen
// meanwhile. The tray item "Make chat overlays clickable" and Ctrl+Alt+N in
// the main window (`chat-overlay-toggle-interactive`) turn it off too.
//
// Same Rust core as every other surface: the channel is acquired on the
// shared IRC connection and rows carry the rule-engine stamps. Rust opens and
// places the window and remembers where each channel's overlay was
// (commands/popout_window.rs).
//
// Linux: the window is opaque (the runtime cannot paint a transparent one),
// so the slab fills it and the slider fades the whole window through the
// window manager (`set_window_opacity`) instead of the slab's alpha.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { MousePointer2, MousePointerBan, X } from 'lucide-react';
import BlendedChatPane from './BlendedChatPane';
import BadgeSpotlightHost from '../BadgeSpotlightHost';
import { Tooltip } from '../ui/Tooltip';
import { useAppStore } from '../../stores/AppStore';
import { acquireChannel, releaseChannel } from '../../stores/chatConnectionStore';
import { useT } from '../../i18n';
import {
  applyTheme,
  applyGlassBlur,
  applyGlassStrength,
  applyFont,
  getThemeById,
  getThemeByIdWithCustom,
  getOledTheme,
  DEFAULT_THEME_ID,
  DEFAULT_GLASS_BLUR,
  DEFAULT_GLASS_TRANSPARENCY,
  DEFAULT_FONT_ID,
  OLED_THEME_ID,
} from '../../themes';
import { listenForSettingsUpdates } from '../../utils/settingsBroadcast';
import { Logger } from '../../utils/logger';
import { IS_LINUX } from '../../utils/platform';
import { useMentionPing } from '../../hooks/useMentionPing';

function readParams() {
  const hash = window.location.hash;
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q >= 0 ? hash.slice(q + 1) : '');
  return {
    channel: (params.get('channel') ?? '').toLowerCase(),
    channelId: params.get('channelId') ?? '',
    channelName: params.get('channelName') ?? params.get('channel') ?? '',
  };
}

const CHROME_LINGER_MS = 1600;

export default function ChatOverlayWindow() {
  const t = useT();
  // Hears every mention ping and plays the ones this window claims first.
  useMentionPing();
  const { channel, channelId, channelName } = useMemo(() => readParams(), []);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [opacity, setOpacity] = useState<number>(() => settings.chat_overlay?.opacity ?? 70);
  const [clickThrough, setClickThrough] = useState(false);
  // While click-through is on, the page gets no pointer events away from the
  // controls, so Rust says when the cursor is over them.
  const [overControls, setOverControls] = useState(false);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  // Control strip visibility: shown while the pointer is over the window and
  // for a moment after it leaves, so the strip never pops in and out.
  const [chrome, setChrome] = useState(false);
  const chromeTimer = useRef<number | null>(null);
  const opacityTimer = useRef<number | null>(null);

  // Transparent ground: document and React root must not paint. Not on
  // Linux, where the window is opaque and the slab fills it.
  useEffect(() => {
    const html = document.documentElement;
    if (IS_LINUX) {
      html.classList.add('sn-chat-overlay');
      return () => html.classList.remove('sn-chat-overlay');
    }
    const body = document.body;
    const root = document.getElementById('root');
    const prev = [html.style.background, body.style.background, root?.style.background ?? ''];
    html.style.background = 'transparent';
    body.style.background = 'transparent';
    if (root) root.style.background = 'transparent';
    html.classList.add('sn-chat-overlay');
    return () => {
      html.style.background = prev[0];
      body.style.background = prev[1];
      if (root) root.style.background = prev[2];
      html.classList.remove('sn-chat-overlay');
    };
  }, []);

  // Boot like the MultiChat popout: settings, auth, cross-window sync.
  useEffect(() => {
    const store = useAppStore.getState();
    void store.loadSettings().catch((err) => Logger.warn('[ChatOverlay] loadSettings failed:', err));
    void store.checkAuthStatus().catch((err) => Logger.warn('[ChatOverlay] checkAuthStatus failed:', err));
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void listenForSettingsUpdates(() => {
      void useAppStore.getState().loadSettings();
    }).then((u) => {
      if (cancelled) u();
      else unlisten = u;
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
        : getThemeByIdWithCustom(themeId, settings.custom_themes || []) || getThemeById(DEFAULT_THEME_ID);
    // The one see-through window: its slab mixes the theme background at the
    // overlay's own slider, so the theme's alpha stays as the user set it.
    if (theme) applyTheme(theme, { floor: null });
    applyGlassBlur(settings.glass_blur ?? DEFAULT_GLASS_BLUR);
    applyGlassStrength(settings.glass_transparency ?? DEFAULT_GLASS_TRANSPARENCY);
    applyFont(settings.font ?? DEFAULT_FONT_ID, settings.font_custom);
  }, [settings.theme, settings.custom_themes, settings.glass_transparency, settings.glass_blur, settings.font, settings.font_custom, settings.oled_accent]);

  // Join through the shared Rust connection; release on close.
  useEffect(() => {
    if (!channel) return;
    void acquireChannel(channel, channelId || null, 'twitch').catch((err) =>
      Logger.warn('[ChatOverlay] acquireChannel failed:', err),
    );
    return () => {
      void releaseChannel(channel, 'twitch').catch(() => {});
    };
  }, [channel, channelId]);

  const applyClickThrough = useCallback(async (on: boolean) => {
    // The controls' place, from the window's top right corner.
    const r = controlsRef.current?.getBoundingClientRect();
    const controls = r
      ? { right: window.innerWidth - r.right, top: r.top, width: r.width, height: r.height }
      : null;
    try {
      await invoke('set_chat_overlay_click_through', { on, controls });
    } catch (err) {
      Logger.warn('[ChatOverlay] set_chat_overlay_click_through failed:', err);
    }
  }, []);

  // Rust's word on this window's click-through, whoever changed it.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void getCurrentWindow()
      .listen<{ on: boolean; overControls: boolean }>('chat-overlay-click-through', (e) => {
        setClickThrough(e.payload.on);
        setOverControls(e.payload.overControls);
      })
      .then((u) => {
        if (cancelled) u();
        else unlisten = u;
      });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    // A broadcast from main's shortcut to every overlay; each toggles its own.
    void getCurrentWindow()
      .listen('chat-overlay-toggle-interactive', () => {
        void applyClickThrough(!clickThrough);
      })
      .then((u) => {
        if (cancelled) u();
        else unlisten = u;
      });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [applyClickThrough, clickThrough]);

  const showChrome = () => {
    if (chromeTimer.current) window.clearTimeout(chromeTimer.current);
    setChrome(true);
  };
  const hideChromeSoon = () => {
    if (chromeTimer.current) window.clearTimeout(chromeTimer.current);
    chromeTimer.current = window.setTimeout(() => setChrome(false), CHROME_LINGER_MS);
  };
  useEffect(() => () => {
    if (chromeTimer.current) window.clearTimeout(chromeTimer.current);
  }, []);

  // Settings arrive after the first render (the store boots empty), and
  // reload whenever another window saves, so the slider adopts the stored
  // value whenever it changes, unless a drag here is still waiting to save.
  const savedOpacity = settings.chat_overlay?.opacity;
  useEffect(() => {
    if (savedOpacity == null || opacityTimer.current) return;
    setOpacity(savedOpacity);
  }, [savedOpacity]);

  const pendingOpacity = useRef<number | null>(null);
  const saveOpacity = useCallback(async () => {
    if (opacityTimer.current) window.clearTimeout(opacityTimer.current);
    opacityTimer.current = null;
    const v = pendingOpacity.current;
    pendingOpacity.current = null;
    if (v == null) return;
    const cur = useAppStore.getState().settings;
    await updateSettings({ ...cur, chat_overlay: { ...cur.chat_overlay, opacity: v } });
  }, [updateSettings]);

  const onOpacity = (v: number) => {
    setOpacity(v);
    pendingOpacity.current = v;
    if (opacityTimer.current) window.clearTimeout(opacityTimer.current);
    opacityTimer.current = window.setTimeout(() => void saveOpacity(), 300);
  };

  // A close inside the debounce window still saves the last value.
  useEffect(() => {
    const flush = () => void saveOpacity();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [saveOpacity]);

  const closeOverlay = async () => {
    await saveOpacity().catch((err) => Logger.warn('[ChatOverlay] saving opacity failed:', err));
    void getCurrentWindow().close();
  };

  // Linux: the slider is the whole window's opacity.
  useEffect(() => {
    if (!IS_LINUX) return;
    invoke('set_window_opacity', { opacity: Math.max(0, Math.min(100, opacity)) / 100 }).catch((err) =>
      Logger.warn('[ChatOverlay] set_window_opacity failed:', err),
    );
  }, [opacity]);

  const channels = useMemo(
    () => [{ channel, channelId: channelId || null, channelName: channelName || channel, provider: 'twitch' as const }],
    [channel, channelId, channelName],
  );

  if (!channel) {
    return <div className="p-3 text-xs text-textSecondary">{t('chat-overlay-window-no-channel')}</div>;
  }

  return (
    <div
      className="sn-chat-overlay-frame flex h-screen w-screen flex-col overflow-hidden"
      data-chrome={(clickThrough ? overControls : chrome) ? 'on' : 'off'}
      data-clickthrough={clickThrough ? 'on' : 'off'}
      onMouseEnter={showChrome}
      onMouseMove={showChrome}
      onMouseLeave={hideChromeSoon}
      style={{ ['--sn-overlay-alpha' as string]: IS_LINUX ? '1' : String(Math.max(0, Math.min(100, opacity)) / 100) }}
    >
      {/* Control strip: drag handle + opacity + click-through + close. Hidden
          at rest; the whole strip is the drag region except its controls. */}
      <div data-tauri-drag-region className="sn-chat-overlay-chrome flex h-[30px] flex-shrink-0 select-none items-center gap-2 px-2.5">
        <span data-tauri-drag-region className="sn-overlay-title pointer-events-none flex min-w-0 items-center gap-1.5">
          <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-error/90 shadow-[0_0_6px_var(--color-error)]" />
          <span className="truncate text-[11px] font-semibold tracking-wide text-textPrimary/85">{channelName}</span>
        </span>
        <span data-tauri-drag-region className="flex-1" />
        <div ref={controlsRef} className="flex items-center gap-1" data-tauri-drag-region="false">
          <Tooltip content={t('chat-overlay-window-glass', { percent: opacity })} side="bottom">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={opacity}
              onChange={(e) => onOpacity(Number(e.target.value))}
              className="sn-overlay-slider h-1 w-16"
              aria-label={t('chat-overlay-window-opacity')}
            />
          </Tooltip>
          <Tooltip
            content={clickThrough ? t('chat-overlay-window-click-through-on') : t('chat-overlay-window-click-through-off')}
            side="bottom"
          >
            <button
              type="button"
              onClick={() => void applyClickThrough(!clickThrough)}
              className={`sn-overlay-clickthrough glass-button grid h-[22px] w-[22px] place-items-center ${clickThrough ? 'text-accent' : 'text-textSecondary hover:text-textPrimary'}`}
              aria-label={t('chat-overlay-window-toggle-click-through')}
            >
              {clickThrough ? <MousePointerBan size={12} /> : <MousePointer2 size={12} />}
            </button>
          </Tooltip>
          <Tooltip content={t('chat-overlay-window-close')} side="bottom">
            <button
              type="button"
              onClick={() => void closeOverlay()}
              className="sn-overlay-close glass-button grid h-[22px] w-[22px] place-items-center text-textSecondary hover:text-error"
              aria-label={t('chat-overlay-window-close')}
            >
              <X size={12} />
            </button>
          </Tooltip>
        </div>
      </div>
      <div className="sn-overlay-feed flex min-h-0 flex-1 flex-col">
        <BlendedChatPane channels={channels} readOnly transparent hoverPauseOff={clickThrough} />
      </div>
      <BadgeSpotlightHost />
    </div>
  );
}
