import { useTooltipStore, type TooltipSlotState } from "../../stores/TooltipStore";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useState, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { NameColorToneContext } from "../../hooks/useNameColor";
import { useOverVideoStyle } from "../../mobile/chat/overVideo";

// Every tooltip skin is dark glass (this one, the stream hover card, the
// member card), in every theme. In a light theme the bubble takes Frosted
// Glass's color variables, the way chat over video does, so text written with
// the theme's tokens (text-textPrimary, text-warning...) reads light on it
// instead of the light theme's dark ink. A dark theme is untouched.
const DEFAULT_TOOLTIP_CONTAINER_CLASS =
  "rounded-md bg-glass-ink/80 px-2.5 py-1.5 text-xs font-medium text-textPrimary shadow-xl backdrop-blur-xl border border-white/10 max-w-xs break-words pointer-events-none text-center leading-tight";

// A plain label that wraps splits into even lines instead of leaving one word
// alone on the second. Not for rich content: its left-aligned lines would get
// shorter while the bubble kept its width, leaving a gap down the right side.
const PLAIN_LABEL_CLASS = `${DEFAULT_TOOLTIP_CONTAINER_CLASS} text-balance`;

interface TooltipBubbleProps {
  slot: TooltipSlotState;
  slotKey: string;
  darkInk: React.CSSProperties | undefined;
}

