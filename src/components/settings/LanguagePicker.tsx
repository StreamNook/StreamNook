// "Add a language": a search box over the languages chat can be translated from. It stays
// open after a pick, so several can be added in one go.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MagnifyingGlass, Plus } from 'phosphor-react';
import type { OfferedLanguage } from '../../stores/chatTranslationStore';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useT } from '../../i18n';

const WIDTH = 240;
const LIST_HEIGHT = 248;

interface LanguagePickerProps {
  /** Every language there is. Empty until it is known. */
  languages: readonly OfferedLanguage[];
  /** The ones already added, which are left out. */
  added: readonly string[];
  onPick: (language: OfferedLanguage) => void;
  /** What stands at the end of each row, such as its size. */
  detail?: (language: OfferedLanguage) => string;
}

export function LanguagePicker({ languages, added, onPick, detail }: LanguagePickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [place, setPlace] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wanted = search.trim().toLowerCase();
  const found = languages.filter((l) => !added.includes(l.code) && l.name.toLowerCase().includes(wanted));

  const move = useCallback(() => {
    const at = triggerRef.current?.getBoundingClientRect();
    if (!at) return;
    const fitsBelow = at.bottom + LIST_HEIGHT + 60 < window.innerHeight;
    const left = Math.round(Math.max(8, Math.min(at.left, window.innerWidth - WIDTH - 8)));
    setPlace(
      fitsBelow
        ? { left, top: Math.round(at.bottom + 6) }
        : { left, bottom: Math.round(window.innerHeight - at.top + 6) },
    );
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    move();
    inputRef.current?.focus({ preventScroll: true });
  }, [open, move]);

  const close = useCallback(() => {
    setOpen(false);
    setSearch('');
  }, []);
  const markInside = useOutsidePress(open, [triggerRef, panelRef], close);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const down = e.key === 'ArrowDown';
      if (down || e.key === 'ArrowUp') {
        const rows = [...(panelRef.current?.querySelectorAll<HTMLElement>('input, [data-language-option]') ?? [])];
        const now = rows.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        rows[Math.max(0, Math.min(rows.length - 1, now + (down ? 1 : -1)))]?.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
        triggerRef.current?.focus();
      }
    };
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && panelRef.current?.contains(e.target)) return;
      move();
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', move);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', move);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, close, move]);

  const pick = (language: OfferedLanguage) => {
    onPick(language);
    setSearch('');
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="glass-button inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-textPrimary"
      >
        <Plus size={11} weight="bold" aria-hidden />
        {t('language-picker-add')}
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-label={t('language-picker-add')}
              data-sn-owns-keys=""
              onPointerDownCapture={markInside}
              style={{ position: 'fixed', width: WIDTH, zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)', ...place }}
              initial={{ opacity: 0, y: -4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="glass-flyout rounded-xl p-1.5"
            >
              <div className="relative mb-1">
                <MagnifyingGlass size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-textSecondary" aria-hidden />
                <input
                  ref={inputRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && wanted && found[0]) pick(found[0]);
                  }}
                  placeholder={t('language-picker-search')}
                  aria-label={t('language-picker-search')}
                  className="glass-input h-8 w-full pl-8 pr-2 text-[12.5px] focus:outline-none"
                />
              </div>
              <div className="custom-scrollbar overflow-y-auto" style={{ maxHeight: LIST_HEIGHT }}>
                {found.map((language) => (
                  <button
                    key={language.code}
                    type="button"
                    data-language-option={language.code}
                    onClick={() => pick(language)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-textPrimary transition-colors hover:bg-textPrimary/[0.06] focus-visible:bg-textPrimary/[0.08] focus-visible:outline-none"
                  >
                    <span className="truncate">{language.name}</span>
                    {detail && <span className="shrink-0 text-[11.5px] tabular-nums text-textSecondary">{detail(language)}</span>}
                  </button>
                ))}
                {found.length === 0 && (
                  <p className="px-2 py-3 text-center text-[12px] text-textSecondary">
                    {languages.length === 0
                      ? t('language-picker-loading')
                      : wanted
                        ? t('language-picker-none-called', { name: search.trim() })
                        : t('language-picker-all-added')}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
