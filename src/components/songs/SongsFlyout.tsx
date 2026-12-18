// The player's Songs control: a glazed split button whose arrow opens the popover
// (Identify this song, the four latest songs, All your songs). The arrow works on
// every platform, including macOS where identifying is closed. The popover is
// portaled to the body with fixed placement, since a frosted menu inside the glazed cluster would only blur the cluster.
import './songsScroll.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronRight, Loader2, Music } from 'lucide-react';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useAppStore } from '../../stores/AppStore';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { subscribeTheme, themeVersion } from '../../themes';
import { readSurface, rowTint } from '../../utils/coverTint';
import { Logger } from '../../utils/logger';
import { IMG_DECODING } from '../../utils/platform';
import { fetchSongPage, onSongHistoryChanged, openSongs, type SongRow } from '../../utils/songHistory';
import { cancelListening, getListening, subscribeListening, type Listening } from '../../utils/songListening';
import { heardAgo } from '../../utils/songWords';
import { onWindowVisibility, isWindowHidden } from '../../utils/windowVisibility';
import { ListeningBars } from '../chat/ListeningStrip';
import { Tooltip } from '../ui/Tooltip';
import { ACCENT_BUTTON, ACCENT_FILL } from '../ui/glazeButtons';
import { flyoutZIndex, placeFlyout, SONGS_FLYOUT_ATTR, type Placement } from './songsPopover';

const RECENT = 4;
const EASE = [0.2, 0.8, 0.2, 1] as const;
const HEADING: CSSProperties = {
  fontFamily: '"Inter", var(--app-font, sans-serif)',
  fontWeight: 780,
  letterSpacing: '-0.02em',
};

const noListening = (): Listening | null => null;
const serverVersion = () => 0;

