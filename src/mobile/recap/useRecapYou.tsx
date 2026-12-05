// The You tab's Twitch Recap state: the years (Rust `recap_shelf`, empty while
// signed out), an opener, and the story's full-screen cover sheet (the one the
// Following card uses, with the same close rules) to render once on the tab.
import React, { useCallback, useRef, useState } from 'react';
import { useRecapShelf } from '../../components/recap/useRecapShelf';
import type { RecapShelfYear } from '../../types/recap';
import { MobileSheet } from '../ui/MobileSheet';
import { RecapPhoneStory } from './RecapPhoneStory';
import { useRecapStoryCloseRules } from './useRecapStoryCloseRules';

export function useRecapYou(): { years: readonly RecapShelfYear[]; open: (year: number) => void; sheet: React.ReactNode } {
  const years = useRecapShelf();
  const [story, setStory] = useState<{ year: number; seq: number } | null>(null);
  const opens = useRef(0);
  const closeStory = useCallback(() => setStory(null), []);
  useRecapStoryCloseRules(story !== null, closeStory);
  const open = useCallback((year: number) => {
    opens.current += 1;
    setStory({ year, seq: opens.current });
  }, []);
  const sheet = (
    <MobileSheet open={story !== null} cover onClose={closeStory}>
      {story && <RecapPhoneStory key={story.seq} initialYear={story.year} onClose={closeStory} />}
    </MobileSheet>
  );
  return { years, open, sheet };
}
