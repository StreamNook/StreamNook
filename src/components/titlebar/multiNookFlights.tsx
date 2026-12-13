// The dot that flies from a card to the MultiNook button as a stream joins the grid, and
// back out when one is recalled. Whatever stands for MultiNook in the title bar hosts it.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { LayoutGrid, Undo2 } from 'lucide-react';
import { usemultiNookStore } from '../../stores/multiNookStore';

const FlyingDot = ({ startX, startY, targetX, targetY }: { startX: number, startY: number, targetX: number, targetY: number }) => {
    const [isFlying, setIsFlying] = useState(false);

    useEffect(() => {
        // Two frames, not a timer. A transition only runs if the browser has
        // actually PAINTED the start state first, and a 10ms timeout can fire
        // before that paint on a busy frame -- which is exactly the frame this
        // fires on, right after a card click and a store update. When it loses
        // that race the element is simply born at its destination and there is
        // no travel at all, which is half of what the stutter was.
        let second = 0;
        const first = requestAnimationFrame(() => {
            second = requestAnimationFrame(() => setIsFlying(true));
        });
        return () => {
            cancelAnimationFrame(first);
            cancelAnimationFrame(second);
        };
    }, []);

    return (
        <div 
            className="fixed z-[9999] pointer-events-none flex h-5 w-5 items-center justify-center rounded-full bg-red-500 shadow-[0_0_15px_color-mix(in_srgb,var(--color-live)_80%,transparent)]"
            // Moved with `transform`, not `left`/`top`.
            //
            // left/top are LAYOUT properties: the browser has to run layout and
            // paint for every frame of the flight, on the main thread, competing
            // with the React render and the store update that just fired. A
            // transform is handled by the compositor and touches neither.
            //
            // `transition: all` made it worse again by putting every animatable
            // property on the clock, box-shadow included, and this element
            // carries a 15px glow. Naming the two that actually change means the
            // shadow is rasterized once instead of every frame.
            style={{
                left: startX,
                top: startY,
                transform: isFlying
                    ? `translate3d(${targetX - startX}px, ${targetY - startY}px, 0) scale(0.3)`
                    : 'translate3d(0, 0, 0) scale(1)',
                opacity: isFlying ? 0.3 : 1,
                transition:
                    'transform 500ms cubic-bezier(0.25, 1, 0.5, 1),' +
                    ' opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)',
                willChange: 'transform, opacity',
            }}
        >
           <LayoutGrid size={12} className="text-white" />
        </div>
    );
};

const ReverseFlyingDot = ({ startX, startY, targetX, targetY }: { startX: number, startY: number, targetX: number, targetY: number }) => {
    const [isFlying, setIsFlying] = useState(false);

    useEffect(() => {
        // Two frames, not a timer. A transition only runs if the browser has
        // actually PAINTED the start state first, and a 10ms timeout can fire
        // before that paint on a busy frame -- which is exactly the frame this
        // fires on, right after a card click and a store update. When it loses
        // that race the element is simply born at its destination and there is
        // no travel at all, which is half of what the stutter was.
        let second = 0;
        const first = requestAnimationFrame(() => {
            second = requestAnimationFrame(() => setIsFlying(true));
        });
        return () => {
            cancelAnimationFrame(first);
            cancelAnimationFrame(second);
        };
    }, []);

    return (
        <div 
            className="fixed z-[9999] pointer-events-none flex h-5 w-5 items-center justify-center rounded-full bg-accent shadow-[0_0_15px_rgba(var(--color-accent-rgb),0.8)]"
            // Moved with `transform`, not `left`/`top`.
            //
            // left/top are LAYOUT properties: the browser has to run layout and
            // paint for every frame of the flight, on the main thread, competing
            // with the React render and the store update that just fired. A
            // transform is handled by the compositor and touches neither.
            //
            // `transition: all` made it worse again by putting every animatable
            // property on the clock, box-shadow included, and this element
            // carries a 15px glow. Naming the two that actually change means the
            // shadow is rasterized once instead of every frame.
            style={{
                left: startX,
                top: startY,
                transform: isFlying
                    ? `translate3d(${targetX - startX}px, ${targetY - startY}px, 0) scale(1)`
                    : 'translate3d(0, 0, 0) scale(0.3)',
                opacity: isFlying ? 1 : 0.3,
                transition:
                    'transform 500ms cubic-bezier(0.25, 1, 0.5, 1),' +
                    ' opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)',
                willChange: 'transform, opacity',
            }}
        >
           <Undo2 size={10} className="text-white" />
        </div>
    );
};

export function useMultiNookFlights(buttonRef: RefObject<HTMLElement | null>, onLanded?: () => void): ReactNode {
    const flyingAnimation = usemultiNookStore((s) => s.flyingAnimation);
    const recallAnimation = usemultiNookStore((s) => s.recallAnimation);
    const landed = useRef(onLanded);
    useEffect(() => {
        landed.current = onLanded;
    });
    const [flyingDots, setFlyingDots] = useState<Array<{ id: number, startX: number, startY: number, targetX: number, targetY: number }>>([]);
    const [reverseDots, setReverseDots] = useState<Array<{ id: number, startX: number, startY: number, targetX: number, targetY: number }>>([]);

    useEffect(() => {
        if (flyingAnimation && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            const targetX = rect.right - 10;
            const targetY = rect.top - 5;
            
            const newDot = {
                id: flyingAnimation.id,
                startX: flyingAnimation.x,
                startY: flyingAnimation.y,
                targetX,
                targetY
            };
            
            setFlyingDots(prev => [...prev, newDot]);
            
            setTimeout(() => {
                setFlyingDots(prev => prev.filter(d => d.id !== newDot.id));
                landed.current?.();
            }, 500); 
        }
    }, [flyingAnimation, buttonRef]);

    useEffect(() => {
        if (recallAnimation) {
            const newDot = {
                id: recallAnimation.id,
                startX: recallAnimation.sourceX,
                startY: recallAnimation.sourceY,
                targetX: recallAnimation.targetX,
                targetY: recallAnimation.targetY,
            };
            
            queueMicrotask(() => setReverseDots(prev => [...prev, newDot]));
            
            setTimeout(() => {
                setReverseDots(prev => prev.filter(d => d.id !== newDot.id));
            }, 600);
        }
    }, [recallAnimation]);

    return (
        <>
            {flyingDots.length > 0 && typeof document !== 'undefined' && createPortal(
                flyingDots.map(dot => (
                    <FlyingDot key={dot.id} {...dot} />
                )),
                document.body
            )}
            {reverseDots.length > 0 && typeof document !== 'undefined' && createPortal(
                reverseDots.map(dot => (
                    <ReverseFlyingDot key={dot.id} {...dot} />
                )),
                document.body
            )}
        </>
    );
}
