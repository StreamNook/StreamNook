// MultiNook on a dual-screen handheld. The grid, tiles, toolbar and menus are
// the desktop's own (components/multi-nook), on the desktop's own store; this
// only frames them for the phone shell: a full-screen layer, the chat beside
// the grid, and a mixer with every stream's volume in one place.
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Keyboard, MessageSquare, MonitorPlay, SlidersHorizontal, X } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { usemultiNookStore } from '../../stores/multiNookStore';
import ErrorBoundary from '../../components/ErrorBoundary';
import { usePhoneTiles } from '../tiles/phoneTilesStore';
import { useMobileNavStore } from '../navStore';
import { watchLayerUp } from '../ui/coveredSurface';
import { useWindowShape } from '../ui/useWindowShape';
import { setImmersive } from '../nativeBridge';
import { useContextMenuStore } from '../../stores/contextMenuStore';
import { setTvChat, useTvScreenState } from '../cast/tvScreenState';
import { Mixer } from '../dual/Mixer';
import { Logger } from '../../utils/logger';
import { useT } from '../../i18n';

const MultiNookView = lazy(() =>
  import('../../components/multi-nook/MultiNookView').then((m) => ({ default: m.MultiNookView })),
);
const NookChatTabs = lazy(() =>
  import('../../components/multi-nook/NookChatTabs').then((m) => ({ default: m.NookChatTabs })),
);
const ChatWidget = lazy(() => import('../../components/ChatWidget'));
const MultiNookLayoutPicker = lazy(() => import('../../components/multi-nook/MultiNookLayoutPicker'));

/** The grid closed because a stream was opened from Browse: the way back stays up. */
let leftGrid = false;

/** Enter the grid. The solo player and its tiles stop first: the grid owns playback. */
export async function openNook(): Promise<void> {
  leftGrid = false;
  // Already open behind Browse: bring it forward.
  if (usemultiNookStore.getState().isMultiNookActive) {
    useAppStore.setState({ isHomeActive: false });
    return;
  }
  await usePhoneTiles.getState().clear();
  if (useAppStore.getState().streamUrl) await useAppStore.getState().stopStream();
  await usemultiNookStore.getState().toggleMultiNook();
}

// Solid colours: the theme's background is translucent on Android, which let
// the screen underneath show through the grid.
const BACKDROP = '#000';
const PANEL = '#141418';

