// The emote menu's way into the Emote Collection: always an official 3D Emote
// Chest (bursting open when results wait, gold for paid chests, silver for free
// chests, and a calm silver chest while idle). Rust words its label with counts.
import { Tooltip } from '../ui/Tooltip';
import { GLAZE_PILL } from '../ui/glazeButtons';
import { EmoteChestGlyph } from '../icons/EmoteChestGlyph';
import { IS_MOBILE } from '../../utils/platform';
import { entryShowsChest, type LegendaryStatus } from '../../services/legendaryChests';

type ChestEntryState = 'open' | 'paid' | 'free' | 'idle';

function chestEntryState(status: LegendaryStatus): ChestEntryState {
  if (status.results_waiting) return 'open';
  if (status.chests.paid > 0) return 'paid';
  if (status.chests.free + status.chests.ftue > 0) return 'free';
  return 'idle';
}

export function LegendaryEntryButton({ status, onOpen }: { status: LegendaryStatus; onOpen: () => void }) {
  const ready = entryShowsChest(status);
  const state = chestEntryState(status);
  const open = state === 'open';
  const chestKind = state === 'paid' || state === 'open' ? 'paid' : 'free';

  return (
    <Tooltip content={status.entry_label} side="top">
      <button
        type="button"
        onClick={onOpen}
        aria-label={status.entry_label}
        data-legendary-entry=""
        data-glyph="chest"
        data-chest-state={state}
        data-ready={ready ? 'true' : 'false'}
        className={`${GLAZE_PILL} inline-flex shrink-0 ${IS_MOBILE ? 'h-8 w-8' : 'h-7 w-7'} items-center justify-center ${
          ready ? '!border-warning/40' : ''
        }`}
      >
        <EmoteChestGlyph
          variant="artwork"
          chestKind={chestKind}
          open={open}
          active={ready}
          size={IS_MOBILE ? 22 : 20}
          className={ready ? '' : 'opacity-80 transition-opacity hover:opacity-100'}
        />
      </button>
    </Tooltip>
  );
}
