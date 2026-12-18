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
import { Pause, Play, Scissors, WarningCircle } from 'phosphor-react';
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
import { Button } from '../ui/Button';
import { usePageState } from '../ui/usePageState';
import { getLiveVideo, holdLiveAudio } from '../player/liveVideo';
import { noteViewerPause } from '../player/viewerPause';
import { shareText } from '../nativeBridge';
import { openExternal } from '../../utils/openExternal';
import PenroseMarch from '../../components/PenroseMarch';
import { t as translate, useT } from '../../i18n';

const PREVIEW_LOAD_MS = 10_000;
// Keeps the timeline out of the side Back gesture strips (the sheet body already pads 16 px).
const EDGE_PAD_L = 'max(0px, calc(max(16px, var(--sn-gesture-l, 0px)) - 16px))';
const EDGE_PAD_R = 'max(0px, calc(max(16px, var(--sn-gesture-r, 0px)) - 16px))';
// A quiet card in the text ink: the timeline and the made clip's facts sit on it.
const CARD_FILL = 'color-mix(in srgb, var(--color-text-primary) 6%, transparent)';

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
  const open = view !== null;
  useEffect(() => {
    void initClipSession();
    // A phone coming back from PiP may have missed an event while paused.
    const onPip = () => refreshClipSession();
    window.addEventListener('sn:pip', onPip);
    return () => window.removeEventListener('sn:pip', onPip);
  }, []);
  // A video (or a rewind) under the editor waits for it, as a viewer's own pause, and plays on
  // when the editor closes; a live stream only goes quiet. Not tied to one session, so Try
  // again never lets the video run under the next editor.
  useEffect(() => {
    if (!open) return;
    const s = useAppStore.getState();
    const isVideo = s.currentMediaType !== 'live' || !!s.liveRewind;
    const el = getLiveVideo();
    if (!isVideo || !el || el.paused) return;
    noteViewerPause();
    el.pause();
    return () => {
      if (getLiveVideo() === el) void el.play().catch(() => {});
    };
  }, [open]);
  if (!view) return null;
  return <EditorSheet key={view.id} view={view} />;
};

const EditorSheet: React.FC<{ view: ClipSessionView }> = ({ view }) => {
  const t = useT();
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

  const sheetTitle =
    view.phase === 'made'
      ? t('mobile-clip-editor-made')
      : view.phase === 'failed'
        ? t('mobile-clip-editor-failed')
        : t('mobile-clip-editor-create');

  return (
    <MobileSheet open onClose={close} title={sheetTitle} maxHeightFraction={0.92}>
      <div ref={bodyRef} data-clip-editor="" className="pb-4">
        {view.phase === 'made' && view.made ? (
          <Result view={view} page={page} />
        ) : view.phase === 'failed' ? (
          <Failed view={view} onClose={close} />
        ) : (
          <Trim view={view} page={page} landscape={landscape} onClose={close} onRefused={(w) => addToast(w, 'error')} />
        )}
      </div>
    </MobileSheet>
  );
};

function ErrorLine({ text, className = '' }: { text: string; className?: string }) {
  return (
    <p className={`flex items-start gap-1.5 text-[13px] leading-snug sn-clip-error ${className}`}>
      <WarningCircle size={16} weight="fill" className="mt-px shrink-0" />
      <span>{text}</span>
    </p>
  );
}

