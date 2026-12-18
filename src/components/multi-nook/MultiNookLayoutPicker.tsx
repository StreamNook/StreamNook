// The MultiNook toolbar's layout menu: pick how the streams are arranged by
// looking at it. Each choice is a small picture drawn by the real layout
// engine with the streams actually in the grid, so the preview is the layout
// you get, and it follows the size slider as it moves. The choice is a setting
// Rust keeps (settings.multi_nook_layout); the store's setLayout saves it.
//
// Sliced: slices side by side that each carry their own chat. Not offered on a
// handheld, where a chat under every stream starved the video players.
//
// The body is the menu glass (`glass-flyout`); the choices are the glazed
// capsules, the chosen one filled with the accent. Both go solid at 0%
// Glassiness.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Columns3, LayoutGrid, PanelBottom, PanelRight, PictureInPicture2 } from 'lucide-react';
import { IS_MOBILE } from '../../utils/platform';
import { Tooltip } from '../ui/Tooltip';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useTooltipStore } from '../../stores/TooltipStore';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { useAppStore } from '../../stores/AppStore';
import { isGridVisible, usemultiNookStore } from '../../stores/multiNookStore';
import { DEFAULT_MULTI_NOOK_LAYOUT, type MultiNookLayoutMode } from '../../types';
import { nookLayout } from './nookLayout';
import { useTuckHold } from './tuckReveal';
import { Toggle } from '../ui/Toggle';
import { useT } from '../../i18n';
import { patchSettings } from '../../utils/settingsBroadcast';
import { Logger } from '../../utils/logger';

async function setTuckBars(on: boolean) {
  useAppStore.setState((s) => ({ settings: { ...s.settings, multi_nook_tuck_bars: on } }));
  try {
    await patchSettings({ multi_nook_tuck_bars: on });
  } catch (e) {
    Logger.error('Failed to save multi_nook_tuck_bars', e);
    useAppStore.setState((s) => ({ settings: { ...s.settings, multi_nook_tuck_bars: !on } }));
  }
}

const MODES: Array<{ mode: MultiNookLayoutMode; labelKey: string; detailKey: string; Icon: typeof LayoutGrid }> = [
  { mode: 'grid', labelKey: 'multi-nook-layout-picker-mode-grid', detailKey: 'multi-nook-layout-picker-mode-grid-detail', Icon: LayoutGrid },
  { mode: 'main_row', labelKey: 'multi-nook-layout-picker-mode-main-row', detailKey: 'multi-nook-layout-picker-mode-main-row-detail', Icon: PanelBottom },
  { mode: 'main_column', labelKey: 'multi-nook-layout-picker-mode-main-column', detailKey: 'multi-nook-layout-picker-mode-main-column-detail', Icon: PanelRight },
  { mode: 'sliced', labelKey: 'multi-nook-layout-picker-mode-sliced', detailKey: 'multi-nook-layout-picker-mode-sliced-detail', Icon: Columns3 },
  { mode: 'pip', labelKey: 'multi-nook-layout-picker-mode-pip', detailKey: 'multi-nook-layout-picker-mode-pip-detail', Icon: PictureInPicture2 },
];

const OFFERED_MODES = MODES.filter((m) => !(IS_MOBILE && m.mode === 'sliced'));

const CAPS: Array<{ value: number | null; labelKey?: string; label?: string }> = [
  { value: null, labelKey: 'multi-nook-layout-picker-cap-same' },
  { value: 720, label: '720p' },
  { value: 480, label: '480p' },
  { value: 360, label: '360p' },
];

const PREVIEW_W = 72;
const PREVIEW_H = 41;

interface PreviewBox {
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
  ring?: boolean;
}

function slicePreview(count: number): PreviewBox[] {
  const n = Math.min(count, 4);
  const gap = 3;
  const w = (PREVIEW_W - (n - 1) * gap) / n;
  const videoH = Math.round(w / (16 / 9));
  return Array.from({ length: n }, (_, i) => {
    const x = i * (w + gap);
    return [
      { x, y: 0, w, h: videoH, opacity: 0.6 },
      { x, y: videoH + 2, w, h: PREVIEW_H - videoH - 2, opacity: 0.25 },
    ];
  }).flat();
}