function RecentCover({ src, fallback }: { src: string | null; fallback?: string }) {
  const [step, setStep] = useState(0);
  const url = step === 0 ? src : step === 1 ? (fallback ?? null) : null;
  if (!url) {
    return (
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-glass-hover" aria-hidden="true">
        <Music size={18} className="text-textMuted" />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      width={48}
      height={48}
      loading="lazy"
      decoding={IMG_DECODING}
      onError={() => setStep((s) => (s === 0 && fallback ? 1 : 2))}
      className="h-12 w-12 shrink-0 rounded-lg bg-glass-hover object-cover"
    />
  );
}

export interface SongsFlyoutBodyProps {
  /** Newest first. */
  recent: SongRow[];
  /** Null when the list could not be read. */
  total: number | null;
  /** False on macOS, which closes the audio tap it listens through. */
  supported: boolean;
  /** Shown in place of the hint when identifying is not supported. */
  refusal: string;
  listening: boolean;
  /** Null keeps the ordinary hover. */
  tintFor: (row: SongRow) => string | null;
  onIdentify: () => void;
  onOpenSong: (key: string) => void;
  onOpenAll: () => void;
}

export function SongsFlyoutBody({
  recent,
  total,
  supported,
  refusal,
  listening,
  tintFor,
  onIdentify,
  onOpenSong,
  onOpenAll,
}: SongsFlyoutBodyProps) {
  const t = useT();
  const fmt = useFormat();
  return (
    <>
      <div className="flex shrink-0 items-baseline gap-3 px-4 pb-2.5 pt-4">
        <h2 className="text-[18px] leading-[23px] text-textPrimary" style={HEADING}>
          {t('songs-panel-title')}
        </h2>
        {!!total && (
          <span className="ml-auto text-[12px] font-medium tabular-nums text-textMuted">{t('songs-panel-count', { count: total })}</span>
        )}
      </div>
      <div className="shrink-0 border-b border-borderSubtle px-3 pb-3.5">
        <button
          type="button"
          onClick={onIdentify}
          disabled={!supported || listening}
          className={`${ACCENT_BUTTON} flex h-12 w-full items-center justify-center gap-2.5 !text-[14px]`}
          style={ACCENT_FILL}
        >
          {listening ? <ListeningBars small className="text-white" /> : <Music size={18} aria-hidden="true" />}
          {listening ? t('songs-flyout-listening-in') : t('songs-flyout-identify')}
        </button>
        <p className="mt-2.5 px-2 text-center text-[12px] leading-[17px] text-textMuted [text-wrap:balance]">
          {supported ? t('songs-flyout-listens-hint') : refusal}
        </p>
      </div>
      {total === 0 ? (
        <p className="px-4 pb-6 pt-5 text-center text-[13.5px] font-medium text-textSecondary">{t('songs-panel-none-yet')}</p>
      ) : (
        <>
          {recent.length > 0 && (
            <div className="sn-songs-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-2">
              <h3 className="flex h-9 items-end px-3 pb-1.5 text-[11.5px] font-semibold uppercase leading-4 tracking-[0.06em] text-textMuted">
                {t('songs-flyout-recent')}
              </h3>
              {recent.map((row) => {
                const tint = tintFor(row);
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => onOpenSong(row.key)}
                    style={{ '--row-tint': tint ?? 'var(--color-surface-hover)' } as CSSProperties}
                    className="flex w-full items-center gap-3.5 rounded-xl px-2.5 py-2.5 text-left outline-none transition-[background-color,transform] duration-150 focus-visible:bg-[color:var(--row-tint)] [@media(hover:hover)]:hover:bg-[color:var(--row-tint)] [html[data-motion=full]_&]:active:scale-[0.985]"
                  >
                    <RecentCover key={row.art ?? ''} src={row.art} fallback={row.art_full} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[14px] font-semibold leading-[19px] text-textPrimary">{row.title}</span>
                      <span className="truncate text-[13px] leading-[18px] text-textSecondary">{row.artist}</span>
                    </span>
                    <span className="shrink-0 self-start pt-0.5 text-[12px] tabular-nums text-textMuted">{heardAgo(row.last_ms, t, fmt)}</span>
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={onOpenAll}
            className="flex h-[52px] shrink-0 items-center gap-2 border-t border-borderSubtle px-4 text-left outline-none transition-colors duration-150 focus-visible:bg-glass-hover [@media(hover:hover)]:hover:bg-glass-hover"
          >
            <span className="flex-1 text-[13.5px] font-semibold text-textPrimary">{t('songs-flyout-all')}</span>
            <ChevronRight size={17} className="text-textMuted" aria-hidden="true" />
          </button>
        </>
      )}
    </>
  );
}

// The last answer, so a popover opened again shows at once (the player's
// overlay row, and this with it, unmounts while the overlay is hidden).
let lastPage: { rows: SongRow[]; total: number | null } | null = null;
const FIRST_WAIT_MS = 250;

export interface SongsFlyoutProps {
  placement: Placement | null;
  /** A press on it is not outside. */
  arrowRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  onIdentify: () => void;
  supported: boolean;
  refusal: string;
}

export function SongsFlyout({ placement, arrowRef, onClose, onIdentify, supported, refusal }: SongsFlyoutProps) {
  const t = useT();
  const open = placement !== null;
  const flyoutRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(lastPage);
  const [waited, setWaited] = useState(false);
  const listening = useSyncExternalStore(subscribeListening, getListening, noListening);
  const version = useSyncExternalStore(subscribeTheme, themeVersion, serverVersion);
  const fullscreen = useAppStore((s) => s.isPlayerFullscreen);
  const pressedInside = useOutsidePress(open, [flyoutRef, arrowRef], onClose);

  // Heard first, then asked, so a change between the two is not missed.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    let ticket = 0;
    const load = () => {
      const mine = ++ticket;
      fetchSongPage('', 0, RECENT)
        .then((answer) => {
          if (!alive || mine !== ticket) return;
          lastPage = { rows: answer.rows.slice(0, RECENT), total: answer.total };
          setPage(lastPage);
        })
        .catch((e: unknown) => {
          Logger.warn('[Songs] recent songs failed:', e);
          if (alive && mine === ticket) setPage((was) => was ?? { rows: [], total: null });
        });
    };
    const unlisten = onSongHistoryChanged(() => load());
    void unlisten.then(() => alive && load()).catch(() => alive && load());
    const wait = setTimeout(() => alive && setWaited(true), FIRST_WAIT_MS);
    return () => {
      alive = false;
      clearTimeout(wait);
      void unlisten.then((stop) => stop()).catch(() => {});
    };
  }, [open]);

  // Focus stays on the arrow, so the window hears Escape first and the same press leaves full screen alone.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    const onHidden = () => {
      if (isWindowHidden()) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onClose);
    window.addEventListener('resize', onClose);
    const stopVisibility = onWindowVisibility(onHidden);
    const stopStore = useAppStore.subscribe((s, was) => {
      if (s.isPlayerFullscreen !== was.isPlayerFullscreen) onClose();
    });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('resize', onClose);
      stopVisibility();
      stopStore();
    };
  }, [open, onClose]);

  const tintFor = useCallback(
    (row: SongRow) => {
      void version;
      return rowTint(row.tint, readSurface('flyout'));
    },
    [version],
  );

  if (typeof document === 'undefined') return null;
  const shown = !!placement && (!!page || waited);
  const choose = (then: () => void) => {
    onClose();
    then();
  };
  return createPortal(
    <AnimatePresence>
      {shown && (
        <motion.div
          key="songs-flyout"
          ref={flyoutRef}
          {...{ [SONGS_FLYOUT_ATTR]: '' }}
          role="dialog"
          aria-label={t('songs-panel-title')}
          onPointerDownCapture={pressedInside}
          // The player's own right-click menu stays shut.
          onContextMenu={(e) => e.stopPropagation()}
          className="glass-flyout no-live-blur fixed flex flex-col overflow-hidden !rounded-2xl !p-0 text-left"
          style={{
            top: placement.top,
            left: placement.left,
            width: placement.width,
            maxHeight: placement.maxHeight,
            zIndex: flyoutZIndex(fullscreen),
            transformOrigin: 'top right',
          }}
          initial={{ opacity: 0, scale: 0.96, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.18, ease: EASE } }}
          exit={{ opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.12, ease: EASE } }}
        >
          <SongsFlyoutBody
            recent={page?.rows ?? []}
            total={page ? page.total : null}
            supported={supported}
            refusal={refusal}
            listening={listening !== null}
            tintFor={tintFor}
            onIdentify={() => choose(onIdentify)}
            onOpenSong={(key) => choose(() => openSongs(key))}
            onOpenAll={() => choose(() => openSongs())}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export interface SongsSplitButtonProps {
  onIdentify: () => void;
  supported: boolean;
  refusal: string;
}

export function SongsSplitButton({ onIdentify, supported, refusal }: SongsSplitButtonProps) {
  const t = useT();
  const listening = useSyncExternalStore(subscribeListening, getListening, noListening);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setPlacement(null), []);
  // Placed as it opens; anything that would move it (a resize, a full-screen
  // toggle) closes it instead.
  const toggle = () => {
    const rect = splitRef.current?.getBoundingClientRect();
    setPlacement(placement || !rect ? null : placeFlyout(rect, { w: window.innerWidth, h: window.innerHeight }));
  };

  const capturing = listening?.phase === 'listening';
  const finding = listening?.phase === 'finding';
  const noteLabel = !supported
    ? refusal
    : capturing
      ? t('songs-flyout-stop-listening')
      : finding
        ? t('songs-flyout-looking-up')
        : t('songs-flyout-identify-song');
  const open = placement !== null;
  const noteKey = capturing ? `bars-${listening.id}` : finding ? 'finding' : 'note';

  return (
    <div ref={splitRef} className="flex items-stretch chrome-glaze chrome-glaze--control chrome-glaze--frosted">
      <Tooltip content={noteLabel} side="bottom">
        <button
          type="button"
          aria-label={supported ? noteLabel : t('songs-flyout-identify-song')}
          onClick={capturing ? cancelListening : onIdentify}
          disabled={!supported || finding}
          className={`group flex aspect-square items-center justify-center p-2 ${finding ? 'cursor-wait' : ''} ${!supported ? 'cursor-default opacity-40' : ''}`}
        >
          <span className="relative block h-4 w-4">
            <AnimatePresence initial={false}>
              <motion.span
                key={noteKey}
                className="absolute inset-0 flex items-center justify-center"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15, ease: EASE }}
              >
                {capturing ? (
                  <ListeningBars small className="text-white" />
                ) : finding ? (
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                ) : (
                  <Music className="h-4 w-4 text-white transition-colors duration-200 group-hover:text-accent" />
                )}
              </motion.span>
            </AnimatePresence>
          </span>
        </button>
      </Tooltip>
      <Tooltip content={t('songs-panel-title')} side="bottom" disabled={open}>
        <button
          ref={arrowRef}
          type="button"
          aria-label={t('songs-panel-title')}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={toggle}
          className="flex w-5 items-center justify-center border-l border-white/[0.14] pr-0.5 text-white/70 transition-colors duration-200 hover:text-white"
        >
          <ChevronDown
            size={14}
            strokeWidth={2.4}
            className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </Tooltip>
      <SongsFlyout
        placement={placement}
        arrowRef={arrowRef}
        onClose={close}
        onIdentify={onIdentify}
        supported={supported}
        refusal={refusal}
      />
    </div>
  );
}
