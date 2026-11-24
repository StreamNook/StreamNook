// Rows of tag names under a tag box (SN-298, desktop): Rust's matches for the
// typed text, the typed text itself as a last row when Rust offers it, and a
// quiet line when Twitch could not be reached. Every row acts on mouse down
// with preventDefault, so the field keeps focus and its blur never closes the
// list before the press lands. It draws no surface of its own (its owner's
// dropdown is the surface) and nothing at all when it has nothing to say.
import { CornerDownLeft, Tag as TagIcon } from 'lucide-react';
import { TAG_COPY, typedRowLabel } from '../../utils/streamTags';

export interface TagSuggestionListProps {
    heading: string;
    labels: readonly string[];
    /** Rust's typed offer, drawn as the last row; null for none. */
    typed: string | null;
    failed: boolean;
    onPick: (tag: string) => void;
}

export function TagSuggestionList({ heading, labels, typed, failed, onPick }: TagSuggestionListProps) {
    if (labels.length === 0 && !typed && !failed) return null;
    return (
        <div data-tag-suggestions className="py-1">
            <div className="px-3 pt-1.5 pb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-textSecondary/60">
                <TagIcon size={11} className="shrink-0" />
                <span className="truncate">{heading}</span>
            </div>
            {labels.map((tag) => (
                <button
                    key={tag}
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        onPick(tag);
                    }}
                    className="w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 text-textPrimary hover:bg-white/10 transition-colors outline-none"
                >
                    <TagIcon size={13} className="shrink-0 text-textSecondary" />
                    <span className="truncate">{tag}</span>
                </button>
            ))}
            {typed && (
                <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        onPick(typed);
                    }}
                    className="w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 border-t border-white/5 text-textSecondary hover:bg-white/10 hover:text-textPrimary transition-colors outline-none"
                >
                    <CornerDownLeft size={13} className="shrink-0" />
                    <span className="truncate">{typedRowLabel(typed)}</span>
                </button>
            )}
            {failed && <p className="px-3 py-1.5 text-xs text-textSecondary/70">{TAG_COPY.suggestFailed}</p>}
        </div>
    );
}
