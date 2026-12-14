// App-level mount of the Recap story. A throw closes the story (which also releases its media
// hold) instead of drawing a fallback card, and a second open renders fresh.
// `fallbackRender` returns null because this boundary treats `fallback={null}` as no fallback.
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
