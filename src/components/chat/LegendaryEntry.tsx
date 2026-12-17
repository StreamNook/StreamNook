// The emote menu's way into the Emote Collection: the collection gem, or the
// whole glyph turned into the Emote Chest while chests or opened results wait
// (never a mark on its corner). Rust words its label, which carries the counts.
import { Diamond } from 'phosphor-react';
import { Tooltip } from '../ui/Tooltip';
import { GLAZE_PILL } from '../ui/glazeButtons';
import { EmoteChestGlyph } from '../icons/EmoteChestGlyph';
import { IS_MOBILE } from '../../utils/platform';
import { entryShowsChest, type LegendaryStatus } from '../../services/legendaryChests';

export function LegendaryEntryButton({ status, onOpen }: { status: LegendaryStatus; onOpen: () => void }) {
  const chest = entryShowsChest(status);
  return (
    <Tooltip content={status.entry_label} side="top">
      <button
        type="button"
        onClick={onOpen}
        aria-label={status.entry_label}
        data-legendary-entry=""
        data-glyph={chest ? 'chest' : 'gem'}
        className={`${GLAZE_PILL} inline-flex shrink-0 ${IS_MOBILE ? 'h-8 w-8' : 'h-7 w-7'} items-center justify-center`}
      >
        {chest ? <EmoteChestGlyph size={16} className="text-accent-on-surface" /> : <Diamond size={15} weight="bold" aria-hidden />}
      </button>
    </Tooltip>
  );
}
