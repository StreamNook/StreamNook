// The one-row header the big overlays share: title, tabs, then that tab's own controls, and
// Close. A page anywhere inside puts its tabs and controls up there. Controls that do not
// fit drop to a slim second row as a whole.
import { createContext, useContext, useId, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'phosphor-react';
import { Tooltip } from './Tooltip';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

interface Slots {
  tabs: HTMLElement | null;
  controls: HTMLElement | null;
}
const HeaderSlots = createContext<Slots | null>(null);

interface OverlayPageProps {
  icon?: ReactNode;
  title?: string;
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}

export function OverlayPage({ icon, title, closeLabel: closeLabelProp, onClose, children }: OverlayPageProps) {
  const t = useT();
  const closeLabel = closeLabelProp ?? t('common-close');
  const [tabs, setTabs] = useState<HTMLElement | null>(null);
  const [controls, setControls] = useState<HTMLElement | null>(null);
  const [dropped, setDropped] = useState(false);
  useLayoutEffect(() => {
    if (!tabs || !controls) return;
    const measure = () => {
      const next = controls.offsetTop > tabs.offsetTop + tabs.offsetHeight / 2;
      setDropped((prev) => (prev === next ? prev : next));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(tabs);
    watcher.observe(controls);
    if (tabs.parentElement) watcher.observe(tabs.parentElement);
    const mutations = new MutationObserver(measure);
    mutations.observe(tabs, { childList: true });
    mutations.observe(controls, { childList: true });
    return () => {
      watcher.disconnect();
      mutations.disconnect();
    };
  }, [tabs, controls]);

  return (
    <HeaderSlots.Provider value={{ tabs, controls }}>
      <header className="overlay-page-header">
        {title && (
          <h2 className="flex shrink-0 items-center gap-2 text-[15px] font-semibold leading-none text-textPrimary">
            {icon}
            {title}
          </h2>
        )}
        <div ref={setTabs} className={`overlay-page-tabs ${title ? 'overlay-page-tabs--after-title' : ''}`} />
        <div ref={setControls} className={`overlay-page-controls ${dropped ? 'overlay-page-controls--own-row' : ''}`} />
        <div className="overlay-page-close">
          <Tooltip content={closeLabel} delay={200} side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="grid h-8 w-8 place-items-center rounded-lg text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
            >
              <X size={16} weight="bold" aria-hidden />
            </button>
          </Tooltip>
        </div>
      </header>
      {children}
    </HeaderSlots.Provider>
  );
}

function InHeader({ slot, children }: { slot: keyof Slots; children: ReactNode }) {
  const slots = useContext(HeaderSlots);
  if (!slots) return <>{children}</>;
  const place = slots[slot];
  return place ? createPortal(children, place) : null;
}

/** Puts a page's own filters and search in the overlay's header. */
export function OverlayControls({ children }: { children: ReactNode }) {
  return <InHeader slot="controls">{children}</InHeader>;
}

export interface OverlayTab<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  /** A number after the label; `…` while it is being counted. */
  count?: number | '…';
}

export function OverlayTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly OverlayTab<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  const highlight = useId();
  const fmt = useFormat();
  // Only spring-glide the active pill when the user clicks to another tab;
  // initial mount, window resizes, and async tab-count arrivals snap cleanly
  // instead of layout-projecting inside an opening overlay.
  const [animatePill, setAnimatePill] = useState(false);
  return (
    <InHeader slot="tabs">
      <div role="tablist" className="flex min-w-0 flex-wrap items-center gap-0.5">
        {tabs.map(({ id, label, icon, count }) => {
          const active = id === value;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (id !== value) setAnimatePill(true);
                onChange(id);
              }}
              className={`relative flex h-8 items-center whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
                active ? 'text-textPrimary' : 'text-textSecondary hover:bg-textPrimary/[0.05] hover:text-textPrimary'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={highlight}
                  className="glass-button-static absolute inset-0 rounded-lg"
                  transition={animatePill ? { type: 'spring', stiffness: 420, damping: 34 } : { duration: 0 }}
                  onLayoutAnimationComplete={() => {
                    if (animatePill) setAnimatePill(false);
                  }}
                  aria-hidden
                />
              )}
              <span className="relative flex items-center gap-1.5">
                {icon}
                {label}
                {count !== undefined && (
                  <span className="text-[11.5px] font-normal tabular-nums text-textSecondary">
                    {typeof count === 'number' ? fmt.number(count) : count}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </InHeader>
  );
}

/** A search box at the header's size. It keeps its width, so nothing beside it moves. */
export function OverlaySearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative w-52">
      <svg
        viewBox="0 0 16 16"
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-textSecondary"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden
      >
        <circle cx="7" cy="7" r="4.5" />
        <path d="m10.5 10.5 3 3" />
      </svg>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="glass-input h-8 w-full pl-8 pr-2.5 text-[13px] text-textPrimary focus:outline-none"
      />
    </div>
  );
}
