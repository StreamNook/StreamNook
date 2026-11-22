// Create clip on the phone: the same editor as desktop's, drawn from Rust's clip session
// (`services/clip_session.rs`). Rust captures the footage, keeps the limits, settles the
// selection and the title, makes the clip and says every failure. This sheet plays the
// footage, lets a finger trim it (the shared rule in `utils/clipTrim.ts`, every frame,
// without re-rendering the sheet), and sends what the person did.
//
// Touch: the grips sit just outside the selection and take a finger 36 px beyond it, so
// even a 5 second clip keeps both handles; the timeline stays clear of the screen edges'
// Back gesture strips; the track claims its touches (`touch-action: none`) so the sheet
// and the page never take a drag from it.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play, Scissors } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import {
  closeClip,
  finishClip,
  initClipSession,
  refreshClipSession,
  sendClipDraft,
  useClipSessionStore,
  type ClipSessionView,
} from '../../stores/clipSessionStore';
import { clipTitle, drag, gripAt, selectionLabel, titleCut, type Grip } from '../../utils/clipTrim';
import { MobileSheet } from '../ui/MobileSheet';
import { usePageState } from '../ui/usePageState';
import { holdLiveAudio } from '../player/liveVideo';
import { shareText } from '../nativeBridge';
import { openExternal } from '../../utils/openExternal';
import PenroseMarch from '../../components/PenroseMarch';

const PREVIEW_LOAD_MS = 10_000;
const PREVIEW_FAILED = "The preview didn't load. You can still trim by the times.";
const STILL_RENDERING = 'Twitch is still making your clip. It will play here when it is ready.';
const MAKING_NOTE = 'You can close this. Your clip still gets made and shows up on your Twitch clips page.';
// Keeps the timeline out of the side Back gesture strips (the sheet body already pads 16 px).
const EDGE_PAD_L = 'max(0px, calc(max(16px, var(--sn-gesture-l, 0px)) - 16px))';
const EDGE_PAD_R = 'max(0px, calc(max(16px, var(--sn-gesture-r, 0px)) - 16px))';

function useLandscape(): boolean {
  const read = () => typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
  const [landscape, setLandscape] = useState(read);
  useEffect(() => {
    const onResize = () => setLandscape(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return landscape;
}

export const MobileClipEditor: React.FC = () => {
  const view = useClipSessionStore((s) => s.state.view);
  useEffect(() => {
    void initClipSession();
    // A phone coming back from PiP may have missed an event while paused.
    const onPip = () => refreshClipSession();
    window.addEventListener('sn:pip', onPip);
    return () => window.removeEventListener('sn:pip', onPip);
  }, []);
  if (!view) return null;
  return <EditorSheet key={view.id} view={view} />;
};

const EditorSheet: React.FC<{ view: ClipSessionView }> = ({ view }) => {
  const id = view.id;
  const addToast = useAppStore((s) => s.addToast);
  const page = usePageState();
  const landscape = useLandscape();
  const close = useCallback(() => closeClip(id), [id]);

  // Opening the editor puts away a keyboard left up outside it (a `/clip` typed in chat),
  // and nothing outside it takes the keyboard while it is open.
  const bodyRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const inside = (node: EventTarget | null) => !!node && !!bodyRef.current?.contains(node as Node);
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && !inside(active)) active.blur();
    const refuse = (e: FocusEvent) => {
      if (!inside(e.target)) (e.target as HTMLElement | null)?.blur?.();
    };
    document.addEventListener('focusin', refuse, true);
    return () => document.removeEventListener('focusin', refuse, true);
  }, []);

  return (
    <MobileSheet open onClose={close} title={view.phase === 'made' ? 'Clip made' : 'Create clip'} maxHeightFraction={0.92}>
      <div ref={bodyRef} data-clip-editor="" className="pb-4">
        {view.phase === 'made' && view.made ? (
          <Result view={view} page={page} />
        ) : view.phase === 'failed' ? (
          <Failed view={view} onClose={close} />
        ) : view.phase === 'preparing' || !view.previewUrl ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10">
            <PenroseMarch size={40} />
            <p className="text-[13px] text-textSecondary">Getting the footage</p>
          </div>
        ) : (
          <Trim view={view} page={page} landscape={landscape} onClose={close} onRefused={(w) => addToast(w, 'error')} />
        )}
      </div>
    </MobileSheet>
  );
};

