import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Funnel, Translate, X } from 'phosphor-react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { normalizeAutoTranslateKey } from '../../utils/chatTranslation';
import {
  LOCAL_VIEW_LABEL,
  useActiveLocalViews,
  useLocalChatViewStore,
  type RustLocalView,
} from '../../stores/localChatViewStore';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useTooltipStore } from '../../stores/TooltipStore';
import { Tooltip } from '../ui/Tooltip';

const POPOVER_WIDTH = 248;

const PRIMARY_PRESETS: readonly { view: RustLocalView; label: string; shortLabel: string }[] = [
  { view: 'mod', label: 'Mods only', shortLabel: 'Mods' },
  { view: 'sub', label: 'Subs only', shortLabel: 'Subs' },
  { view: 'nobots', label: 'Hide bots', shortLabel: 'No bots' },
  { view: 'nocmds', label: 'Hide commands', shortLabel: 'No cmds' },
];

export interface ChatFilterPopoverProps {
  channelKey: string | null;
  autoTranslateKey?: string | null;
  surfaceId?: string | null;
  filterId: string | null;
  onFilterIdChange?: (id: string | null) => void;
  variant?: 'header' | 'bar';
}

interface PopoverCoords {
  top: number;
  left: number;
}

function computeCoords(el: HTMLElement | null): PopoverCoords {
  if (!el) return { top: 48, left: 8 };
  const r = el.getBoundingClientRect();
  const left = Math.max(8, Math.min(r.right - POPOVER_WIDTH, window.innerWidth - POPOVER_WIDTH - 8));
  const top = Math.min(Math.round(r.bottom + 6), Math.max(8, window.innerHeight - 280));
  return { top, left: Math.round(left) };
}