export const MobileNook: React.FC = () => {
  const active = usemultiNookStore((s) => s.isMultiNookActive);
  const chatHidden = usemultiNookStore((s) => s.isChatHidden);
  const hasSlots = usemultiNookStore((s) => s.slots.length > 0);
  const severalSlots = usemultiNookStore((s) => s.slots.length > 1);
  // Sliced puts each stream's chat under it, so the side panel would be a second
  // copy. It is back while one tile fills the space, which has no chat of its own.
  const slicedLayout = useAppStore((s) => s.settings.multi_nook_layout?.mode === 'sliced');
  const filled = usemultiNookStore((s) => s.slots.some((x) => x.id === s.maximizedSlotId && !x.isMinimized));
  const sliced = slicedLayout && !filled;
  // The toolbar's Browse button turns Home on: the grid keeps playing behind it.
  const browsing = useAppStore((s) => s.isHomeActive);
  const [mixer, setMixer] = useState(false);
  const [typing, setTyping] = useState(false);
  const t = useT();
  const tv = useTvScreenState();
  // The grid on its side is full screen, like the player. Browse keeps the bars.
  const { landscape } = useWindowShape();
  // One tile filling a screen held sideways is that stream's full screen: the
  // strip and the chat make way. Upright they stay, as under the player.
  const wholeScreen = filled && landscape;
  // With the chat on the bottom screen, this screen's panel is only for typing.
  // Asking to type opens it even where the viewer keeps the panel hidden.
  const showChat = hasSlots && !sliced && !wholeScreen && (tv.chat ? typing : !chatHidden);
  // A stream being watched covers the screen, and so would the way back.
  const playerMode = useMobileNavStore((s) => s.playerMode);
  const streamUrl = useAppStore((s) => s.streamUrl);
  const isLoading = useAppStore((s) => s.isLoading);
  const watching = watchLayerUp(playerMode, streamUrl, isLoading);
  const secondScreen = !!tv.display?.companion;
  const mixerOpen = useRef(mixer);
  useEffect(() => {
    mixerOpen.current = mixer;
  }, [mixer]);

  const fullScreen = active && !browsing && !watching && landscape;
  useEffect(() => {
    setImmersive(fullScreen, 'nook');
  }, [fullScreen]);
  useEffect(() => () => setImmersive(false, 'nook'), []);

  // Opening a stream from Browse leaves the grid for it; otherwise it plays
  // unseen underneath. The grid is saved, and MultiNook brings it back.
  useEffect(
    () =>
      useAppStore.subscribe((s, prev) => {
        const opened = (!!s.streamUrl && !prev.streamUrl) || (!!s.offlineRoom && !prev.offlineRoom);
        if (!opened) return;
        // "Watch only this one" starts its stream just before it closes the grid
        // itself, so look once it has had that turn.
        queueMicrotask(() => {
          const nook = usemultiNookStore.getState();
          if (nook.isMultiNookActive) {
            leftGrid = nook.slots.length > 0;
            void nook.toggleMultiNook();
          }
        });
      }),
    [],
  );

  // Closing the only stream on screen brings a docked one up in its place.
  useEffect(
    () =>
      usemultiNookStore.subscribe((s, prev) => {
        if (!s.isMultiNookActive || s.slots.length >= prev.slots.length) return;
        if (s.slots.length && s.slots.every((x) => x.isMinimized)) s.undockSlot(s.slots[0].id);
      }),
    [],
  );

  // Android Back stays inside the grid: it closes the mixer, then goes to
  // Browse with the streams still playing. It never drops out of the app.
  useEffect(() => {
    if (!active) return;
    const w = window as Window & { __SN_BACK__?: () => boolean };
    const shell = w.__SN_BACK__;
    w.__SN_BACK__ = () => {
      // Layout and preset pop-ups, and the tile menu, close first.
      const popup = document.querySelector<HTMLElement>('[data-nook-popup][aria-pressed="true"]');
      if (popup) {
        popup.click();
        return true;
      }
      if (useContextMenuStore.getState().isOpen) {
        useContextMenuStore.getState().closeMenu();
        return true;
      }
      if (mixerOpen.current) {
        setMixer(false);
        return true;
      }
      if (useMobileNavStore.getState().sheetStack.length > 0) return shell?.() ?? false;
      const nook = usemultiNookStore.getState();
      if (!useAppStore.getState().isHomeActive && nook.maximizedSlotId) {
        nook.setMaximizedSlot(null);
        return true;
      }
      if (useAppStore.getState().isHomeActive && shell?.()) return true;
      useAppStore.getState().toggleHome();
      return true;
    };
    return () => {
      w.__SN_BACK__ = shell;
    };
  }, [active]);

  // Browse is up over the grid, or a stream opened from there replaced it.
  const wayBack = active ? browsing && !watching : leftGrid && !watching;
  const pill = wayBack && (
    <button
      onClick={() => void openNook()}
      // The mini player sits bottom right.
      className={`fixed ${streamUrl ? 'left-4' : 'right-4'} z-[60] flex h-11 items-center gap-2 rounded-full border border-borderSubtle px-4 text-[13px] font-semibold shadow-lg`}
      style={{ backgroundColor: PANEL, bottom: 'calc(var(--sn-safe-b, 0px) + 80px)' }}
    >
      <MonitorPlay size={16} />
      {t('m-mobile-nook-back')}
    </button>
  );

  if (!active) return pill || null;

  return (
    <>
      <div
        // A phone held upright puts the chat under the grid, not beside it.
        className={`fixed inset-0 z-[60] flex text-textPrimary ${landscape ? '' : 'flex-col'} ${browsing || watching ? 'invisible' : ''} ${wholeScreen ? '[&_[data-nook-toolbar]]:hidden' : ''}`}
        style={{
          backgroundColor: BACKDROP,
          paddingTop: 'var(--sn-safe-t, 0px)',
          paddingLeft: 'var(--sn-safe-l, 0px)',
          paddingRight: 'var(--sn-safe-r, 0px)',
          // The keyboard's height too, so the message box stays above it.
          paddingBottom: 'calc(var(--sn-kb, 0px) + var(--sn-safe-b, 0px))',
        }}
      >
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <ErrorBoundary componentName="MultiNook" reportToLogService>
              <Suspense fallback={null}>
                <MultiNookView />
              </Suspense>
            </ErrorBoundary>
          </div>
          {/* Its own strip, so it never covers a tile's controls. */}
          <div className={`relative z-[70] flex shrink-0 items-center gap-2 px-3 py-1 ${wholeScreen ? 'hidden' : ''}`}>
            {mixer && (
              <div
                className="absolute bottom-full left-3 mb-1 w-[300px] max-h-[60vh] overflow-y-auto rounded-xl border border-borderSubtle p-3 shadow-2xl"
                style={{ backgroundColor: PANEL }}
              >
                <Mixer />
              </div>
            )}
            <button
              aria-label={mixer ? t('m-mobile-nook-mixer-close') : t('m-mobile-nook-mixer-open')}
              onClick={() => setMixer((v) => !v)}
              className="flex h-9 items-center gap-2 rounded-full border border-borderSubtle px-4 text-[13px] font-semibold"
              style={{ backgroundColor: PANEL }}
            >
              {mixer ? <X size={16} /> : <SlidersHorizontal size={16} />}
              {t('settings-row-volume')}
            </button>
            {hasSlots && (
              <Suspense fallback={null}>
                <MultiNookLayoutPicker labelled />
              </Suspense>
            )}
            {secondScreen && (
              <button
                onClick={() => {
                  setTyping(false);
                  void setTvChat(!tv.chat).catch((e) => Logger.warn('[TvScreen] chat:', e));
                }}
                aria-pressed={tv.chat}
                className={`flex h-9 items-center gap-2 rounded-full border border-borderSubtle px-4 text-[13px] font-semibold ${tv.chat ? 'text-accent' : ''}`}
                style={{ backgroundColor: PANEL }}
              >
                <MessageSquare size={16} />
                {tv.chat ? t('m-mobile-nook-chat-is-bottom') : t('m-mobile-nook-chat-bottom')}
              </button>
            )}
            {tv.chat && hasSlots && (
              <button
                onClick={() => setTyping((v) => !v)}
                aria-pressed={typing}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-full border border-borderSubtle px-4 text-[13px] font-semibold ${typing ? 'text-accent' : ''}`}
                style={{ backgroundColor: PANEL }}
              >
                <Keyboard size={16} />
                {t('m-mobile-nook-type')}
              </button>
            )}
            {/* Whose chat the bottom screen shows, while this panel is away. */}
            {tv.chat && !showChat && severalSlots && (
              <div className="chat-header-row flex min-w-0 flex-1 items-center">
                <Suspense fallback={null}>
                  <NookChatTabs />
                </Suspense>
              </div>
            )}
          </div>
        </div>
        {/* Chat on the bottom screen gives the grid this screen's whole width. */}
        {showChat && (
          <aside
            className={`flex shrink-0 flex-col border-borderSubtle ${landscape ? 'w-[280px] border-l' : 'h-1/2 w-full border-t'}`}
          >
            <Suspense fallback={null}>
              <div className="relative min-h-0 flex-1 overflow-hidden">
                <ErrorBoundary componentName="Chat" reportToLogService>
                  <ChatWidget nookTabs />
                </ErrorBoundary>
              </div>
            </Suspense>
          </aside>
        )}
      </div>
      {pill}
    </>
  );
};