// --- Trimming ------------------------------------------------------------------------

const Trim: React.FC<{
  view: ClipSessionView;
  page: { visible: boolean; pip: boolean };
  landscape: boolean;
  onClose: () => void;
  onRefused: (words: string) => void;
}> = ({ view, page, landscape, onClose, onRefused }) => {
  const id = view.id;
  const window_ = view.windowSeconds ?? 0;
  const making = view.phase === 'making';
  const rev = useClipSessionStore((s) => s.state.rev);

  // The drawn selection: Rust's, except while a drag's end is still on its way to Rust.
  const [local, setLocal] = useState<{ start: number; end: number; until: number } | null>(null);
  if (local && rev >= local.until) setLocal(null);
  const start = local ? local.start : (view.start ?? 0);
  const end = local ? local.end : (view.end ?? 0);

  // The title box, seeded from Rust when it opens or when Rust sets the title itself.
  const [title, setTitle] = useState(view.title);
  const [seededSeq, setSeededSeq] = useState(view.titleSeq);
  if (view.titleSeq !== seededSeq) {
    setSeededSeq(view.titleSeq);
    setTitle(view.title);
  }
  const [titleFocused, setTitleFocused] = useState(false);
  const titleTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (titleTimer.current) window.clearTimeout(titleTimer.current);
    },
    [],
  );

  // --- The preview ---
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    if (el === null && videoRef.current) {
      const prev = videoRef.current;
      prev.pause();
      prev.removeAttribute('src');
      prev.load();
    }
    videoRef.current = el;
    setVideoEl(el);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((videoRef.current?.readyState ?? 0) < 2) setPreviewBroken(true);
    }, PREVIEW_LOAD_MS);
    return () => window.clearTimeout(timer);
  }, [view.previewUrl]);
  // The live stream is quiet while the preview is on screen (one speaker); a page that is
  // hidden or in PiP lets it go and stops the preview.
  const audible = !!videoEl && page.visible && !page.pip;
  useEffect(() => {
    if (!audible) {
      videoRef.current?.pause();
      return;
    }
    return holdLiveAudio();
  }, [audible]);

  // One seek in flight; the newest target waits for it.
  const seekRef = useRef<{ busy: boolean; next: number | null }>({ busy: false, next: null });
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

  // Plays the selection from its start and stops at its end.
  const stopRef = useRef<(() => void) | null>(null);
  const stopSelection = () => {
    stopRef.current?.();
    stopRef.current = null;
  };
  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || making) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    stopSelection();
    v.currentTime = start;
    void v.play().catch(() => {});
    const stop = () => {
      if (v.currentTime >= end) {
        v.pause();
        stopSelection();
      }
    };
    v.addEventListener('timeupdate', stop);
    stopRef.current = () => v.removeEventListener('timeupdate', stop);
  };

  // --- The timeline (moves drawn straight on the elements while a finger drags) ---
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const veilL = useRef<HTMLDivElement | null>(null);
  const veilR = useRef<HTMLDivElement | null>(null);
  const span = useRef<HTMLDivElement | null>(null);
  const gripS = useRef<HTMLDivElement | null>(null);
  const gripE = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const dragRef = useRef<{ grip: Grip; pointerId: number; x0: number; s0: number; e0: number } | null>(null);
  const movedRef = useRef<{ start: number; end: number } | null>(null);
  const frameRef = useRef<number | null>(null);

  const pct = useCallback((t: number) => (window_ > 0 ? (t / window_) * 100 : 0), [window_]);
  const paint = useCallback(
    (s: number, e: number) => {
      if (veilL.current) veilL.current.style.width = `${pct(s)}%`;
      if (veilR.current) veilR.current.style.width = `${pct(window_ - e)}%`;
      if (span.current) {
        span.current.style.left = `${pct(s)}%`;
        span.current.style.width = `${pct(e - s)}%`;
      }
      if (gripS.current) gripS.current.style.left = `${pct(s)}%`;
      if (gripE.current) gripE.current.style.left = `${pct(e)}%`;
      if (labelRef.current) labelRef.current.textContent = selectionLabel(s, e);
    },
    [pct, window_],
  );
  // React draws the resting selection; this keeps the elements in step after a render.
  useLayoutEffect(() => paint(start, end), [paint, start, end]);

  const endDrag = useCallback(() => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    const moved = movedRef.current;
    movedRef.current = null;
    if (!moved) return;
    setLocal({ ...moved, until: Number.MAX_SAFE_INTEGER });
    void sendClipDraft(id, moved).then((answer) =>
      setLocal((now) => (now && now.until === Number.MAX_SAFE_INTEGER ? { ...now, until: answer || 1 } : now)),
    );
  }, [id]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const track = trackRef.current;
      if (!d || !track || e.pointerId !== d.pointerId) return;
      const delta = ((e.clientX - d.x0) / track.getBoundingClientRect().width) * window_;
      const [s, en] = drag(d.grip, d.s0, d.e0, delta, window_);
      movedRef.current = { start: s, end: en };
      if (frameRef.current == null) {
        frameRef.current = requestAnimationFrame(() => {
          frameRef.current = null;
          const m = movedRef.current;
          if (!m) return;
          paint(m.start, m.end);
          seek(d.grip === 'end' ? m.end : m.start);
        });
      }
    };
    const onUp = (e: PointerEvent) => {
      if (dragRef.current && e.pointerId === dragRef.current.pointerId) endDrag();
    };
    const onLeave = () => endDrag();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', onLeave);
    document.addEventListener('visibilitychange', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', onLeave);
      document.removeEventListener('visibilitychange', onLeave);
    };
  }, [endDrag, paint, seek, window_]);

  const onSurfaceDown = (e: React.PointerEvent) => {
    // Presses here never reach the player under the sheet.
    e.stopPropagation();
    const track = trackRef.current;
    if (!track || window_ <= 0 || making) return;
    const r = track.getBoundingClientRect();
    const x = e.clientX - r.left;
    const grip = gripAt(x, (start / window_) * r.width, (end / window_) * r.width);
    if (grip === 'track') {
      if (x >= 0 && x <= r.width) seek((x / r.width) * window_);
      return;
    }
    surfaceRef.current?.setPointerCapture?.(e.pointerId);
    videoRef.current?.pause();
    stopSelection();
    dragRef.current = { grip, pointerId: e.pointerId, x0: e.clientX, s0: start, e0: end };
    movedRef.current = null;
  };

  // --- Title and Create ---
  const onTitle = (value: string, composing: boolean) => {
    const next = composing || value.length <= 100 ? value : titleCut(value);
    setTitle(next);
    if (titleTimer.current) window.clearTimeout(titleTimer.current);
    titleTimer.current = window.setTimeout(() => {
      titleTimer.current = null;
      void sendClipDraft(id, { title: next });
    }, 300);
  };
  const canCreate = view.phase === 'editing' && !!clipTitle(title);
  const create = async () => {
    if (!canCreate) return;
    if (titleTimer.current) {
      window.clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    videoRef.current?.pause();
    const refused = await finishClip(id, start, end - start, title);
    if (refused) onRefused(refused);
  };

  // While typing the title the preview folds away, so the title and Create stay above the
  // keyboard; landscape puts the preview beside the controls instead.
  const folded = titleFocused && !landscape;
  const preview = (
    <div
      className="relative w-full overflow-hidden rounded-xl bg-black transition-[max-height,opacity] duration-200"
      style={{
        aspectRatio: '16 / 9',
        maxHeight: folded ? 0 : landscape ? undefined : 'min(30dvh, 220px)',
        opacity: folded ? 0 : 1,
      }}
    >
      <video
        ref={attachVideo}
        src={view.previewUrl}
        className="h-full w-full object-contain"
        playsInline
        preload="auto"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onSeeked={onSeeked}
        onLoadedData={() => setPreviewBroken(false)}
        onError={() => setPreviewBroken(true)}
      />
      {previewBroken ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center">
          <p className="text-[13px] text-white/80">{PREVIEW_FAILED}</p>
        </div>
      ) : (
        !playing && (
          <button
            type="button"
            onClick={togglePlay}
            disabled={making}
            aria-label="Play the selection"
            className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white"
          >
            <Play size={22} weight="fill" />
          </button>
        )
      )}
      {playing && (
        // glass-exempt: a dark scrim control over the footage, like the play mark, not a surface.
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Pause"
          className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white"
        >
          <Pause size={16} weight="fill" />
        </button>
      )}
    </div>
  );

  const controls = (
    <div className="flex min-w-0 flex-col">
      {/* The touch surface: the track plus 36 px on each side for the outward grips. */}
      <div
        ref={surfaceRef}
        onPointerDown={onSurfaceDown}
        onLostPointerCapture={endDrag}
        className={`relative touch-none select-none py-1 ${making ? 'opacity-60' : ''}`}
        // The 36 px grip zones and any gesture strip both sit inside the sheet's own
        // padding, so no part of a grip's reach is in the Back strip.
        style={{
          paddingLeft: `calc(36px + ${landscape ? '0px' : EDGE_PAD_L})`,
          paddingRight: `calc(36px + ${landscape ? '0px' : EDGE_PAD_R})`,
        }}
      >
        <div ref={trackRef} className="relative h-14 w-full rounded-lg bg-white/[0.06]">
          {/* glass-exempt: the trim veils and the selected span are marks on the timeline, not surfaces. */}
          <div ref={veilL} className="absolute inset-y-0 left-0 rounded-l-lg bg-black/45" />
          <div ref={veilR} className="absolute inset-y-0 right-0 rounded-r-lg bg-black/45" />
          <div
            ref={span}
            className="absolute inset-y-0"
            style={{
              background: 'color-mix(in srgb, var(--color-accent) 22%, transparent)',
              borderTop: '2px solid var(--color-accent)',
              borderBottom: '2px solid var(--color-accent)',
            }}
          />
          <div ref={gripS} className="pointer-events-none absolute inset-y-0 flex w-3 -translate-x-full items-center justify-center gap-[2px] rounded-l-md bg-accent">
            <span className="h-5 w-px bg-white/80" />
            <span className="h-5 w-px bg-white/80" />
          </div>
          <div ref={gripE} className="pointer-events-none absolute inset-y-0 flex w-3 items-center justify-center gap-[2px] rounded-r-md bg-accent">
            <span className="h-5 w-px bg-white/80" />
            <span className="h-5 w-px bg-white/80" />
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-[12px] tabular-nums text-textSecondary">
        <span>Drag the handles to trim</span>
        <span ref={labelRef} className="font-semibold text-textPrimary">
          {selectionLabel(start, end)}
        </span>
      </div>

      <label className="mt-4 block text-[12px] font-semibold uppercase tracking-[0.4px] text-textSecondary" htmlFor={`clip-title-${id}`}>
        Title
      </label>
      <input
        id={`clip-title-${id}`}
        type="text"
        enterKeyHint="done"
        value={title}
        disabled={making}
        placeholder="Name your clip"
        onChange={(e) => onTitle(e.target.value, (e.nativeEvent as InputEvent).isComposing === true)}
        onCompositionEnd={(e) => onTitle(e.currentTarget.value, false)}
        onFocus={() => setTitleFocused(true)}
        onBlur={() => setTitleFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
        }}
        className="mt-1.5 w-full rounded-xl bg-white/[0.07] px-3.5 py-3 text-[15px] text-textPrimary placeholder:text-textSecondary focus:bg-white/[0.1] focus:outline-none disabled:opacity-60"
      />
      {view.error ? (
        <p className="mt-2 text-[13px] text-red-300">{view.error}</p>
      ) : making ? (
        <p className="mt-2 text-[13px] text-textSecondary">{MAKING_NOTE}</p>
      ) : null}

      <div className="mt-4 flex gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="h-12 flex-1 rounded-xl bg-white/[0.07] text-[15px] font-semibold text-textPrimary active:opacity-70"
        >
          {making ? 'Close' : 'Cancel'}
        </button>
        <button
          type="button"
          onClick={() => void create()}
          disabled={!canCreate}
          className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-white active:opacity-80 disabled:opacity-45"
        >
          {making ? <PenroseMarch size={18} /> : <Scissors size={18} weight="bold" />}
          {making ? 'Making your clip' : 'Create clip'}
        </button>
      </div>
    </div>
  );

  return landscape ? (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-4">
      {preview}
      {controls}
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      {preview}
      {controls}
    </div>
  );
};

