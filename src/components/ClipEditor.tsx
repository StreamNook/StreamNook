import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Clapperboard, Play } from 'lucide-react';
import { useAppStore } from '../stores/AppStore';
import {
  closeClip,
  finishClip,
  sendClipDraft,
  useClipSessionStore,
  type ClipSessionView,
} from '../stores/clipSessionStore';
import { drag, gripAt, selectionLabel, titleCut, clipTitle, type Grip } from '../utils/clipTrim';
import { isMainWindow } from '../utils/platform';

// The clip trim editor. Rust's clip session (`services/clip_session.rs`) owns everything:
// the footage, the limits, the selection and title it settles, making the clip. This
// window draws the session and sends what the person does; only the drag runs here, every
// frame, through the shared trim rule (`utils/clipTrim.ts`).

function fmt(t: number): string {
  const s = Math.max(0, t);
  return `${Math.floor(s / 60)}:${Math.floor(s % 60)
    .toString()
    .padStart(2, '0')}`;
}

/** A preview that has not loaded by now says so (the timeline still works). */
const PREVIEW_LOAD_MS = 10_000;
const PREVIEW_FAILED = "The preview didn't load. You can still trim by the times.";

export default function ClipEditor() {
  const view = useClipSessionStore((s) => s.state.view);
  if (!isMainWindow()) return null;
  return <AnimatePresence>{view && <ClipEditorInner key={view.id} view={view} />}</AnimatePresence>;
}

