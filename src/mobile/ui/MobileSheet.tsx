// Bottom sheet: the universal mobile replacement for desktop popovers,
// dropdowns, and context menus. Glass design system, drag-to-dismiss, backdrop
// tap, and Android back integration via the navStore sheet stack.
//
// Motion: the sheet slides up and the backdrop fades, both fast. framer-motion
// rather than CSS because the exit half needs the element to outlive its own
// unmount, which AnimatePresence handles and a CSS transition cannot. The
// app-wide MotionScope already supplies framer's reducedMotion, so the Motion
// setting governs this for free.
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMobileNavStore } from '../navStore';

export interface MobileSheetProps {
  open: boolean;
  onClose: () => void;
  /** What Android's Back does, when it is not closing the sheet (a sheet showing
   *  a page pushed on its list steps back to the list). Defaults to onClose. */
  onBack?: () => void;
  title?: string;
  /** Quiet actions aligned to the trailing edge of the title row (for example,
   *  the inbox sheet's mark-all-read and settings buttons, keeping the segment
   *  track below full width). */
  titleRight?: React.ReactNode;
  children: React.ReactNode;
  /** Max sheet height as a viewport fraction. Default 0.72. */
  maxHeightFraction?: number;
  /** Open at the full cap from the first frame instead of hugging the content:
   *  for a sheet whose content arrives late (a chatter's card and badge
   *  wall), so it never grows under the finger; the content scrolls inside. */
  fill?: boolean;
  /** The content lays out and scrolls itself edge to edge (a list with its own
   *  header and paging): the body neither pads nor scrolls, and its child fills
   *  it. Use with `fill`. */
  flush?: boolean;
  /** The sheet's exit has played: a hand-off to another sheet starts here, so two never dim the
   *  screen at once. */
  onExited?: () => void;
  /** Art behind the handle and the scrolling content, clipped to the sheet's top
   *  corners and fixed while the content scrolls (a member's Atmosphere). */
  backdrop?: React.ReactNode;
  /** Full screen: the whole window edge to edge, square corners, an opaque
   *  page, no handle and no drag; only the top and bottom clear the system
   *  bars. A surface that is a page of its own (the Recap story). `title` is
   *  not drawn: the page draws its own header. Back, links and the sheet
   *  stack treat it as every sheet. */
  cover?: boolean;
}

const DISMISS_DISTANCE = 96;

// The sheet portals into <body>, OUTSIDE .sn-mobile, which is where
// --sn-safe-t/-b are defined, so inside a sheet those resolve to nothing. Read
// the raw bridge values (set on <html>) with the same env() fallback instead.
const SAFE_T = 'var(--sn-inset-t, env(safe-area-inset-top, 0px))';
const SAFE_B = 'var(--sn-inset-b, env(safe-area-inset-bottom, 0px))';

// Stiff and well damped: quick and snappy without the wobble an underdamped
// spring gives.
const SETTLE = { type: 'spring', stiffness: 560, damping: 42, mass: 0.7 } as const;

// Inner surface owns the drag state; it unmounts when the sheet closes, so
// drag position resets naturally without any state-sync effect.
const SheetSurface: React.FC<
  Omit<MobileSheetProps, 'open'> & { openSeq: number; openRef: React.MutableRefObject<boolean> }
