// FIRST import on purpose: turns off React 19's dev-only per-element
// instrumentation before react-dom evaluates (see the file for numbers).
import './devReactInstrumentation';
import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { MotionScope } from './components/MotionScope.tsx';
import { TooltipManager } from './components/ui/TooltipManager';
// Side-effect import: starts the settings IPC now, before the lazy route
// imports below, so it overlaps chunk loading.
import './bootPreload';
import { installI18n } from './i18n/tauriBridge';
import { useT } from './i18n';
import { awaitCacheFileServer, waitsForCacheFileServer } from './utils/cacheFileUrl';

const App = lazy(() => import('./App.tsx'));
const MobileApp = lazy(() => import('./mobile/MobileApp.tsx'));
const ProfileCardPage = lazy(() => import('./pages/ProfileCardPage.tsx'));
const MultiChatWindow = lazy(() => import('./components/multichat/MultiChatWindow.tsx'));
const ChatOverlayWindow = lazy(() => import('./components/multichat/ChatOverlayWindow'));
const PluginWindowHost = lazy(() => import('./plugins-ui/PluginWindowHost.tsx'));
const EmotePaletteWindow = lazy(() => import('./components/chat/EmotePaletteWindow.tsx'));
const NookPopoutWindow = lazy(() => import('./components/multi-nook/NookPopoutWindow.tsx'));
// Linux only (see the mount below); lazy so the other desktops never load it.
const LinuxResizeEdges = lazy(() => import('./components/LinuxResizeEdges.tsx'));
// Desktop only: Android has no tray and WebviewWindow.create() throws there.
if (!IS_MOBILE) {
  import('./utils/multichatWindow');
  import('./utils/multichatTrayBridge');
}
// Linux on a floating desktop: the page draws the window's rounded frame, which
// comes off when the window is maximized or full screen.
if (DRAWS_OWN_FRAME) {
  void import('./utils/windowFrameState').then((m) => m.trackWindowFrameState());
}
// Fraunces (variable serif). The upright axis backs the "Serif" choice in
// Theme > Font, so its @font-face must exist at boot for users who chose it
// (the woff2 itself only downloads when rendered). The italic axis is only
// used by the tier-badge rank number and rides StreamNookBadge.tsx instead.
import '@fontsource-variable/fraunces';
import './styles/globals.css';
import './styles/replyThread.css';
// Light treatment for the Prism theme. Separate from globals.css so the effect
// is one self-contained sheet, and loaded after it so its selectors win.
import './styles/theme-prism.css';
import './styles/theme-nookmas.css';
// Mobile layout layer. Every rule is scoped behind html[data-mobile="true"],
// which is set just below, so importing it on desktop is inert.
import './styles/mobile.css';
import { initLogCapture } from './services/logService';
import { DRAWS_OWN_FRAME, IS_LINUX, IS_MOBILE, isPortrait, onOrientationChange } from './utils/platform';
import { installPerformanceMode, paintAfter } from './utils/performanceMode';

// The dedicated mobile shell (src/mobile/: bottom tabs, sheets, touch player,
// drill-in settings) is the mobile DEFAULT. The in-place adapted App
// (data-mobile CSS + MobileNav) remains reachable as an escape hatch: set
// localStorage['sn-legacy-shell'] = '1' on a device build to fall back.
const useNextMobileShell = IS_MOBILE && localStorage.getItem('sn-legacy-shell') !== '1';

// Drive the mobile CSS off the document element. Orientation is tracked here
// rather than with a CSS media query because the layout branch also needs it in
// JS (the player switches between a fixed 16:9 band and full-bleed).
if (IS_MOBILE) {
  const root = document.documentElement;
  root.dataset.mobile = 'true';
  const applyOrientation = () => {
    root.dataset.orientation = isPortrait() ? 'portrait' : 'landscape';
  };
  applyOrientation();
  onOrientationChange(applyOrientation);
  // Android back-button chain for the legacy in-place shell ONLY. MobileApp
  // owns window.__SN_BACK__ via navStore; running this import unconditionally
  // raced MobileApp's lazy mount and clobbered settings Back handling (SN-595).
  if (!useNextMobileShell) {
    void import('./mobile/inPlaceBack').then((m) => m.installInPlaceBackHandler());
  }
  // Pull the native WindowInsets into --sn-inset-* CSS vars. The push from
  // MainActivity fires on inset CHANGES, which a fresh page load missed, and
  // env(safe-area-inset-*) reads 0 in this WebView, so without this pull the
  // UI draws under the status bar and camera cutout on every boot.
  void import('./mobile/nativeInsets').then((m) => m.applyNativeInsetsOnce());
  // Keep the status/navigation bar icon colour on the StreamNook theme rather
  // than on the phone's night-mode setting, which is what the platform would
  // otherwise guess from. Safe to land after the first theme apply: it reads the
  // live palette on install as well as listening for changes.
  void import('./mobile/systemBars').then((m) => m.installSystemBarAppearance());
}

