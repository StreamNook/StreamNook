import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { Info } from 'phosphor-react';
import { motion, AnimatePresence } from 'framer-motion';

export interface DropdownOption<T extends string | number> {
    value: T;
    label: string;
    icon?: React.ReactNode;
    /** A short remark about this option, marked with an info glyph in the
     *  list and on the trigger while the option is the chosen one. */
    note?: string;
}

const NoteTag = ({ note }: { note: string }) => (
    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-normal leading-4 text-textSecondary">
        <Info size={14} weight="bold" className="text-accent" aria-hidden />
        {note}
    </span>
);

interface DropdownProps<T extends string | number> {
    value: T;
    options: DropdownOption<T>[];
    onChange: (value: T) => void;
    /** Optional prefix shown in the trigger, e.g. "Sort" renders "Sort: Newest". */
    triggerPrefix?: string;
    /** Optional icon shown at the left of the trigger button. */
    leadingIcon?: React.ReactNode;
    placeholder?: string;
    /** Extra classes for the trigger button (width, sizing, etc.). */
    className?: string;
    /** Align the menu to the left or right edge of the trigger. */
    align?: 'left' | 'right';
    disabled?: boolean;
    ariaLabel?: string;
    /** Drop the trigger's own surface (fill, rim, padding, text size) so it
     *  can sit inside a container that draws one, like the chat header's
     *  capsules. `className` then styles the trigger alone. */
    bare?: boolean;
    /** Called with the option under the pointer while the menu is open, and
     *  null when it leaves or the menu closes, so a preview beside the control
     *  can show an option before it is picked. */
    onPreview?: (value: T | null) => void;
}

/**
 * Fully theme-styled dropdown that replaces native <select>. The menu is
 * portalled to <body> and positioned with fixed coordinates so it is never
 * clipped by scrollable/overflow-hidden parents and never falls back to the
 * un-themable OS popup that a native <select> renders.
 */
export function Dropdown<T extends string | number>({
    value,
    options,
    onChange,
    triggerPrefix,
    leadingIcon,
    placeholder = 'Select…',
    className = '',
    align = 'left',
    disabled = false,
    ariaLabel,
    bare = false,
    onPreview,
}: DropdownProps<T>) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

    const selected = options.find(o => o.value === value);
    const selectedLabel = selected?.label ?? placeholder;

    const reposition = () => {
        const el = triggerRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const width = Math.max(r.width, 176);
        const rawLeft = align === 'right' ? r.right - width : r.left;
        const left = Math.max(8, Math.min(rawLeft, window.innerWidth - width - 8));
        setMenuStyle({
            position: 'fixed',
            top: Math.round(r.bottom + 6),
            left: Math.round(left),
            width: Math.round(width),
            // Lifted over the player's full screen (globals.css --sn-z-over-player-lift).
            zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
        });
    };

    useLayoutEffect(() => {
        if (open) reposition();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useLayoutEffect(() => {
        if (!open) return;
        const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]');
        const chosen = menuRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
        (chosen ?? items?.[0])?.focus({ preventScroll: true });
    }, [open]);

    useEffect(() => {
        if (!open) {
            onPreview?.(null);
            return;
        }
        const onDown = (e: MouseEvent) => {
            const t = e.target as Node;
            if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
            setOpen(false);
        };
        // Esc closes the list and nothing else: heard first (capture) and
        // kept from the panel, window or menu the list sits in.
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
                if (items.length === 0) return;
                e.preventDefault();
                e.stopPropagation();
                const at = items.indexOf(document.activeElement as HTMLButtonElement);
                const step = e.key === 'ArrowDown' ? 1 : -1;
                items[(at + step + items.length) % items.length].focus();
                return;
            }
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
        };
        // Keep the portalled menu glued to its trigger as the page scrolls or the
        // window resizes, rather than closing it. A scroll inside the menu's own
        // option list is ignored so flicking through a long list never collapses it.
        const onResize = () => reposition();
        const onScroll = (e: Event) => {
            if (menuRef.current?.contains(e.target as Node)) return;
            reposition();
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey, true);
        window.addEventListener('resize', onResize);
        window.addEventListener('scroll', onScroll, true);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey, true);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onScroll, true);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={ariaLabel}
                onClick={() => !disabled && setOpen(o => !o)}
                className={`${bare ? 'flex items-center gap-1.5 transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed' : 'flex items-center gap-2 rounded-lg bg-glass hover:bg-glass-hover border border-transparent shadow-[inset_1px_1px_0_0_rgba(255,255,255,0.08),inset_-1px_-1px_0_0_rgba(0,0,0,0.14)] px-2.5 py-1.5 text-sm font-medium text-textPrimary transition-colors focus:outline-none focus:border-accent/60 disabled:opacity-50 disabled:cursor-not-allowed'} ${className}`}
            >
                {leadingIcon && (
                    <span className="shrink-0 flex items-center text-accent">{leadingIcon}</span>
                )}
                <span className="dropdown-label flex-1 truncate text-left">
                    {triggerPrefix ? `${triggerPrefix}: ${selectedLabel}` : selectedLabel}
                </span>
                {selected?.note && <NoteTag note={selected.note} />}
                <ChevronDown
                    size={14}
                    className={`text-textSecondary shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                />
            </button>
            {createPortal(
                <AnimatePresence>
                    {open && (
                    <motion.div
                        ref={menuRef}
                        role="listbox"
                        // A key pressed in the open list is the list's, never the player's.
                        data-sn-owns-keys=""
                        style={menuStyle}
                        onMouseLeave={onPreview ? () => onPreview(null) : undefined}
                        initial={{ opacity: 0, y: -4, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ duration: 0.14, ease: 'easeOut' }}
                        className="glass-flyout rounded-xl p-1.5 max-h-72 overflow-y-auto custom-scrollbar"
                    >
                        {options.map(opt => {
                            const active = opt.value === value;
                            return (
                                <button
                                    key={String(opt.value)}
                                    type="button"
                                    role="option"
                                    aria-selected={active}
                                    onMouseEnter={onPreview ? () => onPreview(opt.value) : undefined}
                                    onFocus={onPreview ? () => onPreview(opt.value) : undefined}
                                    onClick={() => {
                                        onChange(opt.value);
                                        setOpen(false);
                                        triggerRef.current?.focus();
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded-lg text-sm text-left text-textPrimary transition-colors ${active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.06]'}`}
                                >
                                    <span className="flex items-center gap-2 min-w-0">
                                        {opt.icon && <span className="shrink-0 flex items-center">{opt.icon}</span>}
                                        <span className="truncate">{opt.label}</span>
                                    </span>
                                    <span className="flex shrink-0 items-center gap-2">
                                        {opt.note && <NoteTag note={opt.note} />}
                                        {active && <Check size={14} className="shrink-0 text-accent" />}
                                    </span>
                                </button>
                            );
                        })}
                    </motion.div>
                    )}
                </AnimatePresence>,
                document.body,
            )}
        </>
    );
}
