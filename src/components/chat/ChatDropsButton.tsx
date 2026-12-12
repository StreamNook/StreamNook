// Drops in the chat header: how far along the reward here is, and everything you can earn on
// this channel one press away. It stands in for the bar above the message box.
import { Suspense, lazy } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useHeaderPanel } from '../../hooks/useHeaderPanel';
import { useWatchDrops } from '../../stores/watchDropsStore';
import { Tooltip } from '../ui/Tooltip';
import { barLine, showsHere } from './DropsChatBar';
import { useDropClaim } from './useDropClaim';

const loadDrawer = () => import('./DropsDrawer');
const DrawerBody = lazy(() => loadDrawer().then((m) => ({ default: m.DrawerBody })));

const PANEL_WIDTH = 344;
const RING = 2 * Math.PI * 5.5;

function ProgressRing({ percent, ready }: { percent: number; ready: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 14 14" fill="none" strokeWidth="2.2" aria-hidden className="-rotate-90">
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" opacity="0.28" />
      <circle
        cx="7"
        cy="7"
        r="5.5"
        stroke={ready ? 'var(--color-success)' : 'var(--color-accent)'}
        strokeLinecap="round"
        strokeDasharray={`${(RING * Math.max(0, Math.min(100, percent))) / 100} ${RING}`}
      />
    </svg>
  );
}

export default function ChatDropsButton({ channelId, login }: { channelId: string; login: string }) {
  const { open, toggle, triggerRef, panelRef, markInside, style } = useHeaderPanel(PANEL_WIDTH);
  const view = useWatchDrops(true)?.view ?? null;
  const { claiming, claim } = useDropClaim();
  const line = view && showsHere(view, channelId, login) ? barLine(view) : null;
  if (!line || !view) return null;
  return (
    <>
      <Tooltip content={line.spoken} side="bottom" disabled={open} suppressPointerFocus>
        <button
          ref={triggerRef}
          type="button"
          data-chat-drops-button={line.ready ? 'ready' : 'earning'}
          aria-label={line.spoken}
          aria-haspopup="dialog"
          aria-expanded={open}
          onPointerEnter={() => void loadDrawer()}
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          className={`chat-header-btn chat-header-btn--value ${open ? 'is-active' : ''}`}
        >
          <ProgressRing percent={line.ready ? 100 : line.percent} ready={line.ready} />
          <span className={`chat-header-badge-label ${line.ready ? 'text-success' : ''}`}>
            {line.ready ? 'Ready' : `${Math.round(line.percent)}%`}
          </span>
        </button>
      </Tooltip>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-label="Drops on this channel"
              data-sn-owns-keys=""
              onPointerDownCapture={markInside}
              onClick={(e) => e.stopPropagation()}
              style={{ ...style, maxHeight: `calc(100vh - ${Number(style.top) + 12}px)` }}
              initial={{ opacity: 0, y: -4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="glass-flyout custom-scrollbar overflow-y-auto rounded-xl p-3"
            >
              <Suspense fallback={null}>
                <DrawerBody view={view} claimingId={claiming} onClaim={(dropId, instanceId) => void claim(dropId, instanceId)} />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