import { Logger } from './utils/logger';
initLogCapture();
Logger.debug('[App] StreamNook starting...');

// Plyr's own localStorage persistence conflicts with the player settings the backend owns.
localStorage.removeItem('plyr');

localStorage.removeItem('streamnook_whatsnew_cache_v2');

// A page that just loaded shows no whisper conversation yet, whatever window
// it renders; a reloaded page must not keep the old page's claim.
void import('./utils/whisperClaim').then((m) => m.clearWhisperClaim());

const hash = window.location.hash;
const isProfileCard = hash.startsWith('#/profile');
const isMultiChat = hash.startsWith('#/multichat');
const isChatOverlay = hash.startsWith('#/chat-overlay');
const isPluginWindow = hash.startsWith('#/plugin/');
const isEmotePalette = hash.startsWith('#/emote-palette');
const isNookPopout = hash.startsWith('#/nook-popout');

void import('./utils/pinPresence').then((m) =>
  m.startPinPresence({ surfaces: !isEmotePalette && !isNookPopout }),
);

if (!isProfileCard && !isChatOverlay && !isPluginWindow && !isNookPopout) {
  void import('./stores/legendaryStore').then((m) => m.startLegendaryStatus());
}

void import('./utils/externalLinkNet').then((m) => m.installExternalLinkNet());

if (!IS_MOBILE && !isProfileCard && !isMultiChat && !isChatOverlay && !isPluginWindow && !isEmotePalette && !isNookPopout) {
  void import('./utils/pageHeartbeat').then((m) => m.startPageHeartbeat());
  void import('./utils/songListening').then((m) => m.installSongIdentifyHost());
}

// Create the React root ONCE per container. The lazy route imports above can make
// React Fast Refresh re-execute this module instead of full-reloading, and a second
// createRoot() on the same #root mounts a competing React tree — which manifests as
// the "createRoot() on a container that has already been passed" warning AND erratic
// freezes (two roots fighting over the same DOM, e.g. a clip modal locking up).
// Caching the root on the container makes re-execution a re-render, not a new root.
const container = document.getElementById('root') as HTMLElement & {
  __snRoot?: ReactDOM.Root;
};
// Dev-only console hooks. `withGlobalTauri` is deliberately off, so devtools has
// no way to reach a Tauri command; this exposes the handful worth poking at by
// hand rather than opening the whole API surface to any script in the window.
// Stripped from production builds by the DEV guard.
if (import.meta.env.DEV) {
  // React 19.2 development builds emit a performance.measure() entry for
  // every render, commit and effect (the DevTools performance tracks), and
  // the User Timing buffer keeps them for the page's lifetime: 12,500
  // entries after one minute of busy chat, about 570 MB of renderer memory
  // after ninety seconds, all released by clearMeasures() (measured
  // 2026-09-05). Production builds emit none. Drain the buffer so dev soak
  // numbers mean something; PerformanceObserver subscribers still receive
  // every entry, so profiling is unaffected. Set window.__snKeepMeasures =
  // true to inspect the buffer directly. Since devReactInstrumentation.ts the
  // tracks are off by default (localStorage 'sn-react-devtracks' = '1' turns
  // them back on), so this drain only has work when a profiling session
  // opted in.
  window.setInterval(() => {
    if ((window as unknown as { __snKeepMeasures?: boolean }).__snKeepMeasures) return;
    performance.clearMeasures();
    performance.clearMarks();
  }, 15_000);
  // React devtools bridge. This used to live in index.html gated on hostname,
  // but tauri.localhost is the PRODUCTION origin on Windows, so shipped builds
  // were loading a script from a local port any process could bind. The DEV
  // guard strips it from release bundles entirely.
  const devtools = document.createElement('script');
  devtools.src = 'http://localhost:8097';
  document.head.appendChild(devtools);
  void import('@tauri-apps/api/core').then(({ invoke }) => {
    (window as unknown as Record<string, unknown>).sn = {
      /** One SABR round trip for a YouTube video id: mints a PO token, asks for
       *  media, and reports what came back. Watch the Rust log for the detail. */
      sabrProbe: (videoId: string) => invoke('youtube_sabr_probe', { videoId }),
    };
    // eslint-disable-next-line no-console
    console.info('[dev] window.sn ready: sn.sabrProbe("<videoId>")');
  });
}