// --- Made -----------------------------------------------------------------------------

const Result: React.FC<{ view: ClipSessionView; page: { visible: boolean; pip: boolean } }> = ({ view, page }) => {
  const made = view.made!;
  const addToast = useAppStore((s) => s.addToast);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    if (el === null && videoRef.current) {
      const prev = videoRef.current;
      prev.pause();
      prev.removeAttribute('src');
      prev.load();
    }
    videoRef.current = el;
  }, []);
  // The live stream is quiet only while the clip actually plays.
  const audible = playing && page.visible && !page.pip;
  useEffect(() => {
    if (!audible) {
      if (!page.visible || page.pip) videoRef.current?.pause();
      return;
    }
    return holdLiveAudio();
  }, [audible, page.visible, page.pip]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(made.url);
      addToast('Link copied', 'success', { label: 'Share', onClick: () => shareText(made.url, made.title) });
    } catch {
      shareText(made.url, made.title);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: '16 / 9', maxHeight: 'min(34dvh, 240px)' }}>
        {made.playUrl ? (
          <video
            ref={attachVideo}
            src={made.playUrl}
            className="h-full w-full object-contain"
            controls
            playsInline
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
        ) : made.renderState === 'gaveUp' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <button
              type="button"
              onClick={() => void openExternal(made.url)}
              className="rounded-xl bg-white/[0.1] px-4 py-2.5 text-[14px] font-semibold text-white active:opacity-70"
            >
              Open on Twitch
            </button>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <PenroseMarch size={32} />
            <p className="text-[13px] text-white/80">{STILL_RENDERING}</p>
          </div>
        )}
      </div>
      <div className="rounded-xl bg-white/[0.06] px-3.5 py-3">
        <p className="line-clamp-2 text-[15px] font-semibold text-textPrimary">{made.title}</p>
        <p className="mt-0.5 text-[13px] text-textSecondary">
          {made.channelName} · {made.lengthLabel}
        </p>
      </div>
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={() => void copy()}
          className="h-12 flex-1 rounded-xl bg-white/[0.07] text-[15px] font-semibold text-textPrimary active:opacity-70"
        >
          Copy link
        </button>
        <button
          type="button"
          onClick={() => shareText(made.url, made.title)}
          className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-white active:opacity-80"
        >
          Share
        </button>
      </div>
    </div>
  );
};

// --- Failed ---------------------------------------------------------------------------

const Failed: React.FC<{ view: ClipSessionView; onClose: () => void }> = ({ view, onClose }) => (
  <div className="flex flex-col gap-4 py-2">
    <p className="text-[15px] leading-snug text-textPrimary">{view.error}</p>
    <div className="flex gap-2.5">
      <button
        type="button"
        onClick={onClose}
        className="h-12 flex-1 rounded-xl bg-white/[0.07] text-[15px] font-semibold text-textPrimary active:opacity-70"
      >
        Close
      </button>
      {view.restartable && (
        <button
          type="button"
          onClick={() =>
            void useAppStore.getState().createClip({ channel: view.login, channelId: view.channelId, title: view.title })
          }
          className="h-12 flex-[2] rounded-xl bg-accent text-[15px] font-semibold text-white active:opacity-80"
        >
          Try again
        </button>
      )}
    </div>
  </div>
);
