// @vitest-environment happy-dom
// The App-level mount (X4-m4): a throw inside the story closes it and
// releases the media hold, the app stays mounted, and a second open renders
// fresh. Also the ErrorBoundary's new onError prop.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({ throwOn: null as number | null }));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  invoke: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));
vi.mock('./RecapStory', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ year }: { year: number }) => {
      if (h.throwOn === year) throw new Error('a broken card');
      return createElement('p', { id: 'story' }, `story ${year}`);
    },
  };
});

import { useAppStore } from '../../stores/AppStore';
import ErrorBoundary from '../ErrorBoundary';
import RecapStoryHost from './RecapStoryHost';

let root: Root;

beforeEach(() => {
  h.throwOn = null;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  document.body.innerHTML = '<div id="app"></div>';
  root = createRoot(document.getElementById('app')!);
  useAppStore.setState({ recapStory: null, recapAudioHeld: false });
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
});

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

function App() {
  return (
    <>
      <p id="sibling">the rest of the app</p>
      <RecapStoryHost homeVisible changelogOpen={false} />
    </>
  );
}

describe('RecapStoryHost', () => {
  it('a throw closes the story and releases the hold; the app stays; a second open renders', async () => {
    act(() => root.render(<App />));
    h.throwOn = 2026;
    act(() => useAppStore.setState({ recapStory: { year: 2026 }, recapAudioHeld: true }));
    await flush();
    expect(useAppStore.getState().recapStory).toBeNull();
    expect(useAppStore.getState().recapAudioHeld).toBe(false);
    expect(document.getElementById('sibling')).not.toBeNull();
    expect(document.getElementById('story')).toBeNull();

    h.throwOn = null;
    act(() => useAppStore.getState().openRecapStory(2025));
    await flush();
    expect(document.getElementById('story')?.textContent).toBe('story 2025');
  });

  it('draws nothing while no story is open', async () => {
    act(() => root.render(<App />));
    await flush();
    expect(document.getElementById('story')).toBeNull();
  });
});

describe('ErrorBoundary onError', () => {
  function Thrower(): never {
    throw new Error('boom');
  }

  it('is called once when the boundary catches', () => {
    const onError = vi.fn();
    act(() =>
      root.render(
        <ErrorBoundary componentName="Test" fallbackRender={() => null} onError={onError}>
          <Thrower />
        </ErrorBoundary>,
      ),
    );
    expect(onError).toHaveBeenCalledTimes(1);
  });
  // Catches: today the boundary has no onError and never calls it.
});