export default function ChatFilterPopover({
  channelKey,
  autoTranslateKey,
  surfaceId,
  filterId,
  onFilterIdChange,
  variant = 'header',
}: ChatFilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords>({ top: 48, left: 8 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const activeViews = useActiveLocalViews(channelKey, surfaceId);
  const toggleView = useLocalChatViewStore((s) => s.toggleView);
  const clearViews = useLocalChatViewStore((s) => s.clearViews);

  const savedFiltersRaw = useAppStore((s) => s.settings.chat_query?.filters);
  const globalHideBots = useAppStore((s) => s.settings.chat_filters?.hide_bots === true);
  const globalHideCommands = useAppStore((s) => s.settings.chat_filters?.hide_commands === true);
  const chatTranslation = useAppStore((s) => s.settings.chat_translation);
  const resolvedAutoKey = normalizeAutoTranslateKey(autoTranslateKey ?? channelKey);
  const globalAutoTranslate = chatTranslation?.auto_translate_global === true;
  const channelAutoTranslate =
    resolvedAutoKey !== null &&
    (chatTranslation?.auto_translate_channels ?? []).some(
      (ch) => normalizeAutoTranslateKey(ch) === resolvedAutoKey,
    );
  const autoTranslateChecked = globalAutoTranslate || channelAutoTranslate;

  const savedFilters = useMemo(
    () => (savedFiltersRaw ?? []).filter((f) => f.enabled && f.expr.trim().length > 0),
    [savedFiltersRaw],
  );

  const activePresets = useMemo(
    () => activeViews.filter((v): v is RustLocalView => v !== 'r9k'),
    [activeViews],
  );

  const activeSavedFilter = useMemo(
    () => (filterId ? savedFilters.find((f) => f.id === filterId) ?? null : null),
    [filterId, savedFilters],
  );

  const activeCount = activePresets.length + (activeSavedFilter ? 1 : 0);

  const activeLabel = useMemo(() => {
    if (activeCount === 0) return null;
    if (activeCount > 1) return `${activeCount} filters`;
    if (activeSavedFilter) return activeSavedFilter.name || activeSavedFilter.expr;
    const only = activePresets[0];
    const preset = PRIMARY_PRESETS.find((p) => p.view === only);
    return preset ? preset.shortLabel : LOCAL_VIEW_LABEL[only];
  }, [activeCount, activeSavedFilter, activePresets]);

  const close = useCallback(() => setOpen(false), []);
  const markInside = useOutsidePress(open, [triggerRef, popoverRef], close);

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      const el = popoverRef.current;
      if (el && !el.contains(document.activeElement)) {
        el.focus();
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        queueMicrotask(() => triggerRef.current?.focus());
      }
    };
    const updateCoords = () => {
      const next = computeCoords(triggerRef.current);
      setCoords((prev) => (prev.top === next.top && prev.left === next.left ? prev : next));
    };
    const onScroll = (e: Event) => {
      const target = e.target;
      const trigger = triggerRef.current;
      if (
        target !== document &&
        target !== window &&
        target instanceof Node &&
        (!trigger || !target.contains(trigger))
      ) {
        return;
      }
      updateCoords();
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const handleToggleOpen = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!open) {
      useTooltipStore.getState().hideTooltip();
      setCoords(computeCoords(e.currentTarget));
    }
    setOpen((prev) => !prev);
  };

  const handleTogglePreset = (view: RustLocalView) => {
    if (!channelKey) return;
    toggleView(channelKey, view, surfaceId);
  };

  const handleReset = () => {
    if (channelKey) clearViews(channelKey, surfaceId);
    onFilterIdChange?.(null);
  };

  const handleToggleAutoTranslate = () => {
    if (!resolvedAutoKey || globalAutoTranslate) return;
    void invoke('toggle_channel_auto_translate', {
      channel: resolvedAutoKey,
      enabled: !channelAutoTranslate,
    }).catch(() => {
      useAppStore.getState().addToast('Could not update auto-translate setting', 'error');
    });
  };

  const asciiActive = activePresets.includes('ascii');
  const isTriggerActive = activeCount > 0 || channelAutoTranslate;
  const tooltipLabel =
    activeCount > 0
      ? `Chat filters (${activeCount} active)`
      : channelAutoTranslate
        ? 'Filter chat (auto-translate on)'
        : 'Filter chat';

  const triggerButton = (
    <Tooltip content={tooltipLabel} side="bottom" disabled={open} suppressPointerFocus>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleOpen}
        aria-label="Filter chat"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={
          variant === 'header'
            ? `chat-header-pill inline-flex items-center gap-1.5 !px-2 transition-colors ${
                isTriggerActive || open ? 'text-accent-on-surface' : 'text-textSecondary hover:text-textPrimary'
              }`
            : `inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors ${
                isTriggerActive || open
                  ? 'border-accent/40 bg-accent/10 text-accent-on-surface'
                  : 'border-borderSubtle bg-surface/50 text-textSecondary hover:bg-textPrimary/[0.06] hover:text-textPrimary'
              }`
        }
      >
        <Funnel size={11} weight={isTriggerActive ? 'fill' : 'bold'} aria-hidden />
        {activeLabel && (
          <span className="dropdown-label max-w-[108px] truncate text-[11px] font-medium">
            {activeLabel}
          </span>
        )}
      </button>
    </Tooltip>
  );

  return (
    <>
      {variant === 'header' ? (
        <div className="chrome-glaze chrome-glaze--flat chat-header-capsule chat-header-filter pointer-events-auto">
          {triggerButton}
        </div>
      ) : (
        triggerButton
      )}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label="Chat filters"
                tabIndex={-1}
                data-sn-owns-keys=""
                onPointerDownCapture={markInside}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: POPOVER_WIDTH,
                  zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
                }}
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="glass-flyout rounded-xl border border-borderSubtle p-1.5 shadow-xl outline-none"
              >
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                    Quick filters
                  </span>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close filters"
                    className="grid h-5 w-5 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                  >
                    <X size={11} weight="bold" aria-hidden />
                  </button>
                </div>

                <div className="flex flex-col gap-0.5 py-0.5">
                  {PRIMARY_PRESETS.map((preset) => {
                    const forcedGlobal =
                      (preset.view === 'nobots' && globalHideBots) ||
                      (preset.view === 'nocmds' && globalHideCommands);
                    const checked = forcedGlobal || activePresets.includes(preset.view);
                    return (
                      <button
                        key={preset.view}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        disabled={forcedGlobal || !channelKey}
                        onClick={() => handleTogglePreset(preset.view)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                          forcedGlobal
                            ? 'cursor-not-allowed opacity-75'
                            : 'hover:bg-textPrimary/[0.06]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              checked
                                ? 'border-accent bg-accent text-white'
                                : 'border-textMuted/55 bg-textPrimary/[0.04] text-transparent [html[data-theme-tone=light]_&]:border-textSecondary/50'
                            }`}
                          >
                            <Check size={10} weight="bold" aria-hidden />
                          </span>
                          <span className="truncate text-textPrimary">{preset.label}</span>
                        </span>
                        {forcedGlobal && (
                          <span className="shrink-0 rounded-full border border-borderSubtle bg-textPrimary/[0.06] px-1.5 py-0.5 text-[9.5px] font-medium text-textSecondary">
                            On globally
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {asciiActive && (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked
                      onClick={() => handleTogglePreset('ascii')}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-textPrimary/[0.06]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-accent bg-accent text-white">
                          <Check size={10} weight="bold" aria-hidden />
                        </span>
                        <span className="truncate text-textPrimary">ASCII only</span>
                      </span>
                      <span className="shrink-0 text-[10px] text-textMuted">/localascii</span>
                    </button>
                  )}
                </div>

                {savedFilters.length > 0 && onFilterIdChange && (
                  <div className="mt-1 border-t border-borderSubtle pt-1.5">
                    <div className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                      Saved filters
                    </div>
                    <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto custom-scrollbar">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!filterId}
                        onClick={() => onFilterIdChange(null)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-textPrimary/[0.06]"
                      >
                        <span className={!filterId ? 'font-medium text-accent-on-surface' : 'text-textPrimary'}>
                          All messages
                        </span>
                        {!filterId && <Check size={12} weight="bold" className="text-accent-on-surface" aria-hidden />}
                      </button>
                      {savedFilters.map((f) => {
                        const selected = filterId === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => onFilterIdChange(f.id)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-textPrimary/[0.06]"
                          >
                            <span
                              className={`truncate ${selected ? 'font-medium text-accent-on-surface' : 'text-textPrimary'}`}
                            >
                              {f.name || f.expr}
                            </span>
                            {selected && (
                              <Check size={12} weight="bold" className="shrink-0 text-accent-on-surface" aria-hidden />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-1 border-t border-borderSubtle pt-1.5">
                  <div className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                    Translation
                  </div>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={autoTranslateChecked}
                    disabled={globalAutoTranslate || !resolvedAutoKey}
                    onClick={handleToggleAutoTranslate}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                      globalAutoTranslate || !resolvedAutoKey
                        ? 'cursor-not-allowed opacity-75'
                        : 'hover:bg-textPrimary/[0.06]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          autoTranslateChecked
                            ? 'border-accent bg-accent text-white'
                            : 'border-textMuted/55 bg-textPrimary/[0.04] text-transparent [html[data-theme-tone=light]_&]:border-textSecondary/50'
                        }`}
                      >
                        <Check size={10} weight="bold" aria-hidden />
                      </span>
                      <Translate size={12} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
                      <span className="truncate text-textPrimary">Auto-translate this chat</span>
                    </span>
                    {globalAutoTranslate && (
                      <span className="shrink-0 rounded-full border border-borderSubtle bg-textPrimary/[0.06] px-1.5 py-0.5 text-[9.5px] font-medium text-textSecondary">
                        On globally
                      </span>
                    )}
                  </button>
                </div>

                {activeCount > 0 && (
                  <div className="mt-1 border-t border-borderSubtle pt-1.5">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="flex w-full items-center justify-center rounded-lg px-2 py-1.5 text-xs font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
                    >
                      Reset filters
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
