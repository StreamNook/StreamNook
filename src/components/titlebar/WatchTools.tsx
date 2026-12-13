// The title bar while you watch: one Tools button in place of its row of icons. Everything
// those icons open is in here, in words, with its count or state beside it.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, LayoutGrid, Lightbulb, MessagesSquare, Proportions, Settings } from 'lucide-react';
import { Medal, Package, PuzzlePiece, Queue, SquaresFour } from 'phosphor-react';
import { useT } from '../../i18n';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useAppStore } from '../../stores/AppStore';
import { usemultiNookStore } from '../../stores/multiNookStore';
import { useStreamQueueStore } from '../../stores/streamQueueStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import { usePluginUpdates } from '../../stores/pluginUpdatesStore';
import { Logger } from '../../utils/logger';
import { prefetchOverlay } from '../../utils/menuPrefetch';
import { StreamQueuePopover } from '../StreamQueuePopover';
import { useMultiNookFlights } from './multiNookFlights';

const WIDTH = 248;

interface Tool {
  key: string;
  icon: ReactNode;
  label: string;
  note?: ReactNode;
  /** A choice that is on or off; the menu stays open and shows the new state. */
  on?: boolean;
  onPrefetch?: () => void;
  onSelect: () => void;
}

/** Drop progress as a ring around nothing: how far, readable at a glance. */
function Ring({ percent }: { percent: number }) {
  const round = 2 * Math.PI * 7;
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="shrink-0 -rotate-90">
      <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.22" />
      <circle
        cx="9"
        cy="9"
        r="7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={`${(Math.min(100, Math.max(0, percent)) / 100) * round} ${round}`}
        className="transition-[stroke-dasharray] duration-500"
      />
    </svg>
  );
}

export interface WatchToolsProps {
  /** Percent of the drop being earned, null while none is. */
  dropPercent: number | null;
  dropsDone: boolean;
  /** Compact View's chosen size. */
  compactName: string;
  /** The picture has a color to pour over the bars. */
  immersive: boolean | null;
  onOpenChange: (open: boolean) => void;
}

