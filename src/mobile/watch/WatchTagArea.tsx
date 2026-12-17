// The watch header's tag line and its "every tag" sheet (SN-298, phone). A leaf
// of its own, so opening the sheet re-renders this alone, never MobilePlayer.
// A chip, or a pill in the sheet, opens the Tag screen on that tag (the player
// shrinks so the stream keeps playing).
import React, { useCallback, useState } from 'react';
import { MobileSheet } from '../ui/MobileSheet';
import { useMobileNavStore } from '../navStore';
import { TAG_COPY_KEYS, tagChipLabel } from '../../utils/streamTags';
import { WatchTagLine } from './WatchTagLine';
import { useT } from '../../i18n';

export const WatchTagArea: React.FC<{
  tags: readonly string[];
  variant: 'inline' | 'line';
  category?: string;
}> = ({ tags, variant, category }) => {
  const t = useT();
  const [tagSheetOpen, setTagSheetOpen] = useState(false);
  const openTag = useCallback((tag: string) => useMobileNavStore.getState().openTagScreen([tag]), []);
  const showAll = useCallback(() => setTagSheetOpen(true), []);

  return (
    <>
      <WatchTagLine tags={tags} variant={variant} category={category} onOpen={openTag} onShowAll={showAll} />
      {/* The sheet portals out of the player, but React still bubbles its taps
          up the player's tree: they stop here, so a tap in the sheet never
          toggles the player's controls. */}
      <span className="contents" onClick={(e) => e.stopPropagation()}>
        <MobileSheet open={tagSheetOpen} onClose={() => setTagSheetOpen(false)} title={t(TAG_COPY_KEYS.screenTitle)}>
          <div className="flex flex-wrap gap-2 pb-2">
            {tags.map((tag, i) => (
              <button
                key={`${i}:${tag}`}
                type="button"
                aria-label={tagChipLabel(tag, t)}
                onClick={() => {
                  setTagSheetOpen(false);
                  openTag(tag);
                }}
                className="flex h-9 items-center rounded-full bg-surface px-3.5 text-[14px] font-semibold text-textPrimary active:opacity-70"
              >
                {tag}
              </button>
            ))}
          </div>
        </MobileSheet>
      </span>
    </>
  );
};
