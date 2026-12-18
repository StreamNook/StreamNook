import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookmarkSimple, Check, GearSix, Globe, SlidersHorizontal, X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { switchActiveChatProfile } from '../../stores/chatProfileStore';
import { chatProfileDisplayName, getProfilesList, summarizeChatProfile } from '../../utils/chatProfiles';
import { sectionIdFromLabel } from '../settings/sectionId';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { usePopoverTrigger, type PopoverControl } from './usePopoverTrigger';
import { useTooltipStore } from '../../stores/TooltipStore';
import { Tooltip } from '../ui/Tooltip';
import { useChatProfileControl, useManageProfiles } from './chatProfileContextStore';
import { ChatProfileIconGlyph } from './ChatProfileIconGlyph';
import { useT } from '../../i18n';

const POPOVER_WIDTH = 304;

export interface ChatProfilePopoverProps {
  /** Opened from another button, which it hangs from; it draws none of its own. */
  control?: PopoverControl;
  variant?: 'header' | 'bar';
  onManageProfiles?: () => void;
}

interface PopoverCoords {
  top: number;
  left: number;
}

function computeCoords(el: HTMLElement | null): PopoverCoords {
  if (!el) return { top: 48, left: 8 };
  const r = el.getBoundingClientRect();
  const left = Math.max(8, Math.min(r.right - POPOVER_WIDTH, window.innerWidth - POPOVER_WIDTH - 8));
  const top = Math.min(Math.round(r.bottom + 6), Math.max(8, window.innerHeight - 320));
  return { top, left: Math.round(left) };
}

