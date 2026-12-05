// The desktop's Your clips: every clip this account made, newest first, as
// Rust lists them (`my_clips_list`: Twitch's own list of the clips you made,
// with the ones just made here standing in until Twitch lists them, all
// worded by Rust: age, length, link). Opened from the title bar's account
// menu; a modal over the window like Your songs, and a clip plays in the clip
// player over it, so closing the clip comes back to the list. The phones'
// twins are mobile/screens/MyClipsScreen.tsx and the iPhone's MyClipsScreen.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { AnimatePresence, motion } from 'framer-motion';
import { Link2, X } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { MediaCard } from '../MediaCard';
import { Tooltip } from '../ui/Tooltip';
import ErrorBoundary from '../ErrorBoundary';
import { VOD_FALLBACK_THUMB } from '../../utils/vodProgress';
import { Logger } from '../../utils/logger';

/** One row of `my_clips_list` (Rust `MyClipRow`). */
interface MyClip {
  slug: string;
  title: string;
  channelId: string;
  channelLogin: string;
  channelName: string;
  madeAt: number;
  durationSeconds: number;
  source: string;
  thumbnailUrl?: string;
  url: string;
  ageLabel: string;
  lengthLabel: string;
}

const MY_CLIPS_CHANGED = 'my-clips://changed';

/** The heading face Your songs uses, so the two panels read as one family. */
const HEADING = {
  fontFamily: '"Inter", var(--app-font, sans-serif)',
  fontWeight: 780,
  letterSpacing: '-0.02em',
} as const;

const EASE = [0.2, 0.8, 0.2, 1] as const;

/** What Tab can reach inside the dialog: shown, enabled controls. */
function tabStops(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, input, a[href], [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
  );
}

/** A fault closes the panel and leaves the stream and chat running. */
function ClosedAfterFault() {
  const closeMyClips = useAppStore((s) => s.closeMyClips);
  useEffect(() => closeMyClips(), [closeMyClips]);
  return null;
}

export function MyClipsPanelHost() {
  const open = useAppStore((s) => s.myClipsOpen);
  return (
    <ErrorBoundary componentName="Your clips" reportToLogService resetKeys={[open]} fallbackRender={() => <ClosedAfterFault />}>
      <PanelHost />
    </ErrorBoundary>
  );
}

