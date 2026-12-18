// A reorderable settings list (Settings > Chat > Badge order, SN-296). Rows
// drag only from their grip; a click (tap) on one grip selects that row and a
// click on another grip or row name swaps the two; the keyboard picks a row up
// with Space or Enter, moves it with the arrows, Home and End, and drops it
// with Space or Enter. Escape always puts a gesture back. framer-motion's
// Reorder draws the drag and the glide; the rules are reorderState.ts. Each
// event handler reduces itself (never inside a state updater, which
// StrictMode runs twice) and leaves its write in an outbox that one layout
// effect drains, so a write goes out exactly once, before paint.
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Reorder, useDragControls, type DragControls } from 'framer-motion';
import { ArrowsDownUp, DotsSixVertical } from 'phosphor-react';
import { Tooltip } from '../ui/Tooltip';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useT } from '../../i18n';
import { claimBack } from '../../utils/backClaim';
import { IS_MOBILE } from '../../utils/platform';
import { armPostDragClickGuard } from './postDragClickGuard';
import {
  INSTANT_SNAP,
  REORDER_SPRING,
  announceText,
  initialReorderState,
  reorderReduce,
  type ReorderAction,
  type ReorderIntent,
  type ReorderState,
} from './reorderState';

const INSTANT = { duration: 0 } as const;
const LIFT = { scale: 1.02, boxShadow: '0 10px 28px rgba(0,0,0,0.38)' };
const LIFT_INSTANT = { boxShadow: '0 10px 28px rgba(0,0,0,0.38)' };

const HOW_TO_KEY = IS_MOBILE ? 'reorder-list-how-to-tap' : 'reorder-list-how-to-click';

export interface ReorderListProps {
  /** The rows in the order to draw while no gesture is active. */
  order: readonly string[];
  labelOf: (id: string) => string;
  ariaLabel: string;
  /** Motion off or Performance quiet: every move is instant. */
  instant: boolean;
  renderMark: (id: string) => ReactNode;
  /** The row's trailing control (its switch); a press there never swaps. */
  renderTrailing: (id: string) => ReactNode;
  dimmed: (id: string) => boolean;
  /** One relative edit to write; called once per drop, keyboard drop or swap. */
  onIntent: (intent: ReorderIntent) => void;
  /** The in-gesture order while a row is picked up or dragged, else null. */
  onLiveOrder: (order: readonly string[] | null) => void;
}

interface RowProps {
  id: string;
  label: string;
  position: number;
  total: number;
  mark: ReactNode;
  trailing: ReactNode;
  dimmed: boolean;
  instant: boolean;
  lifted: boolean;
  picked: boolean;
  selected: boolean;
  /** The selected row's label while another row is selected, else null. */
  swapWith: string | null;
  describedBy: string;
  registerGrip: (id: string, el: HTMLButtonElement | null) => void;
  onGripPointerDown: (controls: DragControls, e: ReactPointerEvent<HTMLButtonElement>) => void;
  onGripClick: (id: string, e: ReactMouseEvent<HTMLButtonElement>) => void;
  onGripKeyDown: (id: string, e: ReactKeyboardEvent<HTMLButtonElement>) => void;
  onGripKeyUp: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
  onRowTap: (id: string) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
}

/** One row, with its own drag controls: `DragControls.start()` starts every
 *  item subscribed to it, so a list-wide object would lift every row. */
