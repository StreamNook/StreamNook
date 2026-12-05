// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ownerFixture from './watch/fixtures/owner.json';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: (sel: (s: { currentUser: { user_id: string } }) => unknown) =>
    sel({ currentUser: { user_id: '123456789' } }),
}));
vi.mock('../../utils/lowPower', () => ({
  useFlat: () => false,
  useLowPower: () => false,
}));

import { CardWatchSection } from './CardWatchSection';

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

describe('CardWatchSection preview', () => {
  it('invokes watch_stats_own (never public), projects toPublic, and filters switches live without re-invoking', async () => {
    invokeMock.mockResolvedValueOnce(ownerFixture);
    await act(async () => {
      root.render(
        <CardWatchSection
          isMemberCard
          cardMemberId="123456789"
          profilePreview={{ hiddenSections: [], profileTheme: 'tier', badgeRevision: 0 }}
          displayName="Tyler"
        />,
      );
    });

    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledWith('watch_stats_own', { expectedId: '123456789' });
    expect(container.textContent).toContain('How Tyler watches');
    expect(container.textContent).toContain('Sunday is stream day');
    // Public projection drops owner-only cards and cuts channels to top 3.
    expect(container.textContent).not.toContain('This month');
    expect(container.textContent).not.toContain('summit1g');

    // Flip `watch_week` off -> Week card vanishes immediately with 0 extra invokes.
    await act(async () => {
      root.render(
        <CardWatchSection
          isMemberCard
          cardMemberId="123456789"
          profilePreview={{ hiddenSections: ['watch_week'], profileTheme: 'tier', badgeRevision: 0 }}
          displayName="Tyler"
        />,
      );
    });
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain('Sunday is stream day');

    // Un-flip `watch_week` -> Week card returns immediately with 0 extra invokes.
    await act(async () => {
      root.render(
        <CardWatchSection
          isMemberCard
          cardMemberId="123456789"
          profilePreview={{ hiddenSections: [], profileTheme: 'tier', badgeRevision: 0 }}
          displayName="Tyler"
        />,
      );
    });
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Sunday is stream day');

    // Hide `hours` -> whole section disappears.
    await act(async () => {
      root.render(
        <CardWatchSection
          isMemberCard
          cardMemberId="123456789"
          profilePreview={{ hiddenSections: ['hours'], profileTheme: 'tier', badgeRevision: 0 }}
          displayName="Tyler"
        />,
      );
    });
    expect(container.textContent).toBe('');
  });
});