const Trim: React.FC<{
  view: ClipSessionView;
  page: { visible: boolean; pip: boolean };
  landscape: boolean;
  onClose: () => void;
  onRefused: (words: string) => void;
}> = ({ view, page, landscape, onClose, onRefused }) => {
  const t = useT();
  const id = view.id;
  const window_ = view.windowSeconds ?? 0;
  const making = view.phase === 'making';
  const editing = view.phase === 'editing';
  const hasFootage = !!view.previewUrl && (editing || making);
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
    if (!view.previewUrl) return;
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

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const span = useRef<HTMLDivElement | null>(null);
  const gripS = useRef<HTMLDivElement | null>(null);
  const gripE = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const dragRef = useRef<{ grip: Grip; pointerId: number; x0: number; s0: number; e0: number; trackWidth: number } | null>(null);
  const movedRef = useRef<{ start: number; end: number } | null>(null);
  const frameRef = useRef<number | null>(null);

  const pct = useCallback((t: number) => (window_ > 0 ? (t / window_) * 100 : 0), [window_]);
  const paint = useCallback(
    (s: number, e: number) => {
      if (span.current) {
        span.current.style.left = `${pct(s)}%`;
        span.current.style.width = `${pct(e - s)}%`;
      }
      if (gripS.current) gripS.current.style.left = `${pct(s)}%`;
      if (gripE.current) gripE.current.style.left = `${pct(e)}%`;
      if (labelRef.current) labelRef.current.textContent = selectionLabel(s, e);
    },
    [pct],
  );
  // React draws the resting selection; this keeps the elements in step after a render.
  useLayoutEffect(() => {
    if (hasFootage) paint(start, end);
  }, [paint, start, end, hasFootage]);

  const endDrag = useCallback(() => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    const pendingFrame = frameRef.current != null;
    if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    const moved = movedRef.current;
    movedRef.current = null;
    if (!moved) return;
    if (pendingFrame) {
      paint(moved.start, moved.end);
      seek(d.grip === 'end' ? moved.end : moved.start);
    }
    setLocal({ ...moved, until: Number.MAX_SAFE_INTEGER });
    void sendClipDraft(id, moved).then((answer) =>
      setLocal((now) => (now && now.until === Number.MAX_SAFE_INTEGER ? { ...now, until: answer || 1 } : now)),
    );
  }, [id, paint, seek]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || d.trackWidth <= 0 || e.pointerId !== d.pointerId) return;
      const delta = ((e.clientX - d.x0) / d.trackWidth) * window_;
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
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      dragRef.current = null;
      movedRef.current = null;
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
    if (!track || window_ <= 0 || !editing) return;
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
    dragRef.current = { grip, pointerId: e.pointerId, x0: e.clientX, s0: start, e0: end, trackWidth: r.width };
    movedRef.current = null;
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
    (document.activeElement as HTMLElement | null)?.blur?.();
    videoRef.current?.pause();
    const refused = await finishClip(id, start, end - start, title);
    if (refused) onRefused(refused);
  };

  // While typing the title the preview folds away, so the title and Create stay above the
  // keyboard; landscape puts the preview beside the controls instead.
  const folded = titleFocused && !landscape;
  const insetL = `calc(36px + ${landscape ? '0px' : EDGE_PAD_L})`;
  const insetR = `calc(36px + ${landscape ? '0px' : EDGE_PAD_R})`;
  const preview = (
    <div
      className="relative w-full overflow-hidden rounded-xl bg-black transition-[max-height,opacity] duration-200"
      style={{
        aspectRatio: '16 / 9',
        maxHeight: folded ? 0 : landscape ? undefined : 'min(30dvh, 220px)',
        opacity: folded ? 0 : 1,
      }}
    >
      {hasFootage ? (
        <>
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
              <p className="text-[13px] text-white/80 [text-wrap:balance]">{t('mobile-clip-editor-preview-failed')}</p>
            </div>
          ) : playing ? (
            // glass-exempt: a dark scrim control over the footage, like the play mark, not a surface.
            <button
              type="button"
              onClick={togglePlay}
              aria-label={t('mobile-clip-editor-pause')}
              className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white"
            >
              <Pause size={16} weight="fill" />
            </button>
          ) : (
            // glass-exempt: a dark scrim control over the footage, not a surface.
            <button
              type="button"
              onClick={togglePlay}
              disabled={making}
              aria-label={t('mobile-clip-editor-play')}
              className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white disabled:opacity-60"
            >
              <Play size={22} weight="fill" />
            </button>
          )}
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <PenroseMarch size={36} />
          <p className="text-[13px] text-white/80">{t('mobile-clip-editor-getting-footage')}</p>
        </div>
      )}
    </div>
  );

  const note = view.error ? (
    <ErrorLine text={view.error} />
  ) : making ? (
    <p className="text-[13px] leading-snug text-textSecondary [text-wrap:balance]">{t('mobile-clip-editor-making-note')}</p>
  ) : editing && !clipTitle(title) ? (
    <p className="text-[13px] leading-snug text-textSecondary">{t('mobile-clip-editor-add-title')}</p>
  ) : null;

  const controls = (
    <div className="flex min-w-0 flex-col">
      {/* The timeline card spans the column; inside it the track keeps a grip's reach and the
          Back strips clear on each side, and the caption row starts and ends with the track. */}
      <div className="rounded-xl py-3" style={{ background: CARD_FILL }}>
        <div
          ref={surfaceRef}
          onPointerDown={onSurfaceDown}
          onLostPointerCapture={endDrag}
          className={`relative touch-none select-none ${hasFootage ? '' : 'opacity-50'} ${making ? 'opacity-60' : ''}`}
          style={{ paddingLeft: insetL, paddingRight: insetR }}
        >
          <div ref={trackRef} className="sn-clip-track relative h-14 w-full rounded-lg">
            {hasFootage && (
              <>
                <div
                  ref={span}
                  // glass-exempt: the selected span is a mark on the timeline, not a surface.
                  className="absolute inset-y-0"
                  style={{
                    background: 'color-mix(in srgb, var(--color-accent) 22%, transparent)',
                    borderTop: '2px solid var(--color-accent)',
                    borderBottom: '2px solid var(--color-accent)',
                  }}
                />
                <div ref={gripS} className="pointer-events-none absolute inset-y-0 flex w-3 -translate-x-full items-center justify-center gap-[2px] rounded-l-md bg-accent">
                  <span className="h-5 w-px bg-background/70" />
                  <span className="h-5 w-px bg-background/70" />
                </div>
                <div ref={gripE} className="pointer-events-none absolute inset-y-0 flex w-3 items-center justify-center gap-[2px] rounded-r-md bg-accent">
                  <span className="h-5 w-px bg-background/70" />
                  <span className="h-5 w-px bg-background/70" />
                </div>
              </>
            )}
          </div>
        </div>
        <div
          className="mt-2 flex items-center justify-between text-[12px] tabular-nums text-textSecondary"
          style={{ paddingLeft: insetL, paddingRight: insetR }}
        >
          <span>{hasFootage ? t('mobile-clip-editor-drag-handles') : t('mobile-clip-editor-getting-footage')}</span>
          <span ref={labelRef} className="font-semibold text-textPrimary">
            {hasFootage ? selectionLabel(start, end) : ''}
          </span>
        </div>
      </div>

      <label className="mt-5 block text-[12px] font-semibold uppercase tracking-[0.4px] text-textSecondary" htmlFor={`clip-title-${id}`}>
        {t('mobile-clip-editor-title')}
      </label>
      <input
        id={`clip-title-${id}`}
        type="text"
        enterKeyHint="done"
        value={title}
        disabled={!editing}
        placeholder={t('mobile-clip-editor-name-placeholder')}
        onChange={(e) => onTitle(e.target.value, (e.nativeEvent as InputEvent).isComposing === true)}
        onCompositionEnd={(e) => onTitle(e.currentTarget.value, false)}
        onFocus={() => setTitleFocused(true)}
        onBlur={() => setTitleFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
        }}
        className="glass-input mt-1.5 w-full rounded-xl px-3.5 py-3 text-[15px] text-textPrimary placeholder:text-textSecondary disabled:opacity-60"
      />
      {/* The note keeps its room in every phase, so nothing above it moves. */}
      <div className="mt-2 min-h-[38px]">{note}</div>

      <div className="mt-2 flex gap-2.5">
        <Button kind="secondary" onClick={onClose} className="flex-1">
          {making ? t('common-close') : t('common-cancel')}
        </Button>
        <Button
          kind="primary"
          onClick={() => void create()}
          disabled={!canCreate && !making}
          aria-disabled={!canCreate}
          icon={making ? <PenroseMarch size={18} /> : <Scissors size={18} weight="bold" />}
          className={`flex-[2] disabled:!bg-textPrimary/10 disabled:!text-textPrimary/45 disabled:!opacity-100 ${making ? 'pointer-events-none' : ''}`}
        >
          {making ? t('mobile-clip-editor-making') : t('mobile-clip-editor-create')}
        </Button>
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