function ClipEditorInner({ view }: { view: ClipSessionView }) {
  const addToast = useAppStore((s) => s.addToast);
  const openClipModal = useAppStore((s) => s.openClipModal);
  const rev = useClipSessionStore((s) => s.state.rev);
  const id = view.id;
  const window_ = view.windowSeconds ?? 0;
  const making = view.phase === 'making';

  // The drawn selection: Rust's, except during a drag and until Rust has the drag's end.
  const [local, setLocal] = useState<{ start: number; end: number; until: number } | null>(null);
  const start = local ? local.start : (view.start ?? 0);
  const end = local ? local.end : (view.end ?? 0);
  if (local && local.until > 0 && rev >= local.until) setLocal(null);

  // The title box: seeded from Rust when the editor opens or Rust sets the title itself.
  const [title, setTitle] = useState(view.title);
  const [seededSeq, setSeededSeq] = useState(view.titleSeq);
  if (view.titleSeq !== seededSeq) {
    setSeededSeq(view.titleSeq);
    setTitle(view.title);
  }
  const titleTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (titleTimer.current) window.clearTimeout(titleTimer.current);
  }, []);

  const [currentTime, setCurrentTime] = useState(0);
  const [previewBroken, setPreviewBroken] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ grip: Grip; pointerId: number; x0: number; s0: number; e0: number } | null>(null);
  const seekRef = useRef<{ busy: boolean; next: number | null }>({ busy: false, next: null });

  // Only one seek in flight; the newest target waits for it (no queue of seeks per move).
  const seek = useCallback((t: number) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(t)) return;
    const s = seekRef.current;
    if (s.busy) {
      s.next = t;
      return;
    }
    s.busy = true;
    v.currentTime = Math.max(0, t);
  }, []);
  const onSeeked = () => {
    const s = seekRef.current;
    s.busy = false;
    if (s.next != null) {
      const t = s.next;
      s.next = null;
      seek(t);
    }
  };

  useEffect(() => {
    if (!view.previewUrl) return;
    const v = videoRef.current;
    const timer = window.setTimeout(() => {
      if (!v || v.readyState < 2) setPreviewBroken(true);
    }, PREVIEW_LOAD_MS);
    return () => window.clearTimeout(timer);
  }, [view.previewUrl]);

  // Made: hand over to the share card (Copy link, Send to chat to the clipped room).
  const handedOver = useRef(false);
  useEffect(() => {
    const made = view.made;
    if (view.phase !== 'made' || !made || handedOver.current) return;
    handedOver.current = true;
    openClipModal(
      made.url,
      { id: made.slug, broadcaster_name: made.channelName, title: made.title },
      { created: true, editUrl: made.editUrl, shareOnly: true, room: { login: made.login, channelId: made.channelId } },
    );
    closeClip(id);
  }, [view.phase, view.made, id, openClipModal]);

  const close = useCallback(() => closeClip(id), [id]);

  // Esc closes (never while an input method is composing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  // The drag's latest selection, read when it ends (never from inside a state update).
  const movedRef = useRef<{ start: number; end: number } | null>(null);
  const endDrag = useCallback(() => {
    const d = dragRef.current;
    const moved = movedRef.current;
    if (!d) return;
    dragRef.current = null;
    movedRef.current = null;
    if (!moved) {
      setLocal(null);
      return;
    }
    // Held until Rust's answer to this draft is the newest state the store holds.
    setLocal({ ...moved, until: Number.MAX_SAFE_INTEGER });
    void sendClipDraft(id, moved).then((answer) =>
      setLocal((now) => (now && now.until === Number.MAX_SAFE_INTEGER ? { ...now, until: answer || 1 } : now)),
    );
  }, [id]);

  // A drag ends however the finger or mouse leaves: up, cancel, a lost capture, the
  // window losing focus or the page hiding.
  useEffect(() => {
    const onUp = (e: PointerEvent) => {
      if (dragRef.current && e.pointerId === dragRef.current.pointerId) endDrag();
    };
    const onHide = () => endDrag();
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [endDrag]);

  const pct = (t: number) => (window_ > 0 ? (t / window_) * 100 : 0);

  const onTrackDown = (e: React.PointerEvent) => {
    const el = trackRef.current;
    if (!el || window_ <= 0 || making || view.phase !== 'editing') return;
    const r = el.getBoundingClientRect();
    const toX = (t: number) => (t / window_) * r.width;
    const x = e.clientX - r.left;
    const grip = gripAt(x, toX(start), toX(end));
    e.preventDefault();
    if (grip === 'track') {
      seek((x / r.width) * window_);
      return;
    }
    el.setPointerCapture?.(e.pointerId);
    videoRef.current?.pause();
    dragRef.current = { grip, pointerId: e.pointerId, x0: e.clientX, s0: start, e0: end };
    movedRef.current = null;
    setLocal({ start, end, until: 0 });
  };

  const onTrackMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const el = trackRef.current;
    if (!d || !el || e.pointerId !== d.pointerId) return;
    const delta = ((e.clientX - d.x0) / el.getBoundingClientRect().width) * window_;
    const [s, en] = drag(d.grip, d.s0, d.e0, delta, window_);
    movedRef.current = { start: s, end: en };
    setLocal({ start: s, end: en, until: 0 });
    seek(d.grip === 'end' ? en : s);
  };

  // Plays just the selection: from its start, pausing at its end.
  const stopAt = useRef<(() => void) | null>(null);
  const previewSelection = () => {
    const v = videoRef.current;
    if (!v) return;
    stopAt.current?.();
    v.currentTime = start;
    void v.play();
    const stop = () => {
      if (v.currentTime >= end) {
        v.pause();
        v.removeEventListener('timeupdate', stop);
        stopAt.current = null;
      }
    };
    v.addEventListener('timeupdate', stop);
    stopAt.current = () => v.removeEventListener('timeupdate', stop);
  };

  const onTitle = (value: string, composing: boolean) => {
    const next = composing || value.length <= 100 ? value : titleCut(value);
    setTitle(next);
    if (titleTimer.current) window.clearTimeout(titleTimer.current);
    titleTimer.current = window.setTimeout(() => {
      titleTimer.current = null;
      void sendClipDraft(id, { title: next });
    }, 300);
  };

  const create = async () => {
    if (making || view.phase !== 'editing' || !clipTitle(title)) return;
    if (titleTimer.current) {
      window.clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
    const refused = await finishClip(id, start, end - start, title);
    if (refused) addToast(refused, 'warning');
  };

  const len = end - start;
  const canCreate = view.phase === 'editing' && !!clipTitle(title);
  // A drag that began inside the dialog and ended over the backdrop is not a click on it.
  const downOnBackdrop = useRef(false);

  // The dialog takes keyboard focus so the player's shortcuts stand down under it.
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    dialogRef.current?.focus();
  }, []);

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[calc(var(--sn-z-over-player-lift,0)_+_200)] flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onPointerDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (downOnBackdrop.current && e.target === e.currentTarget) close();
        downOnBackdrop.current = false;
      }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Trim clip"
        tabIndex={-1}
        data-clip-editor=""
        className="glass-panel relative w-full max-w-5xl overflow-hidden outline-none"
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3">
          <Clapperboard size={18} style={{ color: '#9146FF' }} className="flex-shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-textPrimary">Trim clip</div>
            <div className="truncate text-xs text-textSecondary">{view.channelName}</div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative w-full bg-black" style={{ aspectRatio: '16 / 9' }}>
          {view.previewUrl ? (
            <>
              <video
                ref={videoRef}
                src={view.previewUrl}
                controls
                className="h-full w-full"
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onSeeked={onSeeked}
                onLoadedData={() => setPreviewBroken(false)}
                onError={() => setPreviewBroken(true)}
              />
              {previewBroken && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center">
                  <p className="max-w-md text-sm text-textSecondary">{PREVIEW_FAILED}</p>
                </div>
              )}
            </>
          ) : view.phase === 'failed' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm font-medium text-textPrimary">Couldn&apos;t start a clip</p>
              <p className="max-w-md break-words text-sm text-textSecondary">{view.error}</p>
              <div className="flex gap-2">
                {view.restartable && (
                  <button
                    type="button"
                    onClick={() =>
                      void useAppStore
                        .getState()
                        .createClip({ channel: view.login, channelId: view.channelId, title: view.title })
                    }
                    className="rounded-md bg-white/[0.1] px-3 py-1.5 text-xs font-medium text-textPrimary transition-colors hover:bg-white/[0.14]"
                  >
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={close}
                  className="rounded-md bg-white/[0.06] px-3 py-1.5 text-xs text-textPrimary transition-colors hover:bg-white/[0.1]"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <Loader2 size={28} className="animate-spin text-textSecondary" />
              <p className="text-xs text-textSecondary">Getting the footage</p>
            </div>
          )}
        </div>

        {view.previewUrl && (
          <div className="px-4 pb-3 pt-3">
            {/* The full window. Unselected regions dim; the white mark is the playhead;
                the grips sit just outside the selection, and the selection drags whole. */}
            <div
              ref={trackRef}
              onPointerDown={onTrackDown}
              onPointerMove={onTrackMove}
              onLostPointerCapture={endDrag}
              className={`relative h-14 w-full touch-none select-none overflow-visible rounded-lg border border-white/5 bg-black/40 ${
                making ? 'opacity-60' : 'cursor-pointer'
              }`}
            >
              {/* glass-exempt: the trim veils and the selected span are marks on the timeline, not surfaces. */}
              <div className="absolute inset-y-0 left-0 rounded-l-lg bg-black/45" style={{ width: `${pct(start)}%` }} />
              <div
                className="absolute inset-y-0 right-0 rounded-r-lg bg-black/45"
                style={{ width: `${pct(window_ - end)}%` }}
              />
              <div
                // glass-exempt: the selected span is a mark on the timeline, not a surface.
                className="absolute inset-y-0 cursor-grab active:cursor-grabbing"
                style={{
                  left: `${pct(start)}%`,
                  width: `${pct(len)}%`,
                  background: 'rgba(145,70,255,0.22)',
                  borderTop: '2px solid #9146FF',
                  borderBottom: '2px solid #9146FF',
                }}
              />
              <div
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90"
                style={{ left: `${pct(currentTime)}%` }}
              />
              {(['start', 'end'] as const).map((h) => (
                <div
                  key={h}
                  className={`pointer-events-none absolute inset-y-0 flex w-3 items-center justify-center gap-[2px] ${
                    h === 'start' ? '-translate-x-full rounded-l' : 'rounded-r'
                  }`}
                  style={{ left: `${pct(h === 'start' ? start : end)}%`, background: '#9146FF' }}
                >
                  <span className="h-4 w-px bg-white/70" />
                  <span className="h-4 w-px bg-white/70" />
                </div>
              ))}
            </div>

            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-textSecondary">
              <span>0:00</span>
              <span>{fmt(window_)}</span>
            </div>

            <div className="mt-2 flex items-center justify-between text-xs text-textSecondary">
              <button
                type="button"
                onClick={previewSelection}
                disabled={making}
                className="glass-button inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-textSecondary transition-all hover:text-textPrimary disabled:opacity-50"
              >
                <Play size={13} fill="currentColor" /> Preview selection
              </button>
              <div className="font-semibold tabular-nums text-textPrimary">{selectionLabel(start, end)}</div>
            </div>

            <div className="mt-3 border-t border-white/[0.06] pt-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) =>
                    onTitle(e.target.value, (e.nativeEvent as InputEvent).isComposing === true)
                  }
                  onCompositionEnd={(e) => onTitle(e.currentTarget.value, false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) void create();
                  }}
                  disabled={making}
                  placeholder="Clip title (required)"
                  aria-label="Clip title"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.06] bg-white/[0.05] px-3 py-2 text-sm text-textPrimary transition-colors placeholder:text-textSecondary focus:border-[rgba(145,70,255,0.55)] focus:bg-white/[0.08] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={close}
                  className="glass-button rounded-lg px-3 py-2 text-sm font-medium text-textSecondary transition-all hover:text-textPrimary"
                >
                  {making ? 'Close' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => void create()}
                  disabled={!canCreate}
                  className="glass-button inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-[#bf94ff] transition-all hover:text-[#d4b3ff] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {making ? <Loader2 size={15} className="animate-spin" /> : <Clapperboard size={15} />}
                  {making ? 'Making your clip' : 'Create clip'}
                </button>
              </div>
              {view.error ? (
                <div className="mt-1.5 text-[11px] text-red-300">{view.error}</div>
              ) : making ? (
                <div className="mt-1.5 text-[11px] text-textSecondary">
                  You can close this. Your clip still gets made and shows up on your Twitch clips page.
                </div>
              ) : !clipTitle(title) ? (
                <div className="mt-1.5 text-[11px] text-textSecondary">Add a title to create your clip.</div>
              ) : null}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>,
    document.body,
  );
}