export default function WatchTools({ dropPercent, dropsDone, compactName, immersive, onOpenChange }: WatchToolsProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});
  const tiles = usemultiNookStore((s) => s.slots.length);
  const popouts = useAppStore((s) => s.channelsInPopouts.size);
  const queued = useStreamQueueStore((s) => s.items.length);
  const updates = usePluginUpdates((s) => s.updates.length);
  const flights = useMultiNookFlights(button as RefObject<HTMLElement | null>);

  const show = (next: boolean) => {
    if (next) useTooltipStore.getState().hideTooltip();
    setOpen(next);
    onOpenChange(next);
  };
  useLayoutEffect(() => {
    if (!open) return;
    const move = () => {
      const r = button.current?.getBoundingClientRect();
      if (r) setPlace({ top: Math.round(r.bottom + 8), left: Math.round(Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8))) });
    };
    move();
    window.addEventListener('resize', move);
    return () => window.removeEventListener('resize', move);
  }, [open]);
  const markInside = useOutsidePress(open, [button, menu], () => show(false));
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      onOpenChange(false);
      button.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, onOpenChange]);

  const app = useAppStore.getState;
  const groups: Tool[][] = [
    [
      {
        key: 'drops',
        icon: dropsDone ? <Check size={17} className="text-success" /> : <Package size={17} />,
        label: 'Drops',
        note: dropPercent !== null ? `${dropPercent}%` : dropsDone ? 'Done' : undefined,
        onPrefetch: () => prefetchOverlay('drops'),
        onSelect: () => app().setShowDropsOverlay(true),
      },
      {
        key: 'queue',
        icon: <Queue size={17} />,
        label: 'Stream queue',
        note: queued || undefined,
        onSelect: () => useStreamQueueStore.getState().toggleOpen(),
      },
    ],
    [
      {
        key: 'multinook',
        icon: <LayoutGrid size={17} />,
        label: 'MultiNook',
        note: tiles || undefined,
        onSelect: () => void usemultiNookStore.getState().toggleMultiNook(),
      },
      {
        key: 'multichat',
        icon: <MessagesSquare size={17} />,
        label: 'MultiChat',
        note: popouts || undefined,
        onSelect: () => {
          import('../../utils/multichatWindow')
            .then(({ openMultiChatWindow }) => openMultiChatWindow({}))
            .catch((err: unknown) => Logger.error('[WatchTools] openMultiChatWindow failed:', err));
        },
      },
      {
        key: 'compact',
        icon: <Proportions size={17} />,
        label: 'Compact View',
        note: compactName,
        onSelect: () => app().toggleTheaterMode(),
      },
      ...(immersive === null
        ? []
        : [
            {
              key: 'immersive',
              icon: <Lightbulb size={17} />,
              label: 'Immersive',
              on: immersive,
              onSelect: () => {
                const s = app().settings;
                void app().updateSettings({ ...s, immersive_glow: !s.immersive_glow });
              },
            },
          ]),
    ],
    [
      {
        key: 'marketplace',
        icon: <PuzzlePiece size={17} />,
        label: 'Marketplace',
        note: updates > 0 ? `${updates} ${updates === 1 ? 'update' : 'updates'}` : undefined,
        onPrefetch: () => prefetchOverlay('marketplace'),
        onSelect: () => app().openMarketplace(updates > 0 ? { tab: 'installed' } : undefined),
      },
      {
        key: 'cosmetics',
        icon: <Medal size={17} />,
        label: 'Global Cosmetics',
        onPrefetch: () => prefetchOverlay('badges'),
        onSelect: () => app().setShowBadgesOverlay(true),
      },
      {
        key: 'settings',
        icon: <Settings size={17} />,
        label: t('nav-settings'),
        onPrefetch: () => {
          prefetchOverlay('settings');
          prefetchOverlay('settingsPlayer');
        },
        onSelect: () => app().openSettings(),
      },
    ],
  ];

  return (
    <>
      <button
        ref={button}
        id="multinook-return-button"
        type="button"
        data-watch-tools=""
        data-tauri-drag-region="false"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={dropPercent !== null ? `Tools, Drops ${dropPercent}%` : 'Tools'}
        onClick={() => show(!open)}
        className={`chrome-glaze chrome-glaze--control flex h-[30px] items-center gap-2 px-3 text-[12.5px] font-semibold text-textPrimary ${
          open ? 'brightness-125' : ''
        }`}
      >
        <SquaresFour size={16} weight="bold" aria-hidden className="text-textSecondary" />
        Tools
        {dropPercent !== null && <Ring percent={dropPercent} />}
      </button>
      {flights}
      <StreamQueuePopover anchorRef={button} />
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={menu}
              role="menu"
              aria-label="Tools"
              onPointerDownCapture={markInside}
              style={{ position: 'fixed', width: WIDTH, zIndex: 'var(--sn-z-titlebar-menu)', transformOrigin: 'top left', ...place }}
              initial={{ opacity: 0, y: -4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="glass-flyout !rounded-2xl !p-1.5"
            >
              {groups.map((tools, i) => (
                <div key={tools[0].key} className={i > 0 ? 'mt-1.5 border-t border-borderSubtle pt-1.5' : ''}>
                  {tools.map((tool) => (
                    <button
                      key={tool.key}
                      type="button"
                      role={tool.on === undefined ? 'menuitem' : 'menuitemcheckbox'}
                      aria-checked={tool.on}
                      data-keeps-player-fullscreen={tool.on === undefined ? undefined : ''}
                      onMouseEnter={tool.onPrefetch}
                      onFocus={tool.onPrefetch}
                      onClick={() => {
                        if (tool.on === undefined) show(false);
                        tool.onSelect();
                      }}
                      className="flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-left text-[13px] text-textPrimary transition-colors hover:bg-textPrimary/[0.07] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/70"
                    >
                      <span className="grid w-[17px] shrink-0 place-items-center text-textSecondary">{tool.icon}</span>
                      <span className="shrink-0">{tool.label}</span>
                      {(tool.note !== undefined || tool.on !== undefined) && (
                        <span className="ml-auto min-w-0 truncate text-[12px] tabular-nums text-textSecondary">
                          {tool.on === undefined ? tool.note : tool.on ? 'On' : 'Off'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
