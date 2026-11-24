// The Tag page (SN-298): live streams carrying every picked tag, across all
// categories. Home renders it on its 'tag' tab and lends its card renderer, so
// a card here is the card everywhere else; each card's own tag chips toggle
// that tag on this page. The header has a fixed height and nothing in it moves
// the grid: one chip line that scrolls sideways, the "Add a tag" slot at its
// right end (the suggestion dropdown's containing block, drawn over the grid)
// and a hint slot whose words fade in and out. Only the list is keyed on the
// tags, so removing a chip or picking a suggestion never drops the field.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Plus, Tag as TagIcon, X } from 'lucide-react';
import type { TwitchStream } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useTagStreams } from '../../hooks/useTagStreams';
import { favoriteIdOf } from '../../utils/favorites';
import { hasTag } from '../../utils/tagFilter';
import { MAX_PAGE_TAGS, normalizePageTags, TAG_COPY, TAG_HINT_MS, tagLineKey, togglePageTag } from '../../utils/streamTags';
import { StreamTagSearchBox } from '../ui/StreamTagSearchBox';

/** What a card on the Tag page draws under its name: its tags, with the page's picks selected. */
export interface CardTagRow {
    selected: readonly string[];
    onToggle: (tag: string) => void;
}

export interface TagPageProps {
    tags: readonly string[];
    renderCard: (stream: TwitchStream, tagRow: CardTagRow) => ReactNode;
}

const TAG_GRID = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3';

function Spinner({ big }: { big: boolean }) {
    return (
        <div className={`flex justify-center items-center w-full ${big ? 'py-16' : 'py-6'}`}>
            <div className={`animate-spin rounded-full border-b-2 border-accent ${big ? 'h-8 w-8' : 'h-6 w-6'}`} />
        </div>
    );
}

/** One set of tags' list. Mounted under `key={tagLineKey(tags)}`, so a new set
 *  is a new list with its own retry, and no answer for the old set lands here. */
function TagStreamGrid({ tags, renderCard, tagRow }: { tags: readonly string[]; renderCard: TagPageProps['renderCard']; tagRow: CardTagRow }) {
    const { list, moreFailed, loadMore, retry } = useTagStreams(tags);
    const sentinelRef = useRef<HTMLDivElement>(null);
    // A channel hidden from a card's menu leaves this grid at once, as it
    // leaves Home's other grids (Rust leaves it out of every later page).
    const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
    useEffect(() => {
        const onHidden = (e: Event) => {
            const id = (e as CustomEvent<string>).detail;
            setHidden((h) => new Set(h).add(id));
        };
        window.addEventListener('sn:channel-hidden', onHidden);
        return () => window.removeEventListener('sn:channel-hidden', onHidden);
    }, []);

    // More on scroll: a sentinel under the grid, observed while more pages exist.
    useEffect(() => {
        const el = sentinelRef.current;
        if (!el || !list.hasMore) return;
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) loadMore();
            },
            { rootMargin: '0px 0px 600px 0px' },
        );
        io.observe(el);
        return () => io.disconnect();
    }, [list.hasMore, list.streams.length, loadMore]);

    if (list.loading) return <Spinner big />;
    if (list.failed) {
        return (
            <div role="alert" className="flex flex-col items-center text-center py-16 gap-2">
                <p className="text-sm font-semibold text-textPrimary">{TAG_COPY.failTitle}</p>
                <p className="text-xs text-textSecondary">{TAG_COPY.failBody}</p>
                <button type="button" onClick={retry} className="glass-button mt-2 px-4 py-1.5 text-xs font-medium rounded-lg">
                    {TAG_COPY.tryAgain}
                </button>
            </div>
        );
    }
    const streams = hidden.size > 0 ? list.streams.filter((s) => {
              const id = favoriteIdOf(s);
              return id === null || !hidden.has(id);
          }) : list.streams;
    if (streams.length === 0 && !list.hasMore) {
        return (
            <div className="flex justify-center py-16 text-center">
                <p className="text-sm text-textSecondary">{tags.length > 1 ? TAG_COPY.emptyMany : TAG_COPY.emptyOne}</p>
            </div>
        );
    }
    return (
        <>
            <div className={TAG_GRID}>
                <AnimatePresence mode="popLayout" initial={false}>
                    {streams.map((s) => renderCard(s, tagRow))}
                </AnimatePresence>
            </div>
            {list.loadingMore && <Spinner big={false} />}
            {moreFailed && (
                <div className="flex items-center justify-center gap-3 py-6">
                    <p className="text-xs text-textSecondary">{TAG_COPY.failMore}</p>
                    <button type="button" onClick={retry} className="glass-button px-3 py-1 text-xs font-medium rounded-lg">
                        {TAG_COPY.tryAgain}
                    </button>
                </div>
            )}
            {!list.hasMore && !moreFailed && streams.length > 0 && (
                <div className="text-center py-6 w-full">
                    <p className="text-textSecondary text-xs">{TAG_COPY.end}</p>
                </div>
            )}
            <div ref={sentinelRef} className="h-px w-full" aria-hidden="true" />
        </>
    );
}