function pipPreview(count: number): PreviewBox[] {
  const overlays = Math.min(3, Math.max(1, count - 1));
  const ow = 20;
  const oh = 11;
  const pad = 3;
  const gap = 2;
  const positions = [
    { x: PREVIEW_W - pad - ow, y: PREVIEW_H - pad - oh },
    { x: PREVIEW_W - pad - ow, y: PREVIEW_H - pad - oh - gap - oh },
    { x: PREVIEW_W - pad - ow - gap - ow, y: PREVIEW_H - pad - oh },
  ];
  return [
    { x: 0, y: 0, w: PREVIEW_W, h: PREVIEW_H, opacity: 0.35 },
    ...positions.slice(0, overlays).map((pos) => ({
      x: pos.x,
      y: pos.y,
      w: ow,
      h: oh,
      opacity: 0.9,
      ring: true,
    })),
  ];
}

function LayoutPreview({ mode, count, share }: { mode: MultiNookLayoutMode; count: number; share: number }) {
  const boxes: PreviewBox[] =
    mode === 'sliced'
      ? slicePreview(count)
      : mode === 'pip'
        ? pipPreview(count)
        : nookLayout(PREVIEW_W, PREVIEW_H, count, mode, share, 3).map((p) => ({
            x: p.x,
            y: p.y,
            w: p.w,
            h: p.h,
            opacity: p.main ? 0.85 : 0.4,
          }));
  return (
    <span className="relative block" style={{ width: PREVIEW_W, height: PREVIEW_H }} aria-hidden>
      {boxes.map((b, i) => (
        <span
          key={i}
          className={`pointer-events-none absolute rounded-[3px] bg-current ${b.ring ? 'ring-1 ring-black/40' : ''}`}
          style={{ left: b.x, top: b.y, width: b.w, height: b.h, opacity: b.opacity }}
        />
      ))}
    </span>
  );
}

/** `labelled`: a named button for the strip along the bottom of a handheld,
 *  whose menu opens upwards. */