function PanelHost() {
  const open = useAppStore((s) => s.myClipsOpen);
  const close = useAppStore((s) => s.closeMyClips);

  // Escape closes, and nothing under the panel hears it. A clip playing over
  // the panel takes the press itself (its player closes, the list stays).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || useAppStore.getState().clipModal !== null) return;
      e.stopPropagation();
      e.preventDefault();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close]);

  // The panel takes the keyboard while open and hands it back on close.
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, [open]);

  // Tab goes round inside the panel instead of out to the page under it.
  const onDialogKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const stops = tabStops(dialogRef.current);
    if (stops.length === 0) {
      e.preventDefault();
      return;
    }
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialogRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="my-clips"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="fixed inset-0 z-[calc(var(--sn-z-over-player-lift,0)_+_50)] flex items-center justify-center bg-black/60"
          // A press that starts on the backdrop closes; a drag out of the
          // panel does not.
          onPointerDown={(e) => {
            if (e.button === 0 && e.target === e.currentTarget) close();
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Your clips"
            tabIndex={-1}
            onKeyDown={onDialogKeyDown}
            initial={{ scale: 0.97, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.97, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            // No live blur over a playing stream (it repaints every frame);
            // the flyout's solid theme base keeps it readable instead.
            className="glass-flyout no-live-blur flex h-[720px] max-h-[86vh] w-[640px] max-w-[calc(100vw-32px)] flex-col overflow-hidden !rounded-2xl !p-0 shadow-[0_20px_50px_rgba(0,0,0,0.5)] outline-none"
          >
            <MyClipsPanel onClose={close} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

let cachedMyClips: MyClip[] | null = null;

/** Rust's list into `set`; a failed read keeps what shows (or shows none). */
function readClips(set: (f: (before: MyClip[] | null) => MyClip[] | null) => void): Promise<void> {
  return invoke<MyClip[]>('my_clips_list').then(
    (list) => {
      cachedMyClips = list;
      set(() => list);
    },
    (e: unknown) => {
      Logger.warn('[MyClips] could not read Your clips:', e);
      set((before) => before ?? []);
    },
  );
}

const clipsCount = (n: number) => (n === 1 ? '1 clip' : `${n} clips`);

function MyClipsPanel({ onClose }: { onClose: () => void }) {
  // Seed from last read so reopening paints immediately while refreshing quietly;
  // null on the very first open so "No clips yet" never flashes before it.
  const [clips, setClips] = useState<MyClip[] | null>(() => cachedMyClips);
  const load = useCallback(() => readClips(setClips), []);

  useEffect(() => {
    void load();
    // A clip made meanwhile, or its thumbnail arriving once Twitch renders it,
    // shows without a refresh.
    let stop: (() => void) | null = null;
    let gone = false;
    void listen(MY_CLIPS_CHANGED, () => void load())
      .then((unlisten) => {
        if (gone) unlisten();
        else stop = unlisten;
      })
      .catch((e) => Logger.warn('[MyClips] could not listen for changes:', e));
    return () => {
      gone = true;
      stop?.();
    };
  }, [load]);

  const play = (clip: MyClip) => {
    useAppStore.getState().openClipModal(clip.url, {
      id: clip.slug,
      title: clip.title,
      thumbnail_url: clip.thumbnailUrl,
      broadcaster_id: clip.channelId,
      broadcaster_name: clip.channelName,
    });
  };

  const copyLink = (clip: MyClip) => {
    navigator.clipboard
      .writeText(clip.url)
      .then(() => useAppStore.getState().addToast('Link copied', 'success', undefined, { notice: 'copied' }))
      .catch(() => useAppStore.getState().addToast('Could not copy the link', 'error'));
  };

  const forget = async (clip: MyClip) => {
    // Off the list at once; the answer that follows is Rust's list.
    setClips((list) => list?.filter((c) => c.slug !== clip.slug) ?? list);
    try {
      await invoke('my_clips_forget', { slug: clip.slug });
    } catch (e) {
      Logger.warn('[MyClips] could not remove a clip:', e);
      useAppStore.getState().addToast('Could not remove the clip', 'error');
    }
    await load();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-start gap-3 px-5 pb-2 pt-5">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[24px] leading-[28px] text-textPrimary" style={HEADING}>
            Your clips
          </span>
          <span className="mt-0.5 truncate text-[12.5px] font-medium leading-[17px] text-textMuted">
            {/* The count; an empty list says so once, in the middle. */}
            {clips?.length ? clipsCount(clips.length) : ' '}
          </span>
        </span>
        {/* Close sits on the title's cap-height midpoint, a step quieter. */}
        <div className="-mt-[2px] flex items-center self-start">
          <Tooltip content="Close" side="bottom">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2.5 flex h-8 w-8 items-center justify-center rounded-full text-textMuted transition-colors hover:text-textPrimary"
            >
              <X size={20} />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Cards fade at both edges as they scroll by; the padding keeps the
          first and last rows clear of the fades at rest. */}
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-2"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0, #000 8px, #000 calc(100% - 20px), transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 8px, #000 calc(100% - 20px), transparent 100%)',
        }}
      >
        {clips?.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-1 pb-10 text-center">
            <p className="text-[14px] font-medium text-textSecondary">No clips yet</p>
            <p className="text-[12.5px] text-textMuted">Clips you make show up here.</p>
          </div>
        )}
        {!!clips?.length && (
          <div className="grid grid-cols-2 gap-3">
            {clips.map((clip) => {
              const title = clip.title || 'Clip';
              const channel = clip.channelName || clip.channelLogin;
              return (
                <MediaCard
                  key={clip.slug}
                  kind="clip"
                  title={title}
                  thumbnailUrl={clip.thumbnailUrl || VOD_FALLBACK_THUMB}
                  durationLabel={clip.lengthLabel}
                  channel={{ name: channel }}
                  trailing={clip.ageLabel}
                  topRight={
                    <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100">
                      <Tooltip content="Copy link" side="bottom">
                        <button
                          type="button"
                          aria-label={`Copy the link to ${title}`}
                          onClick={(e) => {
                            // The whole card is the play target.
                            e.stopPropagation();
                            copyLink(clip);
                          }}
                          className="glass-button rounded-full p-1.5 text-white/90"
                        >
                          <Link2 size={12} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Remove from Your clips" side="bottom">
                        <button
                          type="button"
                          aria-label={`Remove ${title} from Your clips`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void forget(clip);
                          }}
                          className="glass-button rounded-full p-1.5 text-white/90"
                        >
                          <X size={12} />
                        </button>
                      </Tooltip>
                    </div>
                  }
                  onClick={() => play(clip)}
                  ariaLabel={`${title}, ${channel}, ${clip.ageLabel}`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
