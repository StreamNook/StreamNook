// The Tag page's "Add a tag" field. Rust answers the typed text (useStreamTagSearch); Enter picks
// only from the answer for exactly this text, waits for it when it has not landed, and otherwise
// hands the owner a hint line. No positioned wrapper around the dropdown: the owner's slot is the
// containing block, so it sits directly under the slot and over the page below.
import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useStreamTagSearch } from '../../hooks/useStreamTagSearch';
import { ENTER_HINT_KEYS, enterPick, TAG_COPY_KEYS } from '../../utils/streamTags';
import { TagSuggestionList } from './TagSuggestionList';
import { useT } from '../../i18n';

export interface StreamTagSearchBoxProps {
    onPick: (tag: string) => void;
    /** Escape (`refocus` true: focus returns to the button that opened the box)
     *  or Backspace on an empty field (`refocus` false). */
    onClose: (refocus: boolean) => void;
    /** An Enter that found nothing: the words for the owner's hint slot. */
    onHint: (text: string) => void;
}

export function StreamTagSearchBox({ onPick, onClose, onHint }: StreamTagSearchBoxProps) {
    const t = useT();
    const [query, setQuery] = useState('');
    const view = useStreamTagSearch({ query, limit: 8, enabled: true, debounceMs: 250 });
    const pendingEnter = useRef<string | null>(null);

    useEffect(() => {
        const text = pendingEnter.current;
        if (text === null) return;
        if (text !== query) {
            pendingEnter.current = null;
            return;
        }
        const pick = enterPick(view, text);
        if (pick.kind === 'wait') return;
        pendingEnter.current = null;
        if (pick.kind === 'pick') onPick(pick.tag);
        else onHint(t(ENTER_HINT_KEYS[pick.why]));
    }, [view, query, onPick, onHint, t]);

    const shown = view !== null && (view.labels.length > 0 || view.typed !== null || view.failed === true);

    return (
        <>
            <div className="relative h-8">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-textSecondary pointer-events-none" />
                <input
                    autoFocus
                    type="text"
                    value={query}
                    aria-label={t(TAG_COPY_KEYS.addTag)}
                    placeholder={t(TAG_COPY_KEYS.searchTags)}
                    onChange={(e) => {
                        pendingEnter.current = null;
                        setQuery(e.target.value);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            const pick = enterPick(view, query);
                            if (pick.kind === 'pick') onPick(pick.tag);
                            else if (pick.kind === 'none') onHint(t(ENTER_HINT_KEYS[pick.why]));
                            else pendingEnter.current = query;
                        } else if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            onClose(true);
                        } else if (e.key === 'Backspace' && query === '') {
                            onClose(false);
                        }
                    }}
                    className="glass-input !rounded-lg h-8 w-full pl-8 pr-2 text-sm text-textPrimary placeholder-textSecondary/50 outline-none"
                />
            </div>
            {shown && (
                <div
                    data-tag-dropdown
                    className="absolute top-full left-0 right-0 mt-1 z-30 rounded-lg overflow-hidden border border-white/10 bg-glass-ink/95 backdrop-blur-3xl shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
                >
                    <TagSuggestionList
                        heading={t('stream-tag-search-box-matching', { query: query.trim() })}
                        labels={view.labels}
                        typed={view.typed}
                        failed={view.failed === true}
                        onPick={onPick}
                    />
                </div>
            )}
        </>
    );
}
