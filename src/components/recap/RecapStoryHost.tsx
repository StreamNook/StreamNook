// App-level mount of the Recap story (D10). The boundary sits inside the open
// condition, so a second open renders fresh after a throw, and a throw closes
// the story (which also releases its media hold) instead of drawing a fallback
// card (X4-m4). `fallbackRender` returns null because this boundary treats
// `fallback={null}` as no fallback at all.
import { lazy, Suspense } from 'react';
import ErrorBoundary from '../ErrorBoundary';
import { useAppStore } from '../../stores/AppStore';

const RecapStory = lazy(() => import('./RecapStory'));

export default function RecapStoryHost({ homeVisible, changelogOpen }: { homeVisible: boolean; changelogOpen: boolean }) {
  const open = useAppStore((s) => s.recapStory);
  const closeRecapStory = useAppStore((s) => s.closeRecapStory);
  if (!open) return null;
  return (
    <ErrorBoundary componentName="RecapStory" fallbackRender={() => null} onError={closeRecapStory}>
      <Suspense fallback={null}>
        <RecapStory year={open.year} homeVisible={homeVisible} changelogOpen={changelogOpen} />
      </Suspense>
    </ErrorBoundary>
  );
}