export function TagPage({ tags, renderCard }: TagPageProps) {
    const [open, setOpen] = useState(false);
    const [hint, setHint] = useState<{ text: string; shown: boolean }>({ text: '', shown: false });
    const [shaking, setShaking] = useState(false);
    const boxRef = useRef<HTMLDivElement>(null);
    const addButtonRef = useRef<HTMLButtonElement>(null);
    const chipLineRef = useRef<HTMLDivElement>(null);
    const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const refocusAdd = useRef(false);

    const showHint = useCallback((text: string) => {
        if (hintTimer.current) clearTimeout(hintTimer.current);
        setHint({ text, shown: true });
        hintTimer.current = setTimeout(() => {
            hintTimer.current = null;
            setHint((h) => ({ ...h, shown: false }));
        }, TAG_HINT_MS);
    }, []);
    useEffect(
        () => () => {
            if (hintTimer.current) clearTimeout(hintTimer.current);
        },
        [],
    );

    // A sixth tag: the chip line shakes once and says why.
    const refuse = useCallback(() => {
        setShaking(true);
        showHint(TAG_COPY.tooMany);
    }, [showHint]);

    const closeBox = useCallback((refocus: boolean) => {
        refocusAdd.current = refocus;
        setOpen(false);
    }, []);
    // Escape hands focus back to "Add a tag" once the button is back.
    useLayoutEffect(() => {
        if (open || !refocusAdd.current) return;
        refocusAdd.current = false;
        addButtonRef.current?.focus();
    }, [open]);
    const markInside = useOutsidePress(open, [boxRef, addButtonRef], () => closeBox(false));

    // The vertical wheel scrolls the chip line sideways while it overflows and
    // can still move that way; at either end, or with nothing to scroll, the
    // event goes on and the page scrolls. Not React's onWheel: that listener is
    // passive and cannot preventDefault.
    useEffect(() => {
        const el = chipLineRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            if (e.deltaX !== 0 || e.deltaY === 0) return;
            const max = el.scrollWidth - el.clientWidth;
            if (max <= 0) return;
            const next = Math.max(0, Math.min(max, el.scrollLeft + e.deltaY));
            if (next === el.scrollLeft) return;
            e.preventDefault();
            el.scrollLeft = next;
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    const pickFromBox = useCallback(
        (tag: string) => {
            if (hasTag(tags, tag)) {
                closeBox(false);
                return;
            }
            const next = normalizePageTags([...tags, tag]);
            if (next.length > MAX_PAGE_TAGS || !useAppStore.getState().setTagPageTags(next)) {
                refuse();
                return;
            }
            closeBox(false);
        },
        [tags, closeBox, refuse],
    );

    const onCardToggle = useCallback(
        (tag: string) => {
            const step = togglePageTag(tags, tag);
            if (step.refused) {
                refuse();
                return;
            }
            useAppStore.getState().setTagPageTags(step.tags);
        },
        [tags, refuse],
    );

    // Removing the last chip leaves the page (setTagPageTags([]) goes back).
    const removeTag = (tag: string) => {
        useAppStore.getState().setTagPageTags(tags.filter((t) => t !== tag));
    };

    const tagRow: CardTagRow = { selected: tags, onToggle: onCardToggle };

    return (
        <div className="relative">
            <div data-tag-header className="relative z-30 h-[84px] flex flex-col justify-center gap-2 mb-2">
                <div className="h-7 flex items-center gap-2 min-w-0">
                    <TagIcon size={16} className="shrink-0 text-accent" />
                    <h2 className="text-base font-semibold text-textPrimary truncate">{TAG_COPY.pageTitle}</h2>
                    <span
                        data-tag-hint
                        aria-live="polite"
                        className="ml-auto w-40 shrink-0 truncate text-right text-xs text-textSecondary transition-opacity duration-200"
                        style={{ opacity: hint.shown ? 1 : 0 }}
                    >
                        {hint.text}
                    </span>
                </div>
                <div className="h-9 flex items-center gap-2 min-w-0">
                    <div
                        ref={chipLineRef}
                        data-tag-chip-line
                        onAnimationEnd={() => setShaking(false)}
                        className={`flex-1 min-w-0 overflow-x-auto whitespace-nowrap scrollbar-none ${shaking ? 'sn-refuse-shake' : ''}`}
                    >
                        {tags.map((tag) => (
                            <span
                                key={tag}
                                className="inline-flex items-center gap-1 h-7 mr-1.5 pl-2.5 pr-1 align-middle rounded-full bg-accent/15 border border-accent/25 text-accent text-xs font-semibold"
                            >
                                <span>{tag}</span>
                                <button
                                    type="button"
                                    aria-label={`Remove ${tag}`}
                                    onClick={() => removeTag(tag)}
                                    className="flex items-center justify-center w-5 h-5 rounded-full text-accent/80 hover:text-accent hover:bg-accent/20 transition-colors"
                                >
                                    <X size={12} />
                                </button>
                            </span>
                        ))}
                    </div>
                    <div ref={boxRef} data-tag-add-slot onPointerDownCapture={markInside} className="relative w-56 shrink-0">
                        {open ? (
                            <StreamTagSearchBox onPick={pickFromBox} onClose={closeBox} onHint={showHint} />
                        ) : (
                            <button
                                ref={addButtonRef}
                                type="button"
                                onClick={() => setOpen(true)}
                                className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full glass-button text-xs font-medium text-textSecondary hover:text-textPrimary transition-colors"
                            >
                                <Plus size={13} />
                                {TAG_COPY.addTag}
                            </button>
                        )}
                    </div>
                </div>
            </div>
            <TagStreamGrid key={tagLineKey(tags)} tags={tags} renderCard={renderCard} tagRow={tagRow} />
        </div>
    );
}