> = ({
  onClose,
  title,
  titleRight,
  children,
  maxHeightFraction = 0.72,
  fill = false,
  flush = false,
  backdrop,
  cover = false,
  openSeq,
  openRef,
}) => {
  const dragWrapRef = useRef<HTMLDivElement>(null);
  const dragYRef = useRef(0);
  const closeResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cap = `min(calc(100dvh * ${maxHeightFraction}), calc(100dvh - var(--sn-kb, 0px) - ${SAFE_T} - 12px))`;
  const dragStart = useRef<number | null>(null);
  // Content that has scrolled under the handle fades out (.sn-fade-top) rather
  // than meeting it with a hard edge. At rest there is no fade. Only the flip
  // re-renders, not every scroll frame.
  const [scrolled, setScrolled] = useState(false);
  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrolled(e.currentTarget.scrollTop > 1);
  }, []);

  const resetDrag = useCallback((animate = false) => {
    dragStart.current = null;
    dragYRef.current = 0;
    if (closeResetTimer.current !== null) {
      clearTimeout(closeResetTimer.current);
      closeResetTimer.current = null;
    }
    if (dragWrapRef.current) {
      dragWrapRef.current.style.transition = animate ? 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
      dragWrapRef.current.style.transform = '';
    }
  }, []);

  useLayoutEffect(() => {
    resetDrag(false);
  }, [openSeq, resetDrag]);

  useEffect(() => {
    return () => {
      if (closeResetTimer.current !== null) {
        clearTimeout(closeResetTimer.current);
        closeResetTimer.current = null;
      }
    };
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (closeResetTimer.current !== null) {
      clearTimeout(closeResetTimer.current);
      closeResetTimer.current = null;
    }
    dragStart.current = e.clientY;
    dragYRef.current = 0;
    if (dragWrapRef.current) dragWrapRef.current.style.transition = 'none';
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (dragStart.current === null) return;
    const nextY = Math.max(0, e.clientY - dragStart.current);
    dragYRef.current = nextY;
    if (dragWrapRef.current) {
      dragWrapRef.current.style.transform = nextY > 0 ? `translate3d(0, ${nextY}px, 0)` : '';
    }
  }, []);

  const onPointerUp = useCallback(() => {
    if (dragStart.current === null) return;
    dragStart.current = null;
    const releasedY = dragYRef.current;
    if (releasedY > DISMISS_DISTANCE) {
      onClose();
      closeResetTimer.current = setTimeout(() => {
        closeResetTimer.current = null;
        if (openRef.current) resetDrag(true);
      }, 180);
      return;
    }
    resetDrag(true);
  }, [onClose, openRef, resetDrag]);

  const onPointerCancel = useCallback(() => {
    if (dragStart.current === null) return;
    resetDrag(true);
  }, [resetDrag]);

  return (
    // Root is a motion element so AnimatePresence waits for this whole subtree's
    // exit before unmounting it.
    <motion.div
      className="fixed inset-0 z-[9000]"
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.13, ease: 'linear' }}
    >
      <div
        className="absolute inset-0 bg-black/50"
        // One tap closes the sheet, the keyboard going with it.
        data-taps-through-keyboard=""
        // Rides the Glassiness slider like every other frosted surface; a
        // fixed blur kept ghosting content at Glassiness 0.
        style={{
          backdropFilter: 'blur(calc(6px * var(--glass-strength)))',
          WebkitBackdropFilter: 'blur(calc(6px * var(--glass-strength)))',
        }}
        onClick={onClose}
      />
      <div ref={dragWrapRef} className="absolute inset-0 pointer-events-none">
      <motion.div
        // Capped and centred rather than edge to edge: a sheet stretched across a
        // tablet or an unfolded Fold puts its controls a hand-span apart.
        className={
          cover
            ? 'pointer-events-auto absolute inset-0 w-full bg-background flex flex-col isolate'
            : 'pointer-events-auto absolute inset-x-0 bottom-0 mx-auto w-full max-w-[640px] glass-modal rounded-b-none flex flex-col isolate'
        }
        data-sheet-cover={cover ? '' : undefined}
        // Rides the soft keyboard. The app draws edge to edge, so the viewport
        // never shrinks for the IME; the native bridge reports its height as
        // --sn-kb instead (the keyboard MINUS the gesture bar, which the
        // safe-b padding below already clears). Without this a sheet with a
        // search field sat under the keyboard in its entirety. The height cap
        // shrinks by the same amount so a tall sheet cannot grow past the top.
        // Both are 0 with the keyboard closed, so sheets without an input are
        // unchanged.
        style={
          cover
            ? // The whole window; the status bar and the gesture bar are cleared
              // inside it. No keyboard ride: a cover has no field.
              { paddingTop: SAFE_T, paddingBottom: SAFE_B }
            : {
                bottom: 'var(--sn-kb, 0px)',
                maxHeight: cap,
                height: fill ? cap : undefined,
                paddingBottom: SAFE_B,
                transition: 'bottom 0.15s ease-out',
              }
        }
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={SETTLE}
      >
        {backdrop && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
            style={{ borderTopLeftRadius: 18, borderTopRightRadius: 18 }}
          >
            {backdrop}
          </div>
        )}
        {/* A cover has no handle and no drag: it is a page of its own, put away
            by its own close, Back or a link. */}
        {!cover && (
          <div
            className="flex flex-col items-center pt-2.5 pb-1 shrink-0 touch-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          >
            <div className="w-9 h-1 rounded-full bg-textMuted/40" />
            {/* The sheet title the iPhone uses, 16/600: at 14 it read as a
                section label rather than the sheet's name. A long one (a clip's
                or video's title) keeps the content's gutter, centered, two lines
                at most. */}
            {title && (
              <div className="relative mt-2 flex min-h-[28px] w-full items-center justify-center px-4">
                <div
                  className={`line-clamp-2 max-w-full text-center text-[16px] font-semibold leading-5 text-textPrimary ${
                    titleRight ? 'px-16' : ''
                  }`}
                >
                  {title}
                </div>
                {titleRight && (
                  <div
                    className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {titleRight}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        <div
          className={
            flush || cover
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
              : `flex-1 min-h-0 overflow-y-auto px-4 pb-4 ${scrolled ? 'sn-fade-top' : ''}`
          }
          onScroll={flush || cover ? undefined : onScroll}
          // A sheet is a form or a list: a button, switch or row pressed while
          // typing acts, and the keyboard goes.
          data-taps-through-keyboard=""
        >
          {children}
        </div>
      </motion.div>
      </div>
    </motion.div>
  );
};

export const MobileSheet: React.FC<MobileSheetProps> = ({ open, onClose: onCloseProp, onBack, onExited, ...rest }) => {
  const sheetId = useId();
  const pushSheet = useMobileNavStore((s) => s.pushSheet);
  const popSheet = useMobileNavStore((s) => s.popSheet);
  const onCloseRef = useRef(onCloseProp);
  const onBackRef = useRef(onBack ?? onCloseProp);
  useEffect(() => {
    onCloseRef.current = onCloseProp;
    onBackRef.current = onBack ?? onCloseProp;
  });

  useEffect(() => {
    if (!open) return;
    pushSheet(sheetId);
    const onClose = () => onCloseRef.current();
    const onBackClose = (e: Event) => {
      if ((e as CustomEvent<string>).detail === sheetId) onBackRef.current();
    };
    // A badge link closes every sheet whole (never one step back), so a sheet
    // with its own back step (the Inbox's whisper) goes out entirely.
    const onDismiss = (e: Event) => {
      if ((e as CustomEvent<string>).detail === sheetId) onClose();
    };
    window.addEventListener('sn:close-sheet', onBackClose);
    window.addEventListener('sn:dismiss-sheet', onDismiss);
    return () => {
      window.removeEventListener('sn:close-sheet', onBackClose);
      window.removeEventListener('sn:dismiss-sheet', onDismiss);
      popSheet(sheetId);
    };
  }, [open, sheetId, pushSheet, popSheet]);

  const openRef = useRef(open);
  useLayoutEffect(() => {
    openRef.current = open;
  }, [open]);
  const [prevOpen, setPrevOpen] = useState(open);
  const [openSeq, setOpenSeq] = useState(open ? 1 : 0);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setOpenSeq((s) => s + 1);
  }

  // The portal stays mounted so AnimatePresence has somewhere to play the exit.
  // An empty portal container costs nothing.
  return createPortal(
    <AnimatePresence onExitComplete={onExited}>
      {open && <SheetSurface key="sheet" openSeq={openSeq} openRef={openRef} onClose={onCloseProp} {...rest} />}
    </AnimatePresence>,
    document.body,
  );
};