export default function ChatProfilePopover({
  variant = 'header',
  control,
  onManageProfiles,
}: ChatProfilePopoverProps) {
  const t = useT();
  const [coords, setCoords] = useState<PopoverCoords>({ top: 48, left: 8 });
  const { open, setOpen, triggerRef } = usePopoverTrigger(control, (from) => setCoords(computeCoords(from)));
  const popoverRef = useRef<HTMLDivElement>(null);

  const chatProfiles = useAppStore((s) => s.settings.chat_profiles);
  const profiles = useMemo(() => getProfilesList(chatProfiles), [chatProfiles]);

  const { profile, isAuto, globalProfile, paneOverride, onPaneOverrideChange } =
    useChatProfileControl();
  const ctxManageProfiles = useManageProfiles();

  const isPerPane = typeof onPaneOverrideChange === 'function';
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

  const handleSelectFollowGlobal = () => {
    onPaneOverrideChange?.(undefined);
    setOpen(false);
  };

  const handleSelectDefault = () => {
    if (isPerPane) {
      onPaneOverrideChange?.(null);
    } else {
      void switchActiveChatProfile(null);
    }
    setOpen(false);
  };

  const handleSelectProfile = (id: string) => {
    if (isPerPane) {
      onPaneOverrideChange?.(id);
    } else {
      void switchActiveChatProfile(id);
    }
    setOpen(false);
  };

  const handleManage = () => {
    setOpen(false);
    if (onManageProfiles) {
      onManageProfiles();
      return;
    }
    if (ctxManageProfiles) {
      ctxManageProfiles();
      return;
    }
    useAppStore.getState().openSettings('Chat', sectionIdFromLabel('Chat Profiles'));
  };

  const isActive = profile !== null;
  const accentColor = profile?.color || undefined;
  const tooltipLabel = profile
    ? t(isAuto ? 'chat-profile-popover-tooltip-auto' : 'chat-profile-popover-tooltip', { name: chatProfileDisplayName(profile, t) })
    : t('chat-profile-popover-tooltip-default');

  const triggerButton = (
    <Tooltip content={tooltipLabel} side="bottom" disabled={open} suppressPointerFocus>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleOpen}
        aria-label={t('chat-profile-popover-title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={
          variant === 'header'
            ? `chat-header-pill inline-flex items-center gap-1.5 transition-colors ${
                isActive || open ? 'text-accent-on-surface' : 'text-textSecondary hover:text-textPrimary'
              }`
            : `inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors ${
                isActive || open
                  ? 'border-accent/40 bg-accent/10 text-accent-on-surface'
                  : 'border-borderSubtle bg-surface/50 text-textSecondary hover:bg-textPrimary/[0.06] hover:text-textPrimary'
              }`
        }
      >
        {profile ? (
          <ChatProfileIconGlyph
            icon={profile.icon}
            size={13}
            weight="fill"
            style={accentColor ? { color: accentColor } : undefined}
          />
        ) : (
          <BookmarkSimple size={13} weight="bold" aria-hidden />
        )}
        {profile && (
          <span className="dropdown-label max-w-[96px] truncate text-[11px] font-medium">
            {chatProfileDisplayName(profile, t)}
          </span>
        )}
        {isAuto && (
          <span
            data-chat-profile-auto-dot=""
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent animate-pulse sn-decor"
            aria-hidden
          />
        )}
      </button>
    </Tooltip>
  );

  const followGlobalSelected = isPerPane && paneOverride === undefined;
  const defaultSelected = isPerPane ? paneOverride === null : profile === null;

  return (
    <>
      {control ? null : variant === 'header' ? (
        <div className="chat-header-profile">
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
                aria-label={t('chat-profile-popover-list-label')}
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
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-textPrimary">
                    <BookmarkSimple size={15} weight="bold" className="shrink-0 text-accent-on-surface" aria-hidden />
                    {t('chat-profile-popover-title')}
                  </span>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t('chat-profile-popover-close')}
                    className="grid h-5 w-5 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                  >
                    <X size={11} weight="bold" aria-hidden />
                  </button>
                </div>

                <div
                  role="radiogroup"
                  aria-label={t('chat-profile-popover-list-label')}
                  className="custom-scrollbar flex max-h-72 flex-col gap-0.5 overflow-y-auto py-0.5"
                >
                  {isPerPane && (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={followGlobalSelected}
                      onClick={handleSelectFollowGlobal}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                        followGlobalSelected
                          ? 'bg-accent/[0.12] text-accent-on-surface'
                          : 'text-textPrimary hover:bg-textPrimary/[0.06]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Globe size={13} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {t('chat-profile-popover-follow-global', {
                              name: globalProfile ? chatProfileDisplayName(globalProfile, t) : t('common-default'),
                            })}
                          </span>
                          <span className="block truncate text-[10.5px] text-textMuted">
                            {t('chat-profile-popover-follow-global-note')}
                          </span>
                        </span>
                      </span>
                      {followGlobalSelected && <Check size={12} weight="bold" className="shrink-0" aria-hidden />}
                    </button>
                  )}

                  <button
                    type="button"
                    role="radio"
                    aria-checked={defaultSelected}
                    onClick={handleSelectDefault}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                      defaultSelected
                        ? 'bg-accent/[0.12] text-accent-on-surface'
                        : 'text-textPrimary hover:bg-textPrimary/[0.06]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <SlidersHorizontal size={13} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{t('common-default')}</span>
                        <span className="block truncate text-[10.5px] text-textMuted">
                          {t('chat-profile-popover-default-note')}
                        </span>
                      </span>
                    </span>
                    {defaultSelected && <Check size={12} weight="bold" className="shrink-0" aria-hidden />}
                  </button>

                  {profiles.map((item) => {
                    const selected = isPerPane
                      ? paneOverride === item.id
                      : profile?.id === item.id;
                    const itemAuto = selected && isAuto;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleSelectProfile(item.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                          selected
                            ? 'bg-accent/[0.12] text-accent-on-surface'
                            : 'text-textPrimary hover:bg-textPrimary/[0.06]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="relative shrink-0">
                            <ChatProfileIconGlyph
                              icon={item.icon}
                              size={13}
                              weight={selected ? 'fill' : 'bold'}
                              className={selected ? 'text-accent-on-surface' : 'text-textSecondary'}
                              style={item.color ? { color: item.color } : undefined}
                            />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate font-medium">{chatProfileDisplayName(item, t)}</span>
                              {itemAuto && (
                                <span className="rounded bg-accent/15 px-1 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-accent-on-surface">
                                  {t('chat-profile-popover-auto')}
                                </span>
                              )}
                            </span>
                            <span className="line-clamp-2 text-[10.5px] leading-snug text-textMuted">
                              {summarizeChatProfile(item, t)}
                            </span>
                          </span>
                        </span>
                        {selected && <Check size={12} weight="bold" className="shrink-0" aria-hidden />}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-1 border-t border-borderSubtle pt-1">
                  <button
                    type="button"
                    onClick={handleManage}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
                  >
                    <GearSix size={13} weight="bold" aria-hidden />
                    <span>{t('chat-profile-popover-manage')}</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
