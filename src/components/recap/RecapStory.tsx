// The Recap story on desktop (D10): Twitch's year in review as a 9:16 column
// of cards over Home. Rust answers `recap_story` and words every card; this
// draws, pages and shares it. RecapStoryHost mounts it inside its open
// condition, under an ErrorBoundary that closes the story on a throw.
//
// Inside is a whitelist of window chrome (D21): the story, ClipModal, the bare
// title bar, the window buttons and the Linux resize edges. Any other press
// closes the story first and goes through. It also closes itself when a layer
// opens over Home, Home stops showing, the changelog or the sign-in code
// opens, Twitch's own overlay opens, or the Twitch account changes.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { useLayerOverHomeOpen } from '../../stores/layerOverHome';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { usePerformanceQuiet } from '../../utils/lowPower';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { GLAZE_BANNER } from '../ui/glazeButtons';
import type { RecapClip, RecapStoryAnswer, ShareAction } from '../../types/recap';
import { RecapCardView, RecapField, RecapProgress, RecapStateCard, RecapYearChips } from './RecapCards';
import { RecapShareCard } from './RecapShareCard';
import {
  RECAP_STAGE_TEXT,
  TWITCH_PURPLE,
  focusAfterClose,
  focusQuietly,
  insideRecapControl,
  recapKeyStep,
  recapStateCopy,
  recapSwipeStep,
  recapZoneStep,
  storyChromeInside,
  storyPages,
  type RecapStep,
} from './recapStoryLogic';

const EASE = [0.2, 0.8, 0.2, 1] as const;
/** Desktop shares by copying the image, saving it to Downloads, or copying the link. */
const DESKTOP_SHARE: readonly ShareAction[] = ['copy', 'save', 'link'];
const INTRO_HINT = 'Click or press → for the next card';
/** About 9:16, never wider than 480 px, and shorter windows shrink it (D18). */
const COLUMN_STYLE = {
  width: 'min(480px, calc(100vw - 32px), calc((100vh - 72px) * 9 / 16))',
  aspectRatio: '9 / 16',
  borderRadius: 24,
  '--glaze-frost': '24%',
  containerType: 'inline-size',
  ...RECAP_STAGE_TEXT,
} as CSSProperties;

type View = { year: number; answer: RecapStoryAnswer };
type Pos = { year: number; index: number; dir: 1 | -1 };
type Swipe = { id: number; x: number; y: number; fromControl: boolean };

export interface RecapStoryProps {
  year: number;
  /** App's own Home-visibility expression: false once a stream, MultiNook, a
   *  raid or a link took over (S2-M4). */
  homeVisible: boolean;
  /** App's `showChangelog` (S3-m3). */
  changelogOpen: boolean;
}

