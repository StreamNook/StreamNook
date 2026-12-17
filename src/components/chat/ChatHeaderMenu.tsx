// The chat header's "more" menu: the occasional, mode-changing actions (pin
// this chat, pop it out, float it over other apps) in words, behind one
// button, so the header's always-visible buttons stay the ones used minute to
// minute. Same glass panel, portal and dismissal as the app's Dropdown.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { DotsThree } from 'phosphor-react';
import { Tooltip } from '../ui/Tooltip';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useTooltipStore } from '../../stores/TooltipStore';
import { useT } from '../../i18n';

export interface ChatHeaderMenuItem {
  key: string;
  icon: ReactNode;
  label: string;
  /** What the action does, for a row pointed at. */
  detail?: string;
  /** At the row's end: what it is set to. */
  note?: string;
  /** Shown as on (the chat is pinned, say). */
  active?: boolean;
  onSelect: () => void;
}

const MENU_WIDTH = 224;

export default function ChatHeaderMenu({
  items,
  onOpen,
  label,
  name,
  icon = <DotsThree size={16} weight="bold" />,
  lit = false,
  buttonRef,
}: {
  items: ChatHeaderMenuItem[];
  onOpen?: () => void;
  label?: string;
  name?: string;
  icon?: ReactNode;
  /** Something behind it is on. */
  lit?: boolean;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ownRef = useRef<HTMLButtonElement>(null);
  const triggerRef = buttonRef ?? ownRef;
  const menuRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({});

  const place = () => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    const top = Math.round(r.bottom + 6);
    const maxHeight = Math.max(120, window.innerHeight - top - 8);
    setStyle({ position: 'fixed', top, left: Math.round(left), width: MENU_WIDTH, maxHeight, zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)' });
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open]);

  const markInside = useOutsidePress(open, [triggerRef, menuRef], () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        queueMicrotask(() => triggerRef.current?.focus());
      }
    };
    const onMove = (e: Event) => {
      if (e.type === 'scroll' && e.target instanceof Node && menuRef.current?.contains(e.target)) return;
      place();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <>
      <Tooltip content={label ?? t('common-more')} side="bottom" disabled={open} suppressPointerFocus>
        <button
          ref={triggerRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!open) {
              useTooltipStore.getState().hideTooltip();
              onOpen?.();
            }
            setOpen((o) => !o);
          }}
          className={`chat-header-btn ${open ? 'is-active' : lit ? '!text-accent-on-surface' : ''}`}
          aria-label={name ?? t('chat-header-menu-more-actions')}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          {icon}
        </button>
      </Tooltip>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={menuRef}
              onPointerDownCapture={markInside}
              role="menu"
              style={style}
              initial={{ opacity: 0, y: -4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="glass-flyout rounded-xl overflow-y-auto custom-scrollbar"
            >
              {items.map((item) => (
                <Tooltip key={item.key} content={item.detail} side="left" delay={500} disabled={!item.detail} suppressPointerFocus describe>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    item.onSelect();
                  }}
                  className="flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-textPrimary/[0.07] focus-visible:bg-textPrimary/[0.07] focus-visible:outline-none"
                >
                  <span className={`grid w-[17px] shrink-0 place-items-center ${item.active ? 'text-accent' : 'text-textSecondary'}`}>
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-textPrimary">{item.label}</span>
                  {item.note && <span className="max-w-[45%] shrink-0 truncate text-[12px] text-textSecondary">{item.note}</span>}
                </button>
                </Tooltip>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