const TooltipBubble = ({ slot, slotKey, darkInk }: TooltipBubbleProps) => {
  const { isVisible, content, rect, side: initialSide, containerClassName, gap } = slot;
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const measuredNodeRef = useRef<HTMLDivElement | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    return () => {
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
    };
  }, []);

  const syncSize = useCallback((node: HTMLDivElement, entry?: ResizeObserverEntry) => {
    const w = node.offsetWidth || Math.round(entry?.contentRect?.width ?? 0);
    const h = node.offsetHeight || Math.round(entry?.contentRect?.height ?? 0);
    setDimensions((prev) =>
      prev.width === w && prev.height === h ? prev : { width: w, height: h },
    );
  }, []);

  useLayoutEffect(() => {
    if (!isVisible || !measuredNodeRef.current) return;
    syncSize(measuredNodeRef.current);
  }, [isVisible, content, syncSize]);

  const measureRef = useCallback(
    (node: HTMLDivElement | null) => {
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      measuredNodeRef.current = node;
      if (node === null) {
        setDimensions((prev) =>
          prev.width === 0 && prev.height === 0 ? prev : { width: 0, height: 0 },
        );
        return;
      }

      syncSize(node);
      if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver((entries) => {
          syncSize(node, entries[0]);
        });
        observer.observe(node);
        resizeObserverRef.current = observer;
      }
    },
    [syncSize],
  );

  // Where the tooltip sits (anchor point plus a static percentage translate),
  // and the few pixels it drifts in from, toward the element. The drift is a
  // fixed distance, not a share of the tooltip's height: a tall emote preview
  // must not start out underneath the emote.
  let x = 0;
  let y = 0;
  let animateX = "-50%";
  let animateY = "-50%";
  let driftX = 0;
  let driftY = 0;

  if (rect) {
    const GAP = gap ?? 8;
    const DRIFT = 6;
    let currentSide = initialSide;

    const applyTop = () => {
      x = rect.left + rect.width / 2;
      y = rect.top - GAP;
      animateX = "-50%";
      animateY = "-100%";
      driftX = 0;
      driftY = DRIFT;
    };
    const applyBottom = () => {
      x = rect.left + rect.width / 2;
      y = rect.bottom + GAP;
      animateX = "-50%";
      animateY = "0%";
      driftX = 0;
      driftY = -DRIFT;
    };
    const applyLeft = () => {
      x = rect.left - GAP;
      y = rect.top + rect.height / 2;
      animateX = "-100%";
      animateY = "-50%";
      driftX = DRIFT;
      driftY = 0;
    };
    const applyRight = () => {
      x = rect.right + GAP;
      y = rect.top + rect.height / 2;
      animateX = "0%";
      animateY = "-50%";
      driftX = -DRIFT;
      driftY = 0;
    };

    switch (currentSide) {
      case "top": applyTop(); break;
      case "bottom": applyBottom(); break;
      case "left": applyLeft(); break;
      case "right": applyRight(); break;
    }

    if (dimensions.width > 0 && dimensions.height > 0) {
      const padding = 12;
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;
      const spaceAbove = rect.top - GAP - padding;
      const spaceBelow = windowHeight - rect.bottom - GAP - padding;
      const spaceLeft = rect.left - GAP - padding;
      const spaceRight = windowWidth - rect.right - GAP - padding;

      if (currentSide === "top" && y - dimensions.height < padding && spaceBelow > spaceAbove) {
        applyBottom();
        currentSide = "bottom";
      } else if (currentSide === "bottom" && y + dimensions.height > windowHeight - padding && spaceAbove > spaceBelow) {
        applyTop();
        currentSide = "top";
      } else if (currentSide === "left" && x - dimensions.width < padding && spaceRight > spaceLeft) {
        applyRight();
        currentSide = "right";
      } else if (currentSide === "right" && x + dimensions.width > windowWidth - padding && spaceLeft > spaceRight) {
        applyLeft();
        currentSide = "left";
      }

      const maxLeft = Math.max(padding, windowWidth - padding - dimensions.width);
      const maxTop = Math.max(padding, windowHeight - padding - dimensions.height);

      if (currentSide === "top" || currentSide === "bottom") {
        const clampedTop =
          currentSide === "bottom"
            ? Math.min(Math.max(y, padding), maxTop)
            : Math.min(Math.max(y - dimensions.height, padding), maxTop);
        y = currentSide === "bottom" ? clampedTop : clampedTop + dimensions.height;

        const clampedLeft = Math.min(Math.max(x - dimensions.width / 2, padding), maxLeft);
        x = clampedLeft + dimensions.width / 2;
      } else {
        const clampedLeft =
          currentSide === "right"
            ? Math.min(Math.max(x, padding), maxLeft)
            : Math.min(Math.max(x - dimensions.width, padding), maxLeft);
        x = currentSide === "right" ? clampedLeft : clampedLeft + dimensions.width;

        const clampedTop = Math.min(Math.max(y - dimensions.height / 2, padding), maxTop);
        y = clampedTop + dimensions.height / 2;
      }
    }
  }

  return (
    <AnimatePresence>
      {isVisible && content && rect && (
        // The outer node holds the final placement; only the inner one
        // animates, so the motion is a short drift, never a slide across
        // the tooltip's own height.
        <motion.div
          key={slotKey}
          style={{
            position: "absolute",
            left: `${x}px`,
            top: `${y}px`,
            x: animateX,
            y: animateY,
          }}
          className="pointer-events-none"
        >
          <motion.div
            ref={measureRef}
            initial={{ opacity: 0, scale: 0.97, x: driftX, y: driftY }}
            animate={{
              opacity: 1,
              scale: 1,
              x: 0,
              y: 0,
              transition: { duration: 0.09, ease: "easeOut" },
            }}
            exit={{
              opacity: 0,
              scale: 0.97,
              transition: { duration: 0.06, ease: "easeIn" },
            }}
            className="pointer-events-none"
          >
            {/* The chrome (including backdrop-blur) sits on a STATIC child, not
                on the animated node above. A backdrop-filter on the element that
                is being transformed keeps the animation off the compositor and
                forces a per-frame re-raster - and this fires on every hover over
                any emote, badge or username in the scrolling chat list. Same
                split as MajorCologneChrome.css. */}
            <div
              className={
                containerClassName ??
                (typeof content === "string" ? PLAIN_LABEL_CLASS : DEFAULT_TOOLTIP_CONTAINER_CLASS)
              }
              style={darkInk}
            >
              {/* Names inside are drawn on dark glass, whatever the theme. */}
              <NameColorToneContext.Provider value={true}>
                {content}
              </NameColorToneContext.Provider>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const TooltipManager = () => {
  const isVisible = useTooltipStore((s) => s.isVisible);
  const content = useTooltipStore((s) => s.content);
  const rect = useTooltipStore((s) => s.rect);
  const side = useTooltipStore((s) => s.side);
  const containerClassName = useTooltipStore((s) => s.containerClassName);
  const gap = useTooltipStore((s) => s.gap);
  const triggerId = useTooltipStore((s) => s.triggerId);
  const card = useTooltipStore((s) => s.card);
  const darkInk = useOverVideoStyle(true);
  const anyVisible = isVisible || card.isVisible;

  useEffect(() => {
    if (!anyVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        useTooltipStore.getState().hideTooltip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyVisible]);

  if (typeof document === "undefined") {
    return null;
  }

  const defaultSlot: TooltipSlotState = {
    isVisible,
    content,
    rect,
    side,
    containerClassName,
    gap,
    triggerId,
  };

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[var(--sn-z-tooltip)]"
      style={{ isolation: "isolate" }}
    >
      <TooltipBubble slot={card} slotKey="tooltip-card" darkInk={darkInk} />
      <TooltipBubble slot={defaultSlot} slotKey="tooltip" darkInk={darkInk} />
    </div>,
    document.body
  );
};