export default function MultiNookLayoutPicker({ labelled = false }: { labelled?: boolean }) {
  const layout = useAppStore((s) => s.settings.multi_nook_layout) ?? DEFAULT_MULTI_NOOK_LAYOUT;
  const visibleCount = usemultiNookStore((s) => s.slots.filter(isGridVisible).length);
  const draftShare = usemultiNookStore((s) => s.draftShare);
  const { setLayout, setDraftShare, resetLayoutSizing } = usemultiNookStore.getState();
  const [isOpen, setIsOpen] = useState(false);
  useTuckHold(isOpen);
  const t = useT();
  const tuckBars = useAppStore((s) => s.settings.multi_nook_tuck_bars === true);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hasPlacedRef = useRef(false);
  const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null);
  const close = useCallback(() => setIsOpen(false), []);
  const markInside = useOutsidePress(isOpen, [containerRef, menuRef], close);

  const share = draftShare ?? layout.strip_share;
  const hasStripShare = layout.mode === 'main_row' || layout.mode === 'main_column';
  const hasSmallQualityCap = hasStripShare || layout.mode === 'pip';
  const hasCustomSizing =
    layout.mode === 'main_row' || layout.mode === 'main_column'
      ? Math.abs(layout.strip_share - 0.25) > 0.005
      : layout.mode === 'grid'
        ? !!(layout.col_weights?.length || layout.row_weights?.length)
        : layout.mode === 'sliced'
          ? !!(layout.col_weights?.length || layout.row_weights?.length || layout.slice_video_share != null)
          : layout.mode === 'pip'
            ? !!(layout.pip_rects && Object.keys(layout.pip_rects).length > 0)
            : false;
  const previewCount = Math.min(9, Math.max(4, visibleCount));
  const Current = MODES.find((m) => m.mode === layout.mode)?.Icon ?? LayoutGrid;

  // A drag re-lays the grid live through the store's draft; the setting is
  // saved once, when the slider is let go.
  const commitShare = () => {
    const d = usemultiNookStore.getState().draftShare;
    if (d === null) return;
    void setLayout({ strip_share: d }).finally(() => setDraftShare(null));
  };

  // The menu hangs from the button but renders at the document root. Inside
  // the toolbar it would sit in the cluster's own backdrop blur, and a blur
  // nested in another blur only sees the cluster, never the video under it,
  // so the stream came through the menu unfrosted.
  useLayoutEffect(() => {
    if (!isOpen) {
      hasPlacedRef.current = false;
      setMenuPos(null);
      return;
    }
    const place = () => {
      const r = containerRef.current?.getBoundingClientRect();
      if (r) {
        hasPlacedRef.current = true;
        const menuW = Math.min(552, window.innerWidth - 24);
        const maxLeft = Math.max(12, window.innerWidth - menuW - 12);
        if (labelled) {
          // Opens upwards from the bottom strip, kept inside the right edge.
          const left = Math.max(12, Math.min(r.left, maxLeft));
          setMenuPos({ bottom: window.innerHeight - r.top + 8, left });
        } else {
          const desiredRight = Math.max(12, window.innerWidth - r.right);
          setMenuPos({ top: r.bottom + 8, right: Math.min(desiredRight, maxLeft) });
        }
      }
    };
    if (!hasPlacedRef.current) place();
    const frame = requestAnimationFrame(place);
    const settleTimer = window.setTimeout(place, 220);
    window.addEventListener('resize', place);
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === 'transform') place();
    };
    window.addEventListener('transitionend', onTransitionEnd, true);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', place);
      window.removeEventListener('transitionend', onTransitionEnd, true);
    };
  }, [isOpen, labelled, tuckBars, layout.mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, close]);

  return (
    <div ref={containerRef} className="relative">
      {/* Off while the menu is open: the tip would sit on the menu's header. */}
      <Tooltip content={t('multi-nook-layout-picker-layout')} delay={200} side="bottom" disabled={isOpen} suppressPointerFocus>
        <button
          onClick={() => {
            if (!isOpen) useTooltipStore.getState().hideTooltip();
            setIsOpen((o) => !o);
          }}
          aria-pressed={isOpen}
          aria-label={t('multi-nook-layout-picker-layout')}
          aria-haspopup="dialog"
          data-nook-popup
          className={
            labelled
              ? `flex h-9 items-center gap-2 rounded-full border border-borderSubtle bg-[#141418] px-4 text-[13px] font-semibold ${isOpen ? 'text-accent' : ''}`
              : `titlebar-icon-btn ${isOpen ? 'is-active !text-accent' : layout.mode !== 'grid' ? '!text-accent' : 'hover:!text-accent'}`
          }
        >
          <Current size={16} />
          {labelled && t('multi-nook-layout-picker-layout')}
        </button>
      </Tooltip>

      {isOpen && menuPos && createPortal(
        // glass-flyout, not sn-popover: this opens over live video, where the
        // chat popover's half-clear tint lets moving streams wash out the menu.
        // The flyout keeps a near-opaque base at every Glassiness setting and
        // still frosts what is behind it.
        <div
          ref={menuRef}
          role="dialog"
          aria-label={t('multi-nook-layout-picker-layout')}
          data-sn-owns-keys=""
          data-tuck-slide=""
          onPointerDownCapture={markInside}
          className="glass-flyout w-[34.5rem] max-w-[calc(100vw-24px)] max-h-[calc(100vh-80px)] overflow-y-auto custom-scrollbar !p-3"
          style={{
            position: 'fixed',
            ...menuPos,
            maxHeight: 'calc(100vh - 80px)',
            overflowY: 'auto',
            zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
          }}
        >
          <div className="mb-2.5 flex items-baseline justify-between gap-3">
            <p className="text-[13px] font-semibold text-textPrimary">{t('multi-nook-layout-picker-layout')}</p>
            <div className="flex items-baseline gap-3">
              {hasCustomSizing && (
                <button
                  type="button"
                  onClick={() => void resetLayoutSizing()}
                  className="text-[12px] font-medium text-accent hover:underline underline-offset-2"
                >
                  {t('multi-nook-layout-picker-reset-sizes')}
                </button>
              )}
              <span className="text-[12px] text-textMuted">
                {t('multi-nook-layout-picker-stream-count', { count: visibleCount })}
              </span>
            </div>
          </div>

          <div className={`grid gap-2 ${IS_MOBILE ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-5'}`} role="radiogroup" aria-label={t('multi-nook-layout-picker-layout')}>
            {OFFERED_MODES.map(({ mode, labelKey, detailKey }) => {
              const on = layout.mode === mode;
              const label = t(labelKey);
              const detail = t(detailKey);
              return (
                <Tooltip key={mode} content={detail}>
                  <button
                    role="radio"
                    aria-checked={on}
                    aria-label={t('multi-nook-layout-picker-mode-aria', { label, detail })}
                    onClick={() => void setLayout({ mode })}
                    className={`flex flex-col items-center gap-2 whitespace-nowrap !rounded-xl px-1.5 pb-2.5 pt-2.5 ${
                      on ? `${ACCENT_BUTTON} !text-[12px]` : `${GLAZE_PILL} text-[12px]`
                    }`}
                    style={on ? ACCENT_FILL : undefined}
                  >
                    <span className={on ? 'text-white' : 'text-textMuted'}>
                      <LayoutPreview mode={mode} count={previewCount} share={share} />
                    </span>
                    {label}
                  </button>
                </Tooltip>
              );
            })}
          </div>

          {layout.mode === 'sliced' && (
            <div className="mt-3 flex items-start justify-between gap-4 border-t border-white/[0.06] pt-3">
              <div className="min-w-0">
                <label htmlFor="nook-tuck-bars" className="text-xs font-medium text-textPrimary">
                  {t('multinook-tuck-label')}
                </label>
                <p className="mt-1 text-[12px] leading-[18px] text-textMuted">{t('multinook-tuck-detail')}</p>
              </div>
              <Toggle id="nook-tuck-bars" enabled={tuckBars} onChange={() => void setTuckBars(!tuckBars)} />
            </div>
          )}

          {hasSmallQualityCap && (
            <div className="mt-3 space-y-3.5 border-t border-white/[0.06] pt-3">
              {hasStripShare && (
                <div>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="nook-strip-share" className="text-xs font-medium text-textPrimary">
                      {t('multi-nook-layout-picker-small-streams')}
                    </label>
                    <span className="text-[12px] tabular-nums text-textMuted">
                      {t('multi-nook-layout-picker-space-percent', { percent: Math.round(share * 100) })}
                    </span>
                  </div>
                  <input
                    id="nook-strip-share"
                    type="range"
                    min={15}
                    max={60}
                    step={1}
                    value={Math.round(share * 100)}
                    onChange={(e) => setDraftShare(Number(e.target.value) / 100)}
                    onPointerUp={commitShare}
                    onKeyUp={commitShare}
                    onBlur={commitShare}
                    className="mt-2 w-full cursor-pointer accent-accent"
                  />
                  <div className="mt-0.5 flex justify-between text-[11px] text-textMuted">
                    <span>{t('multi-nook-layout-picker-smaller')}</span>
                    <span>{t('multi-nook-layout-picker-larger')}</span>
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-textPrimary">{t('multi-nook-layout-picker-small-play-at')}</p>
                <div className="mt-2 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={t('multi-nook-layout-picker-small-play-at')}>
                  {CAPS.map(({ value, labelKey, label }) => {
                    const on = layout.small_quality_cap === value;
                    const capLabel = labelKey ? t(labelKey) : label;
                    return (
                      <button
                        key={value ?? 'same'}
                        role="radio"
                        aria-checked={on}
                        onClick={() => void setLayout({ small_quality_cap: value })}
                        className={`py-1.5 ${
                          on ? `${ACCENT_BUTTON} !text-[12px]` : `${GLAZE_PILL} text-[12px]`
                        }`}
                        style={on ? ACCENT_FILL : undefined}
                      >
                        {capLabel}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[12px] leading-[18px] text-textMuted">
                  {layout.small_quality_cap
                    ? t('multi-nook-layout-picker-cap-hint-on')
                    : t('multi-nook-layout-picker-cap-hint-off')}
                </p>
              </div>
            </div>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