function ReorderRow(p: RowProps) {
  const t = useT();
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={p.id}
      as="div"
      role="listitem"
      data-reorder-row={p.id}
      dragListener={false}
      dragControls={controls}
      dragTransition={p.instant ? INSTANT_SNAP : undefined}
      transition={p.instant ? INSTANT : REORDER_SPRING}
      whileDrag={p.instant ? LIFT_INSTANT : LIFT}
      onDragStart={() => p.onDragStart(p.id)}
      onDragEnd={() => p.onDragEnd()}
      style={p.picked && !p.instant ? { scale: 1.02 } : undefined}
      className={`relative flex select-none items-center gap-2 rounded-lg pr-1 ${IS_MOBILE ? 'min-h-[44px]' : 'min-h-[36px]'} ${
        p.lifted ? 'chrome-glaze shadow-[0_10px_28px_rgba(0,0,0,0.38)]' : ''
      } ${p.picked || p.selected ? 'ring-2 ring-accent/70' : ''} ${p.selected ? 'bg-accent/[0.08]' : ''}`}
    >
      <Tooltip content={t('reorder-list-grip-tooltip')} describe>
        <button
          type="button"
          ref={(el) => p.registerGrip(p.id, el)}
          aria-label={
            p.swapWith
              ? t('reorder-list-grip-swap-with', { name: p.swapWith })
              : t('reorder-list-grip-move', { name: p.label, position: p.position, total: p.total })
          }
          aria-describedby={p.describedBy}
          onPointerDown={(e) => p.onGripPointerDown(controls, e)}
          onClick={(e) => p.onGripClick(p.id, e)}
          onKeyDown={(e) => p.onGripKeyDown(p.id, e)}
          onKeyUp={p.onGripKeyUp}
          onContextMenu={(e) => e.preventDefault()}
          style={{ WebkitTouchCallout: 'none' }}
          className={`relative grid shrink-0 touch-none place-items-center rounded-md text-textSecondary transition-colors hover:text-textPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
            IS_MOBILE ? 'h-11 w-11' : 'h-8 w-6'
          } ${p.lifted ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <DotsSixVertical
            size={16}
            weight="bold"
            aria-hidden
            className={`transition-opacity duration-150 ${p.swapWith ? 'opacity-0' : 'opacity-100'}`}
          />
          <ArrowsDownUp
            size={15}
            weight="bold"
            aria-hidden
            className={`absolute text-accent/70 transition-opacity duration-150 ${p.swapWith ? 'opacity-100' : 'opacity-0'}`}
          />
        </button>
      </Tooltip>
      <div
        className={`flex min-w-0 flex-1 items-center gap-2 text-[13px] text-textPrimary ${p.dimmed ? 'opacity-60' : ''}`}
        onClick={() => p.onRowTap(p.id)}
      >
        {p.mark}
        <span className="truncate">{p.label}</span>
      </div>
      {p.trailing}
    </Reorder.Item>
  );
}

export function ReorderList({
  order,
  labelOf,
  ariaLabel,
  instant,
  renderMark,
  renderTrailing,
  dimmed,
  onIntent,
  onLiveOrder,
}: ReorderListProps) {
  const t = useT();
  const [rs, setRs] = useState<ReorderState>(() => initialReorderState(order));
  const stateRef = useRef(rs);
  // The order a drop or swap just drew, held until the editor's order moves
  // on (a new array), so the frame between the drop and the write's
  // projection never shows the old order.
  const [hold, setHold] = useState<{ order: readonly string[]; over: readonly string[] } | null>(null);
  const [live, setLive] = useState<{ text: string; seq: number }>({ text: '', seq: 0 });
  const [focusReq, setFocusReq] = useState<{ id: string; seq: number } | null>(null);
  const [outboxSeq, setOutboxSeq] = useState(0);
  const outboxRef = useRef<ReorderIntent[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const gripsRef = useRef(new Map<string, HTMLButtonElement>());
  const activeControlsRef = useRef<DragControls | null>(null);
  const gestureRef = useRef<{ end: () => void } | null>(null);
  const keyJustRanRef = useRef(false);
  const escapeRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const cancelRef = useRef<() => void>(() => {});
  const describedBy = useId();

  const mode = rs.mode;
  const moving = mode.kind === 'picked' || mode.kind === 'dragging';
  const resting = hold !== null && hold.over === order ? hold.order : order;
  const shown = moving ? rs.order : resting;

  const requestFocus = (id: string) => setFocusReq((f) => ({ id, seq: (f?.seq ?? 0) + 1 }));

  const dispatch = (action: ReorderAction): ReorderState => {
    const synced = reorderReduce(stateRef.current, { type: 'sync', order: resting }).state;
    const result = reorderReduce(synced, action);
    stateRef.current = result.state;
    setRs(result.state);
    const nextMoving = result.state.mode.kind === 'picked' || result.state.mode.kind === 'dragging';
    onLiveOrder(nextMoving ? result.state.order : null);
    if (result.intent) {
      outboxRef.current.push(result.intent);
      setHold({ order: result.state.order, over: order });
      setOutboxSeq((n) => n + 1);
    }
    const said = result.announce;
    if (said) {
      const text = announceText(said, labelOf, result.state.order.length, t);
      setLive((l) => ({ text, seq: l.seq + 1 }));
    }
    return result.state;
  };

  const handleEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    const current = stateRef.current.mode;
    const gesture = activeControlsRef.current;
    if (current.kind === 'idle' && !gesture) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (gesture) {
      // Escape then release must not select a row either.
      armPostDragClickGuard();
      dispatch({ type: 'cancel' });
      // stop(), never cancel(): framer 13.2.0's cancel() neither snaps the row
      // back nor fires onDragEnd. The trailing dragEnd arrives idle and does
      // nothing.
      gesture.stop();
      if (current.kind === 'dragging') requestFocus(current.id);
      return;
    }
    dispatch({ type: 'cancel' });
    if (current.kind === 'picked' || current.kind === 'selected') requestFocus(current.id);
  };

  useLayoutEffect(() => {
    escapeRef.current = handleEscape;
    cancelRef.current = () => {
      dispatch({ type: 'cancel' });
    };
  });

  // Every write leaves once, after the commit that drew it.
  useLayoutEffect(() => {
    if (outboxRef.current.length === 0) return;
    const out = outboxRef.current.splice(0);
    for (const intent of out) onIntent(intent);
  }, [outboxSeq, onIntent]);

  // React moves a row moved down by moving its DOM node, which blurs it:
  // focus follows the row.
  useLayoutEffect(() => {
    if (!focusReq) return;
    const el = gripsRef.current.get(focusReq.id);
    if (!el) return;
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: 'nearest' });
  }, [focusReq]);

  // Escape while a row is picked up or selected (a pointer gesture listens
  // from its own pointerdown, below).
  const keyed = mode.kind === 'picked' || mode.kind === 'selected';
  useEffect(() => {
    if (!keyed) return;
    const onKey = (e: KeyboardEvent) => escapeRef.current(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [keyed]);

  // The phones' Back puts a pick or a selection away before it closes Settings.
  useEffect(() => {
    if (!keyed) return;
    return claimBack(() => {
      cancelRef.current();
      return true;
    });
  }, [keyed]);

  useEffect(
    () => () => {
      gestureRef.current?.end();
    },
    [],
  );

  // A press outside the list puts a pick back or clears a selection.
  const pressedInside = useOutsidePress(keyed, [listRef], () => {
    dispatch({ type: 'cancel' });
  });

  const beginGesture = (controls: DragControls) => {
    gestureRef.current?.end();
    activeControlsRef.current = controls;
    const onKey = (e: KeyboardEvent) => escapeRef.current(e);
    const end = () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      if (activeControlsRef.current === controls) activeControlsRef.current = null;
      gestureRef.current = null;
    };
    // Attached before the drag starts: framer fires onDragStart only past the
    // 4 px threshold, and an Escape before it must stay in Settings too.
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    gestureRef.current = { end };
  };

  const onGripPointerDown = (controls: DragControls, e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    beginGesture(controls);
    controls.start(e, { distanceThreshold: 4 });
  };

  const onGripClick = (id: string, e: ReactMouseEvent<HTMLButtonElement>) => {
    // A screen reader activates with a detail-0 click too; only the one a
    // grip's own Space or Enter produced is swallowed.
    if (e.detail === 0 && keyJustRanRef.current) {
      keyJustRanRef.current = false;
      return;
    }
    const current = stateRef.current.mode;
    dispatch({ type: 'tapGrip', id });
    requestFocus(current.kind === 'selected' && current.id !== id ? current.id : id);
  };

  const onGripKeyDown = (id: string, e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const current = stateRef.current.mode;
    const picked = current.kind === 'picked' && current.id === id;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      keyJustRanRef.current = true;
      setTimeout(() => {
        keyJustRanRef.current = false;
      }, 0);
      if (e.repeat) return;
      dispatch(picked ? { type: 'drop' } : { type: 'pick', id });
      requestFocus(id);
      return;
    }
    if (!picked) return;
    const action: ReorderAction | null =
      e.key === 'ArrowUp'
        ? { type: 'step', delta: -1 }
        : e.key === 'ArrowDown'
          ? { type: 'step', delta: 1 }
          : e.key === 'Home'
            ? { type: 'edge', to: 'start' }
            : e.key === 'End'
              ? { type: 'edge', to: 'end' }
              : null;
    if (!action) return;
    e.preventDefault();
    dispatch(action);
    requestFocus(id);
  };

  const onGripKeyUp = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
  };

  const onRowTap = (id: string) => {
    const current = stateRef.current.mode;
    if (current.kind !== 'selected' || current.id === id) return;
    dispatch({ type: 'tapRow', id });
    requestFocus(current.id);
  };

  const onDragStart = (id: string) => {
    armPostDragClickGuard();
    dispatch({ type: 'dragStart', id });
  };

  const onDragEnd = () => {
    dispatch({ type: 'dragEnd' });
  };

  // A keyboard pick is put back when focus leaves the list; a null
  // relatedTarget is React moving the focused row's node, not the viewer.
  const onListBlur = (e: ReactFocusEvent<HTMLDivElement>) => {
    if (stateRef.current.mode.kind !== 'picked') return;
    const next = e.relatedTarget;
    if (next === null) return;
    if (next instanceof Node && listRef.current?.contains(next)) return;
    dispatch({ type: 'cancel' });
  };

  const registerGrip = (id: string, el: HTMLButtonElement | null) => {
    if (el) gripsRef.current.set(id, el);
    else gripsRef.current.delete(id);
  };

  const selectedId = mode.kind === 'selected' ? mode.id : null;
  const liftedId = mode.kind === 'picked' || mode.kind === 'dragging' ? mode.id : null;
  const total = shown.length;

  return (
    <div ref={listRef} onPointerDownCapture={pressedInside} onBlur={onListBlur}>
      <Reorder.Group
        as="div"
        axis="y"
        role="list"
        aria-label={ariaLabel}
        values={shown as string[]}
        onReorder={(next) => {
          dispatch({ type: 'dragOrder', order: next });
        }}
        className="flex flex-col gap-0.5"
      >
        {shown.map((id, i) => (
          <ReorderRow
            key={id}
            id={id}
            label={labelOf(id)}
            position={i + 1}
            total={total}
            mark={renderMark(id)}
            trailing={renderTrailing(id)}
            dimmed={dimmed(id)}
            instant={instant}
            lifted={liftedId === id}
            picked={mode.kind === 'picked' && mode.id === id}
            selected={selectedId === id}
            swapWith={selectedId !== null && selectedId !== id ? labelOf(selectedId) : null}
            describedBy={describedBy}
            registerGrip={registerGrip}
            onGripPointerDown={onGripPointerDown}
            onGripClick={onGripClick}
            onGripKeyDown={onGripKeyDown}
            onGripKeyUp={onGripKeyUp}
            onRowTap={onRowTap}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        ))}
      </Reorder.Group>
      <span id={describedBy} className="sr-only">
        {t(HOW_TO_KEY)}
      </span>
      <span className="sr-only" aria-live="polite">
        {live.text ? <span key={live.seq}>{live.text}</span> : null}
      </span>
    </div>
  );
}
