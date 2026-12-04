// The You tab's Twitch Recap section: every year as a cover, any day of the
// year (the Following card only shows in its season). A cover opens the story
// as the same full-screen cover sheet the Following card uses, with the same
// close rules. With no Recap years, nothing shows.
import React, { useCallback, useRef, useState } from 'react';
import { RecapShelf } from '../../components/recap/RecapShelf';
import { useRecapShelf } from '../../components/recap/useRecapShelf';
import { MobileSheet } from '../ui/MobileSheet';
import { RecapPhoneStory } from './RecapPhoneStory';
import { useRecapStoryCloseRules } from './useRecapStoryCloseRules';

export const RecapYouSection: React.FC = () => {
  const years = useRecapShelf();
  const [story, setStory] = useState<{ year: number; seq: number } | null>(null);
  const opens = useRef(0);
  const closeStory = useCallback(() => setStory(null), []);
  useRecapStoryCloseRules(story !== null, closeStory);

  if (years.length === 0 && story === null) return null;
  return (
    <>
      {years.length > 0 && (
        <>
          <div className="text-[12px] font-semibold text-textMuted uppercase tracking-wide px-4 mb-1">Twitch Recap</div>
          <div className="mb-4">
            <RecapShelf
              bleed
              years={years}
              onOpen={(year) => {
                opens.current += 1;
                setStory({ year, seq: opens.current });
              }}
            />
          </div>
        </>
      )}
      <MobileSheet open={story !== null} cover onClose={closeStory}>
        {story && <RecapPhoneStory key={story.seq} initialYear={story.year} onClose={closeStory} />}
      </MobileSheet>
    </>
  );
};
