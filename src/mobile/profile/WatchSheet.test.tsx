// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ownerFixture from '../../components/profile/watch/fixtures/owner.json';
import noneFixture from '../../components/profile/watch/fixtures/none.json';
import type { WatchAnswer } from '../../components/profile/watch/watchStatsView';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('../../services/supabaseService', () => ({
  getProfilePrefs: vi.fn(async () => ({ hiddenSections: [] })),
}));
vi.mock('../../utils/lowPower', () => ({
  useFlat: () => false,
  useLowPower: () => false,
}));
vi.mock('../ui/MobileSheet', () => ({
  MobileSheet: ({
    open,
    fill,
    title,
    children,
  }: {
    open: boolean;
    fill?: boolean;
    title?: string;
    children?: React.ReactNode;
  }) =>
    open ? (
      <div data-testid="sheet" data-fill={fill ? 'true' : 'false'}>
        <header>{title}</header>
        {children}
      </div>
    ) : null,
}));

import { WatchSheet } from './WatchSheet';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  invokeMock.mockReset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
});

describe('WatchSheet', () => {
  it('uses fill MobileSheet with title once, renders loading, none, error+retry, and re-asks on reopen', async () => {
    const first = deferred<WatchAnswer>();
    invokeMock.mockReturnValueOnce(first.promise);

    await act(async () => {
      root.render(<WatchSheet watch={{ seq: 1 }} expectedId="123456789" onClose={() => {}} />);
    });
    const sheet = container.querySelector('[data-testid="sheet"]');
    expect(sheet?.getAttribute('data-fill')).toBe('true');
    expect(container.querySelector('[data-watch-loading="true"]')).toBeTruthy();

    await act(async () => {
      first.resolve(ownerFixture as WatchAnswer);
    });
    // Title "How you watch" appears once (in the sheet header, not repeated in section).
    expect(container.textContent?.match(/How you watch/g)).toHaveLength(1);
    expect(container.textContent).toContain('only you see these');
    expect(container.textContent).toContain('This month');

    // Reopen with seq 2 -> asks again; `none` shows empty band line.
    invokeMock.mockResolvedValueOnce(noneFixture);
    await act(async () => {
      root.render(<WatchSheet watch={{ seq: 2 }} expectedId="123456789" onClose={() => {}} />);
    });
    expect(invokeMock).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('Watch something and your day shows up here');

    // Reopen with seq 3 -> error shows Try again; clicking retries invoke.
    invokeMock.mockRejectedValueOnce(new Error('502'));
    await act(async () => {
      root.render(<WatchSheet watch={{ seq: 3 }} expectedId="123456789" onClose={() => {}} />);
    });
    expect(invokeMock).toHaveBeenCalledTimes(3);
    expect(container.textContent).toContain("Couldn't load your watch stats");
    expect(container.textContent).not.toContain('unavailable');

    invokeMock.mockResolvedValueOnce(ownerFixture);
    await act(async () => {
      (container.querySelector('button') as HTMLButtonElement).click();
    });
    expect(invokeMock).toHaveBeenCalledTimes(4);
    expect(container.textContent).toContain('This month');
  });
});
