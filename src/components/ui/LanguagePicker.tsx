import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useLocale, useT } from '../../i18n';
import { setAppLanguage } from '../../i18n/setAppLanguage';
import { IS_MOBILE } from '../../utils/platform';
import { Tooltip } from './Tooltip';

export interface LanguagePickerProps {
  variant: 'compact' | 'select';
  align?: 'left' | 'right';
  closeSignal?: number | string;
  className?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
  openUp: boolean;
}

const VIEWPORT_MARGIN = 8;
const MENU_GAP = 6;

export const LanguagePicker = ({
  variant,
  align = 'right',
  closeSignal,
  className = '',
}: LanguagePickerProps) => {
  const { locale, requested, detected, available } = useLocale();
  const t = useT();

  const [isOpen, setIsOpen] = useState(false);
  const [prevCloseSignal, setPrevCloseSignal] = useState(closeSignal);
  if (closeSignal !== prevCloseSignal) {
    setPrevCloseSignal(closeSignal);
    if (isOpen) setIsOpen(false);
  }

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<MenuPosition | null>(null);

  const activeEntry = available.find((l) => l.code === locale) ?? available[0];
  const detectedEntry = available.find((l) => l.code === detected) ?? available[0];

  const triggerText =
    variant === 'compact' && IS_MOBILE
      ? activeEntry?.short_code ?? 'EN'
      : activeEntry?.native_name ?? 'English';

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuEl = menuRef.current;
    const measuredWidth = menuEl ? menuEl.offsetWidth : Math.max(rect.width, 210);
    const measuredHeight = menuEl ? menuEl.offsetHeight : 280;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxWidth = Math.max(140, vw - VIEWPORT_MARGIN * 2);
    const width = Math.min(measuredWidth, maxWidth);

    const rawLeft = align === 'left' ? rect.left : rect.right - width;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rawLeft, vw - width - VIEWPORT_MARGIN));

    const spaceBelow = vh - rect.bottom - MENU_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN;
    const openUp = spaceBelow < measuredHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.min(320, Math.max(120, Math.floor(openUp ? spaceAbove : spaceBelow)));
    const effectiveHeight = Math.min(measuredHeight, maxHeight);
    const top = openUp
      ? Math.max(VIEWPORT_MARGIN, rect.top - MENU_GAP - effectiveHeight)
      : Math.min(vh - VIEWPORT_MARGIN - 40, rect.bottom + MENU_GAP);

    setPos({ top, left, minWidth: Math.max(rect.width, 200), maxHeight, openUp });
  }, [align]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    reposition();
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      reposition();
    };
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [isOpen, reposition]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        (triggerRef.current && target && triggerRef.current.contains(target)) ||
        (menuRef.current && target && menuRef.current.contains(target))
      ) {
        return;
      }
      setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen]);

  const handleSelect = (code: string | null) => {
    setIsOpen(false);
    void setAppLanguage(code);
  };

  const triggerButton = (
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-label={t('lang-picker-aria')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => setIsOpen((open) => !open)}
      className={
        variant === 'compact'
          ? `glass-input !rounded-full outline-none text-xs font-medium text-textPrimary transition-colors px-2.5 py-1.5 flex items-center gap-1.5 cursor-pointer hover:bg-textPrimary/[0.06] ${isOpen ? 'ring-1 ring-accent bg-textPrimary/[0.08]' : ''} ${className}`
          : `glass-input !rounded-lg outline-none text-sm text-textPrimary font-medium transition-colors px-3 py-1.5 flex items-center justify-between gap-2.5 min-w-[150px] max-w-full cursor-pointer hover:bg-textPrimary/[0.06] ${isOpen ? 'ring-1 ring-accent bg-textPrimary/[0.08]' : ''} ${className}`
      }
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Globe size={variant === 'compact' ? 13 : 14} className="shrink-0 text-textSecondary" />
        <span className="truncate">{triggerText}</span>
      </span>
      <ChevronDown
        size={variant === 'compact' ? 12 : 14}
        className={`shrink-0 text-textSecondary transition-transform duration-200 ${isOpen ? '-rotate-180 text-accent' : ''}`}
      />
    </button>
  );

  const followLabel = detectedEntry
    ? t('lang-follow-device', { language: detectedEntry.native_name })
    : t('lang-follow-device-short');

  const menu =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={t('lang-picker-aria')}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: pos?.top ?? 0,
              left: pos?.left ?? 0,
              minWidth: pos?.minWidth ?? 200,
              maxHeight: pos?.maxHeight,
              visibility: pos ? 'visible' : 'hidden',
            }}
            className="glass-flyout z-[9999] max-w-[calc(100vw-2rem)] max-h-[min(320px,calc(100vh-2rem))] overflow-y-auto rounded-xl p-1.5"
          >
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                role="option"
                aria-selected={requested === null}
                onClick={() => handleSelect(null)}
                className={`w-full text-left rounded-lg px-2.5 py-2 text-sm text-textPrimary flex items-center justify-between gap-2 transition-colors outline-none cursor-pointer ${
                  requested === null
                    ? 'bg-textPrimary/[0.08] font-medium'
                    : 'hover:bg-textPrimary/[0.06] focus:bg-textPrimary/[0.06]'
                }`}
              >
                <span className="truncate">{followLabel}</span>
                {requested === null && <Check size={14} className="shrink-0 text-accent" />}
              </button>
              <div className="my-1 h-px bg-borderSubtle" />
              {available.map((item) => {
                const selected = requested !== null && locale === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(item.code)}
                    className={`w-full text-left rounded-lg px-2.5 py-2 text-sm text-textPrimary flex items-center justify-between gap-2 transition-colors outline-none cursor-pointer ${
                      selected
                        ? 'bg-textPrimary/[0.08] font-medium'
                        : 'hover:bg-textPrimary/[0.06] focus:bg-textPrimary/[0.06]'
                    }`}
                  >
                    <span className="truncate">{item.native_name}</span>
                    {selected && <Check size={14} className="shrink-0 text-accent" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative inline-block max-w-full text-left">
      {!IS_MOBILE && variant === 'compact' ? (
        <Tooltip content={t('lang-picker-tooltip')}>{triggerButton}</Tooltip>
      ) : (
        triggerButton
      )}
      {menu}
    </div>
  );
};
