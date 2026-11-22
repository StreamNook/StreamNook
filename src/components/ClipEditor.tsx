import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Scissors, Play, Pause, AlertCircle } from 'lucide-react';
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
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from './ui/glazeButtons';

// The clip trim editor. Rust's clip session (`services/clip_session.rs`) owns everything:
// the footage, the limits, the selection and title it settles, making the clip. This
// window draws the session and sends what the person does; only the drag runs here, every
// frame, through the shared trim rule (`utils/clipTrim.ts`). The same editor as the
// phones': Create clip, the footage with a play mark, the timeline with grips just
// outside the selection, the title, Create.

function fmt(t: number): string {
  const s = Math.max(0, t);
  return `${Math.floor(s / 60)}:${Math.floor(s % 60)
    .toString()
    .padStart(2, '0')}`;
}

/** A preview that has not loaded by now says so (the timeline still works). */
const PREVIEW_LOAD_MS = 10_000;
const PREVIEW_FAILED = "The preview didn't load. You can still trim by the times.";
/** How far beyond the selection a grip still takes the pointer (the shared rule's zone). */
const GRIP_REACH_PX = 36;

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
  const editing = view.phase === 'editing';
  const hasFootage = !!view.previewUrl && (editing || making);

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
  useEffect(
    () => () => {
      if (titleTimer.current) window.clearTimeout(titleTimer.current);
    },
    [],
  );

  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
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

  // A drag ends however the pointer leaves: up, cancel, a lost capture, the window losing
  // focus or the page hiding.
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

  // The surface around the track takes the pointer, so a grip's reach beyond the selection
  // is grabbable at either end of the footage too.
  const onSurfaceDown = (e: React.PointerEvent) => {
    const el = trackRef.current;
    if (!el || window_ <= 0 || !editing) return;
    const r = el.getBoundingClientRect();
    const toX = (t: number) => (t / window_) * r.width;
    const x = e.clientX - r.left;
    const grip = gripAt(x, toX(start), toX(end));
    e.preventDefault();
    if (grip === 'track') {
      if (x >= 0 && x <= r.width) seek((x / r.width) * window_);
      return;
    }
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    videoRef.current?.pause();
    dragRef.current = { grip, pointerId: e.pointerId, x0: e.clientX, s0: start, e0: end };
    movedRef.current = null;
    setLocal({ start, end, until: 0 });
  };

  const onSurfaceMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const el = trackRef.current;
    if (!d || !el || e.pointerId !== d.pointerId) return;
    const delta = ((e.clientX - d.x0) / el.getBoundingClientRect().width) * window_;
    const [s, en] = drag(d.grip, d.s0, d.e0, delta, window_);
    movedRef.current = { start: s, end: en };
    setLocal({ start: s, end: en, until: 0 });
    seek(d.grip === 'end' ? en : s);
  };

  // Plays just the selection: from its start, pausing at its end. Pressed again, pauses.
  const stopAt = useRef<(() => void) | null>(null);
  const toggleSelection = () => {
    const v = videoRef.current;
    if (!v || making) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    stopAt.current?.();
    v.currentTime = start;
    void v.play().catch(() => {});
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

  const canCreate = editing && !!clipTitle(title);
  const create = async () => {
    if (!canCreate) return;
    if (titleTimer.current) {
      window.clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
    videoRef.current?.pause();
    const refused = await finishClip(id, start, end - start, title);
    if (refused) addToast(refused, 'error');
  };

  const len = end - start;
  // A drag that began inside the dialog and ended over the backdrop is not a click on it.
  const downOnBackdrop = useRef(false);

  // The dialog takes keyboard focus so the player's shortcuts stand down under it.
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    dialogRef.current?.focus();
  }, []);

  const note = view.error ? (
    <p className="flex items-start gap-1.5 text-[12px] leading-snug sn-clip-error">
      <AlertCircle size={14} className="mt-px shrink-0" />
      <span>{view.error}</span>
    </p>
  ) : making ? (
    <p className="text-[12px] leading-snug text-textSecondary">
      You can close this. If Twitch makes it, it shows up on your Twitch clips page.
    </p>
  ) : editing && !clipTitle(title) ? (
    <p className="text-[12px] leading-snug text-textSecondary">Add a title to create your clip.</p>
  ) : null;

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
        aria-label="Create clip"
        tabIndex={-1}
        data-clip-editor=""
        className="liquid-glass-panel relative max-h-[calc(100vh-3rem)] w-full max-w-5xl overflow-y-auto rounded-2xl outline-none"
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3">
          <Scissors size={18} className="flex-shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-textPrimary">
              {view.phase === 'failed' ? "Couldn't make a clip" : 'Create clip'}
            </div>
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

        {/* 16:9, but never so tall that the timeline and Create leave the window. The box is
            always black, so its words are always light. */}
        <div className="relative w-full bg-black" style={{ aspectRatio: '16 / 9', maxHeight: '56vh' }}>
          {view.phase === 'failed' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <AlertCircle size={22} className="text-white/80" />
              <p className="max-w-md break-words text-sm text-white/85">{view.error}</p>
              <div className="mt-1 flex gap-2">
                <button type="button" onClick={close} className={`${GLAZE_PILL} h-9 px-4 text-[13px] !bg-white/[0.12] !text-white`}>
                  Close
                </button>
                {view.restartable && (
                  <button
                    type="button"
                    onClick={() =>
                      void useAppStore
                        .getState()
                        .createClip({ channel: view.login, channelId: view.channelId, title: view.title })
                    }
                    className={`${ACCENT_BUTTON} h-9 px-4`}
                    style={ACCENT_FILL}
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          ) : hasFootage ? (
            <>
              <video
                ref={videoRef}
                src={view.previewUrl}
                className="h-full w-full"
                onClick={toggleSelection}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onSeeked={onSeeked}
                onLoadedData={() => setPreviewBroken(false)}
                onError={() => setPreviewBroken(true)}
              />
              {previewBroken ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center">
                  <p className="max-w-md text-sm text-white/75">{PREVIEW_FAILED}</p>
                </div>
              ) : !playing ? (
                // glass-exempt: a dark scrim control over the footage, not a surface.
                <button
                  type="button"
                  onClick={toggleSelection}
                  disabled={making}
                  aria-label="Play the selection"
                  className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white transition-transform hover:scale-105 disabled:opacity-60"
                >
                  <Play size={20} fill="currentColor" />
                </button>
              ) : (
                // glass-exempt: a dark scrim control over the footage, not a surface.
                <button
                  type="button"
                  onClick={toggleSelection}
                  aria-label="Pause"
                  className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white"
                >
                  <Pause size={15} fill="currentColor" />
                </button>
              )}
            </>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <Loader2 size={28} className="animate-spin text-white/70" />
              <p className="text-xs text-white/75">Getting the footage</p>
            </div>
          )}
        </div>

        {view.phase !== 'failed' && (
          <div className="px-4 pb-4 pt-3">
            {/* The surface takes the pointer a grip's reach beyond the track at both ends. */}
            <div
              onPointerDown={onSurfaceDown}
              onPointerMove={onSurfaceMove}
              onLostPointerCapture={endDrag}
              className={`touch-none select-none ${editing ? 'cursor-pointer' : ''} ${hasFootage ? '' : 'opacity-50'}`}
              style={{ paddingInline: GRIP_REACH_PX - 24 }}
            >
              <div ref={trackRef} className="sn-clip-track relative mx-6 h-14 rounded-lg">
                {hasFootage && (
                  <>
                    <div
                      // glass-exempt: the selected span is a mark on the timeline, not a surface.
                      className="absolute inset-y-0 cursor-grab active:cursor-grabbing"
                      style={{
                        left: `${pct(start)}%`,
                        width: `${pct(len)}%`,
                        background: 'color-mix(in srgb, var(--color-accent) 22%, transparent)',
                        borderTop: '2px solid var(--color-accent)',
                        borderBottom: '2px solid var(--color-accent)',
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-textPrimary/80"
                      style={{ left: `${pct(currentTime)}%` }}
                    />
                    {(['start', 'end'] as const).map((h) => (
                      <div
                        key={h}
                        className={`pointer-events-none absolute inset-y-0 flex w-3 items-center justify-center gap-[2px] bg-accent ${
                          h === 'start' ? '-translate-x-full rounded-l' : 'rounded-r'
                        }`}
                        style={{ left: `${pct(h === 'start' ? start : end)}%` }}
                      >
                        <span className="h-4 w-px bg-background/70" />
                        <span className="h-4 w-px bg-background/70" />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="mx-[36px] mt-1 flex justify-between text-[10px] tabular-nums text-textSecondary">
              <span>0:00</span>
              <span>{fmt(window_)}</span>
            </div>

            <div className="mt-2 flex items-center justify-between text-xs text-textSecondary">
              <button
                type="button"
                onClick={toggleSelection}
                disabled={!hasFootage || making}
                className={`${GLAZE_PILL} inline-flex h-8 items-center gap-1.5 px-3 text-[12.5px]`}
              >
                {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                {playing ? 'Pause' : 'Preview selection'}
              </button>
              <div className="font-semibold tabular-nums text-textPrimary">
                {hasFootage ? selectionLabel(start, end) : ''}
              </div>
            </div>

            <div className="mt-3 border-t border-white/[0.06] pt-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => onTitle(e.target.value, (e.nativeEvent as InputEvent).isComposing === true)}
                  onCompositionEnd={(e) => onTitle(e.currentTarget.value, false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) void create();
                  }}
                  disabled={!editing}
                  placeholder="Clip title (required)"
                  aria-label="Clip title"
                  className="glass-input min-w-0 flex-1 rounded-lg px-3 py-2 text-sm text-textPrimary placeholder:text-textSecondary disabled:opacity-60"
                />
                <button type="button" onClick={close} className={`${GLAZE_PILL} h-9 px-4 text-[13.5px]`}>
                  {making ? 'Close' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => void create()}
                  disabled={!canCreate && !making}
                  aria-disabled={!canCreate}
                  className={`${ACCENT_BUTTON} inline-flex h-9 items-center gap-1.5 px-4 ${making ? 'pointer-events-none' : ''}`}
                  style={ACCENT_FILL}
                >
                  {making ? <Loader2 size={15} className="animate-spin" /> : <Scissors size={15} />}
                  {making ? 'Making your clip' : 'Create clip'}
                </button>
              </div>
              {/* The note's room is kept in every phase, so nothing above it moves. */}
              <div className="mt-1.5 min-h-[18px]">{note}</div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>,
    document.body,
  );
}
