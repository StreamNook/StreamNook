import { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { LayoutGrid, MessagesSquare } from 'lucide-react';
import { Queue } from 'phosphor-react';

import { useAppStore } from '../../stores/AppStore';
import { usemultiNookStore } from '../../stores/multiNookStore';
import { useStreamQueueStore } from '../../stores/streamQueueStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import { Logger } from '../../utils/logger';
import { fitCount } from '../../utils/fitNumber';
import { Tooltip } from '../ui/Tooltip';
import { StreamQueuePopover } from '../StreamQueuePopover';
import { useMultiNookFlights } from './multiNookFlights';

// The window actions in the title bar (MultiNook, MultiChat). Icons rather than
// labels: the words cost about 170px, enough to push the left cluster into the
// Dynamic Island, which owns dead centre and expands over whatever is beside it.

export const MultiNookToggle = () => {
    const { toggleMultiNook } = usemultiNookStore.getState();
    const { isMultiNookActive, slots } = usemultiNookStore(
        useShallow((s) => ({
            isMultiNookActive: s.isMultiNookActive,
            slots: s.slots,
        })),
    );
    // Action only, stable for the store's lifetime: no subscription needed.
    const { toggleHome } = useAppStore.getState();
    const [animateBadge, setAnimateBadge] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const flights = useMultiNookFlights(buttonRef, () => {
        setAnimateBadge(true);
        setTimeout(() => setAnimateBadge(false), 200);
    });

    return (
        <>
            <Tooltip content={isMultiNookActive ? 'Return to MultiNook' : 'Enter MultiNook'} side="bottom">
                <button
                    id="multinook-return-button"
                    ref={buttonRef}
                    onClick={() => {
                        if (isMultiNookActive) {
                            toggleHome();
                        } else {
                            toggleMultiNook();
                        }
                    }}
                    data-tauri-drag-region="false"
                    className={`titlebar-icon-btn relative ${isMultiNookActive ? 'is-active' : ''}`}
                >
                    <LayoutGrid size={17} />
                    {!isMultiNookActive && slots.length > 0 && (
                        <span 
                            className={`absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full glass-button !bg-error/30 text-[9px] font-extrabold text-white !shadow-[0_2px_10px_color-mix(in_srgb,var(--color-error)_40%,transparent),inset_0_1px_rgba(255,255,255,0.2)] z-50 ${
                                animateBadge ? 'scale-150 ring-2 ring-error transition-transform duration-200' : 'scale-100 transition-transform duration-500'
                            }`}
                        >
                            {slots.length}
                        </span>
                    )}
                </button>
            </Tooltip>
            {flights}
        </>
    );
};

// The count badge mirrors MultiNook's: channels currently popped out, which main
// tracks through the `channelsInPopouts` aggregate the popout broadcasts.
export const MultiChatButton = () => {
    const channelsInPopouts = useAppStore((s) => s.channelsInPopouts);
    const count = channelsInPopouts.size;
    const active = count > 0;

    const handleOpen = async () => {
        try {
            const { openMultiChatWindow } = await import('../../utils/multichatWindow');
            await openMultiChatWindow({});
        } catch (err) {
            Logger.error('[TitleBar] openMultiChatWindow failed:', err);
        }
    };

    return (
        <Tooltip content="Open MultiChat" side="bottom">
            <button
                onClick={handleOpen}
                data-tauri-drag-region="false"
                className={`titlebar-icon-btn relative ${active ? 'is-active' : ''}`}
            >
                <MessagesSquare size={17} />
                {count > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full glass-button !bg-accent/30 text-[9px] font-extrabold text-white !shadow-[0_2px_10px_rgba(var(--color-accent-rgb),0.35),inset_0_1px_rgba(255,255,255,0.2)] z-50">
                        {/* "9+" is the most a 16 px dot holds. */}
                        {fitCount(count, 9)}
                    </span>
                )}
            </button>
        </Tooltip>
    );
};

export const StreamQueueButton = () => {
    const count = useStreamQueueStore((s) => s.items.length);
    const isOpen = useStreamQueueStore((s) => s.isOpen);
    const toggleOpen = useStreamQueueStore((s) => s.toggleOpen);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const active = isOpen || count > 0;

    return (
        <>
            <Tooltip content="Stream Queue" side="bottom" disabled={isOpen} suppressPointerFocus>
                <button
                    ref={buttonRef}
                    type="button"
                    onClick={() => {
                        if (!isOpen) useTooltipStore.getState().hideTooltip();
                        toggleOpen();
                    }}
                    aria-label="Stream Queue"
                    aria-expanded={isOpen}
                    aria-haspopup="dialog"
                    data-tauri-drag-region="false"
                    className={`titlebar-icon-btn relative ${active ? 'is-active' : ''}`}
                >
                    <Queue size={17} />
                    {count > 0 && (
                        <span className="absolute top-0 right-0 flex h-3.5 min-w-[14px] px-0.5 items-center justify-center rounded-full glass-button !bg-accent/30 text-[9px] font-extrabold text-white [html[data-theme-tone=light]_&]:text-textPrimary tabular-nums !shadow-[0_2px_10px_rgba(var(--color-accent-rgb),0.35),inset_0_1px_rgba(255,255,255,0.2)] z-50">
                            {fitCount(count, 9)}
                        </span>
                    )}
                </button>
            </Tooltip>
            <StreamQueuePopover anchorRef={buttonRef} />
        </>
    );
};