// React 19 no longer rethrows render errors. Caught ones are logged by React
// itself and uncaught ones go to window.reportError, which nothing in this
// app listens to, so without these handlers an uncaught render error would
// reach the Rust log only as a bare console line with no component stack.
// ErrorBoundary already writes the user-facing line for caught errors, so
// that path stays quiet here.
const rootOptions: ReactDOM.RootOptions = {
  onUncaughtError: (error, info) => {
    Logger.error('[React] Uncaught render error:', error);
    Logger.error('[React] Component stack:', info.componentStack);
  },
  onCaughtError: (error) => {
    Logger.debug('[React] Error caught by a boundary:', error);
  },
  onRecoverableError: (error, info) => {
    Logger.warn('[React] Recovered from render error:', error);
    Logger.warn('[React] Component stack:', info.componentStack);
  },
};
const root = container.__snRoot ?? (container.__snRoot = ReactDOM.createRoot(container, rootOptions));

// Dev-only: expose the app store for CDP-driven test recipes (scratchpad
// cdp.mjs). Dynamic import keeps AppStore out of the entry chunk and the
// DEV guard strips it from production.
if (import.meta.env.DEV) {
  void import('./stores/AppStore').then((m) => {
    (window as unknown as { __snStore?: unknown }).__snStore = m.useAppStore;
  });
}
const CHUNK_RELOAD_KEY = 'sn_chunk_reload_once';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('ChunkLoadError') ||
    msg.includes('Loading chunk')
  );
}

function RootChunkErrorFallback({ isChunk }: { isChunk: boolean }) {
  const t = useT();
  return (
    <div
      style={{
        background: 'var(--color-background, #0c0c0d)',
        color: 'var(--color-text-primary, #f2f2f5)',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        padding: '24px',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '15px', fontWeight: 600 }}>{t('main-load-failed-title')}</div>
      <div style={{ fontSize: '13px', color: '#a1a1aa' }}>
        {isChunk ? t('main-load-failed-chunk') : t('main-load-failed-generic')}
      </div>
      <button
        type="button"
        onClick={() => {
          try {
            sessionStorage.removeItem(CHUNK_RELOAD_KEY);
          } catch {
            // ignore
          }
          window.location.reload();
        }}
        style={{
          marginTop: '4px',
          padding: '8px 16px',
          borderRadius: '8px',
          border: '1px solid rgba(255,255,255,0.14)',
          background: '#1c1c1f',
          color: '#f2f2f5',
          fontSize: '13px',
          cursor: 'pointer',
        }}
      >
        {t('main-reload')}
      </button>
    </div>
  );
}

class RootChunkErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean; isChunk: boolean }
> {
  state = { failed: false, isChunk: false };

  static getDerivedStateFromError(error: unknown): { failed: boolean; isChunk: boolean } {
    return { failed: true, isChunk: isChunkLoadError(error) };
  }

  componentDidCatch(error: unknown): void {
    Logger.error('[Boot] Root render failed:', error);
    if (isChunkLoadError(error)) {
      try {
        if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
          window.location.reload();
        }
      } catch {
        // Storage unavailable; show the fallback reload surface below.
      }
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <RootChunkErrorFallback isChunk={this.state.isChunk} />;
  }
}

function ClearChunkReloadFlag() {
  React.useEffect(() => {
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      // ignore
    }
  }, []);
  return null;
}

const paint = () => root.render(
    <React.StrictMode>
      <MotionScope>
        <RootChunkErrorBoundary>
          <Suspense fallback={null}>
            {isEmotePalette ? <EmotePaletteWindow /> : isNookPopout ? <NookPopoutWindow /> : isChatOverlay ? <ChatOverlayWindow /> : isMultiChat ? <MultiChatWindow /> : isPluginWindow ? <PluginWindowHost /> : isProfileCard ? <ProfileCardPage /> : useNextMobileShell ? <MobileApp /> : <App />}
            <ClearChunkReloadFlag />
            {/* Linux: the borderless windows' resize border, which the X11
                window has none of (LinuxResizeEdges says why). Every window page
                gets it; a window that cannot be resized renders nothing. */}
            {IS_LINUX && <LinuxResizeEdges />}
          </Suspense>
        </RootChunkErrorBoundary>
        {/* The one tooltip layer for this window. Every window page is its own
            React tree with its own TooltipStore, and a <Tooltip> with no
            manager in its window draws nothing. Phones have no hover. */}
        {!IS_MOBILE && <TooltipManager />}
      </MotionScope>
    </React.StrictMode>,
  );
// Android learns the cached-art server first, so no row starts on the asset
// protocol and switches. Every window also hydrates active localization before
// first paint (at most 300 ms); desktop waits on Performance mode in parallel.
const i18nReady = paintAfter(installI18n(), 300);
if (waitsForCacheFileServer()) void Promise.all([awaitCacheFileServer(), i18nReady]).finally(paint);
else if (!IS_MOBILE) void Promise.all([paintAfter(installPerformanceMode(), 300), i18nReady]).then(paint);
else void i18nReady.then(paint);