export default function RecapStory({ year, homeVisible, changelogOpen }: RecapStoryProps) {
  const closeRecapStory = useAppStore((s) => s.closeRecapStory);
  const setRecapAudioHeld = useAppStore((s) => s.setRecapAudioHeld);
  const openClipModal = useAppStore((s) => s.openClipModal);
  const loginToTwitch = useAppStore((s) => s.loginToTwitch);
  const clipOpen = useAppStore((s) => s.clipModal !== null);
  const paletteOpen = useAppStore((s) => s.isCommandPaletteOpen);
  const deviceLogin = useAppStore((s) => s.deviceCodeInfo !== null);
  const twitchUser = useAppStore((s) => (s.isAuthenticated ? (s.currentUser?.user_id ?? '') : null));
  const motionOff = useAppStore((s) => s.settings.motion_mode === 'off');
  const quiet = usePerformanceQuiet();
  const layerOpen = useLayerOverHomeOpen();
  const [openedFor] = useState(twitchUser);

  const [requested, setRequested] = useState(year);
  const [view, setView] = useState<View | null>(null);
  const [years, setYears] = useState<readonly number[]>([]);
  const [pos, setPos] = useState<Pos>({ year, index: 0, dir: 1 });
  const [grantedYears, setGrantedYears] = useState<ReadonlySet<number>>(() => new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const askSeq = useRef(0);
  const refreshed = useRef(new Set<number>());
  const swipe = useRef<Swipe | null>(null);
  const swiped = useRef(false);
  // A mouse press that starts on a control and is released on card space
  // fires its click on the common ancestor: that click is the control's, never
  // a page turn (S-M5).
  const pressFromControl = useRef(false);

  // ---- Closing (D21) ----
  const mustClose =
    layerOpen || !homeVisible || changelogOpen || deviceLogin || twitchUser !== openedFor;
  useEffect(() => {
    if (mustClose) closeRecapStory();
  }, [mustClose, closeRecapStory]);
  // The hook that sets the hold releases it (D22); closeRecapStory does too.
  useEffect(() => () => setRecapAudioHeld(false), [setRecapAudioHeld]);

  // ---- Asking Rust ----
  // Only the newest ask draws: a year chip pressed while another year loads
  // drops the older answer (S-M8).
  const ask = (y: number, refresh: boolean) => {
    const seq = ++askSeq.current;
    invoke<RecapStoryAnswer>('recap_story', { year: y, refresh })
      .catch((): RecapStoryAnswer => ({ state: 'failed' }))
      .then((answer) => {
        if (seq !== askSeq.current) return;
        setView({ year: y, answer });
        if (answer.state === 'ready') setYears(answer.story.years);
      });
  };
  const askFirst = useEffectEvent(() => ask(year, false));
  useEffect(() => {
    askFirst();
  }, []);

  // ---- What shows ----
  const shown = view !== null && view.year === requested ? view.answer : null;
  const story = shown?.state === 'ready' ? shown.story : null;
  const storyCards = story ? storyPages(story) : [];
  const pages = story ? storyCards.length + 1 : 1;
  const index = pos.year === requested ? Math.min(pos.index, pages - 1) : 0;
  const dir = pos.year === requested ? pos.dir : 1;
  const card = story !== null && index < storyCards.length ? storyCards[index] : null;
  const onShareCard = story !== null && index === storyCards.length;
  const emoteGranted = story !== null && (story.share.emote === 'granted' || grantedYears.has(story.year));
  const stateCopy = shown !== null && shown.state !== 'ready' ? recapStateCopy(shown.state, requested) : null;
  const instant = motionOff || quiet;
  const fade = { duration: instant ? 0 : 0.2, ease: EASE };
  const cardKey = `${requested}:${story ? index : (shown?.state ?? 'loading')}`;
  const kind = onShareCard ? 'share' : (card?.kind ?? shown?.state ?? 'loading');

  useLayoutEffect(() => {
    if (zoneRef.current) zoneRef.current.scrollTop = 0;
  }, [cardKey]);

  // ---- Actions ----
  const close = () => closeRecapStory();
  const go = (step: 'next' | 'back') => {
    if (story === null) return;
    const next = step === 'next' ? index + 1 : index - 1;
    if (next < 0 || next >= pages) return;
    setPos({ year: requested, index: next, dir: step === 'next' ? 1 : -1 });
  };
  const act = (step: RecapStep) => {
    if (step === 'close') close();
    else go(step);
  };
  const pickYear = (y: number) => {
    if (y === requested) return;
    setRequested(y);
    ask(y, false);
  };
  const retry = () => {
    setView(null);
    ask(requested, false);
  };
  // Closes first, then the app's normal sign-in route (S3-m2).
  const signInAgain = () => {
    close();
    void loginToTwitch();
  };
  // A clip thumbnail, the video or Twitch's share image failed: their links may
  // have expired, so the story asks Rust for fresh ones, once per year.
  const onMediaError = () => {
    if (refreshed.current.has(requested)) return;
    refreshed.current.add(requested);
    ask(requested, true);
  };
  const openClip = (clip: RecapClip) =>
    openClipModal(clip.url, { title: clip.title, thumbnail_url: clip.thumb_url ?? undefined });

  // ---- Keys: the key table on a window capture listener (S3-M4) ----
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // ClipModal and the palette own their keys (Esc closes only the clip).
    if (clipOpen || paletteOpen) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const step = recapKeyStep(e.key, e.target);
    if (step === null) return;
    e.preventDefault();
    e.stopPropagation();
    act(step);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);

  // ---- Window events ----
  const onGranted = useEffectEvent((y: unknown) => {
    if (typeof y !== 'number') return;
    setGrantedYears((prev) => (prev.has(y) ? prev : new Set(prev).add(y)));
  });
  const onTwitchOverlay = useEffectEvent(() => close());
  useEffect(() => {
    const win = getCurrentWebviewWindow();
    const offs = [
      win.listen<{ year: number }>('recap-emote-granted', (e) => onGranted(e.payload?.year)),
      // Donate, Subscribe or sign-in from another window opens Twitch's overlay here (X4-m6).
      win.listen('twitch-overlay-open', () => onTwitchOverlay()),
    ];
    return () => {
      for (const off of offs) void off.then((unlisten) => unlisten()).catch(() => {});
    };
  }, []);

  // ---- Presses outside (D21) ----
  const markInside = useOutsidePress(true, [rootRef, storyChromeInside], close);

  // ---- Focus in, and back on close (X4-m5, S2-m3) ----
  // A layout effect, so its cleanup runs while the story is still in the page.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body ? active : null;
    root?.focus({ preventScroll: true });
    return () => {
      const target = focusAfterClose(
        document.activeElement,
        root,
        document.body,
        opener,
        document.querySelector<HTMLElement>('[data-home-scroll]'),
      );
      if (target) focusQuietly(target);
    };
  }, []);

  // ---- Card space: click zones and swipe (D15) ----
  const onZoneDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    swiped.current = false;
    const fromControl = insideRecapControl(e.target);
    pressFromControl.current = fromControl;
    swipe.current = e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, fromControl } : null;
  };
  const onZoneUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const step = recapSwipeStep(e.clientX - s.x, e.clientY - s.y, s.fromControl);
    if (step === null) return;
    swiped.current = true;
    go(step);
  };
  const onZoneClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (pressFromControl.current) {
      pressFromControl.current = false;
      return;
    }
    if (insideRecapControl(e.target)) return;
    const box = e.currentTarget.getBoundingClientRect();
    go(recapZoneStep(e.clientX, box.left, box.width));
  };

  return (
    <div
      ref={rootRef}
      data-recap-story=""
      data-sn-owns-keys=""
      role="dialog"
      aria-modal="true"
      aria-label={`Twitch Recap ${requested}`}
      tabIndex={-1}
      onPointerDownCapture={markInside}
      className="fixed inset-x-0 bottom-0 top-[40px] z-[100] flex items-center justify-center outline-none"
    >
      <motion.div
        data-recap-backdrop=""
        aria-hidden
        className="absolute inset-0 sn-glass-veil [--veil-clear:30%]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={fade}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      />
      <motion.section
        className={`${GLAZE_BANNER} relative flex flex-col overflow-hidden`}
        style={COLUMN_STYLE}
        initial={{ opacity: 0, scale: instant ? 1 : 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={fade}
      >
        <RecapField kind={onShareCard ? 'share' : (card?.kind ?? null)} />
        <header data-recap-control="" className="relative flex shrink-0 flex-col gap-2.5 px-4 pt-3">
          <RecapProgress count={pages} index={index} />
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="shrink-0" style={{ color: TWITCH_PURPLE }}>
              <TwitchGlyph size={16} />
            </span>
            <span className="shrink-0 text-sm font-semibold text-textPrimary">Recap</span>
            <div className="min-w-0 flex-1">
              {years.length > 1 && <RecapYearChips years={years} selected={requested} onPick={pickYear} />}
            </div>
            <button
              type="button"
              aria-label="Close Recap"
              onClick={close}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-textSecondary transition-colors hover:bg-white/[0.08] hover:text-textPrimary"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
        </header>
        <div
          ref={zoneRef}
          data-recap-zone=""
          className="scrollbar-none relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain select-none"
          style={{ touchAction: 'pan-y' }}
          onPointerDown={onZoneDown}
          onPointerUp={onZoneUp}
          onPointerCancel={() => {
            swipe.current = null;
          }}
          onClick={onZoneClick}
        >
          <motion.div
            key={cardKey}
            data-recap-card={kind}
            className="flex min-h-full flex-col px-5 pb-5 pt-4"
            initial={{ opacity: 0, x: instant ? 0 : dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={fade}
          >
            {story === null ? (
              stateCopy ? (
                <RecapStateCard copy={stateCopy} onAction={stateCopy.action === 'retry' ? retry : signInAgain} />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-3" role="status">
                  <span
                    aria-hidden
                    className="h-6 w-6 animate-spin rounded-full border-2 border-textSecondary/30 border-t-accent"
                  />
                  <p className="text-sm text-textSecondary">Rounding up your year…</p>
                </div>
              )
            ) : onShareCard ? (
              <RecapShareCard story={story} actions={DESKTOP_SHARE} emoteGranted={emoteGranted} onMediaError={onMediaError} />
            ) : card ? (
              <RecapCardView
                card={card}
                story={story}
                hint={index === 0 ? INTRO_HINT : undefined}
                onMediaError={onMediaError}
                onOpenClip={openClip}
                onPlayingChange={setRecapAudioHeld}
              />
            ) : null}
          </motion.div>
        </div>
      </motion.section>
    </div>
  );
}