const Result: React.FC<{ view: ClipSessionView; page: { visible: boolean; pip: boolean } }> = ({ view, page }) => {
  const t = useT();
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
      addToast(translate('mobile-clip-editor-link-copied'), 'success', { label: translate('common-share'), onClick: () => shareText(made.url, made.title) });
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
            <p className="text-[13px] text-white/80">{t('mobile-clip-editor-gave-up')}</p>
            <button
              type="button"
              onClick={() => void openExternal(made.url)}
              className="h-10 rounded-full bg-white/[0.14] px-5 text-[14px] font-semibold text-white active:opacity-70"
            >
              {t('mobile-clip-editor-open-twitch')}
            </button>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <PenroseMarch size={32} />
            <p className="text-[13px] text-white/80 [text-wrap:balance]">{t('mobile-clip-editor-still-rendering')}</p>
          </div>
        )}
      </div>
      <div className="rounded-xl px-3.5 py-3" style={{ background: CARD_FILL }}>
        <p className="line-clamp-2 text-[15px] font-semibold text-textPrimary">{made.title}</p>
        <p className="mt-0.5 text-[13px] text-textSecondary">
          {made.channelName} · {made.lengthLabel}
        </p>
      </div>
      <div className="flex gap-2.5">
        <Button kind="secondary" onClick={() => void copy()} className="flex-1">
          {t('common-copy-link')}
        </Button>
        <Button kind="primary" onClick={() => shareText(made.url, made.title)} className="flex-[2]">
          {t('common-share')}
        </Button>
      </div>
    </div>
  );
};

const Failed: React.FC<{ view: ClipSessionView; onClose: () => void }> = ({ view, onClose }) => {
  const t = useT();
  return (
  <div className="flex flex-col gap-4 pt-2">
    <ErrorLine text={view.error ?? t('mobile-clip-editor-twitch-failed')} className="text-[15px]" />
    <div className="flex gap-2.5">
      <Button kind="secondary" onClick={onClose} className="flex-1">
        {t('common-close')}
      </Button>
      {view.restartable && (
        <Button
          kind="primary"
          onClick={() =>
            void useAppStore.getState().createClip({ channel: view.login, channelId: view.channelId, title: view.title })
          }
          className="flex-[2]"
        >
          {t('common-try-again')}
        </Button>
      )}
    </div>
  </div>
  );
};
