// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: (pick: (s: { settings: Record<string, unknown> }) => unknown) => pick({ settings: {} }),
}));
vi.mock('../ui/MobileSheet', () => ({
  MobileSheet: ({ open, children }: { open: boolean; children?: React.ReactNode }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}));

import { MobileCommandSheet } from './MobileCommandSheet';

const EMPTY_TEXT = 'Nothing matches';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  invokeMock.mockReset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render() {
  act(() => {
    root.render(<MobileCommandSheet open onClose={() => {}} channel="shroud" onPick={() => {}} />);
  });
}

describe('MobileCommandSheet empty state', () => {
  it('says nothing matches only after the catalog has answered', async () => {
    let answer!: (rows: unknown[]) => void;
    invokeMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render();
    expect(container.textContent).not.toContain(EMPTY_TEXT);
    await act(async () => answer([]));
    expect(container.textContent).toContain(EMPTY_TEXT);
  });

  it('shows the empty state when the catalog fails instead of waiting forever', async () => {
    let fail!: (err: unknown) => void;
    invokeMock.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    render();
    expect(container.textContent).not.toContain(EMPTY_TEXT);
    await act(async () => fail(new Error('offline')));
    expect(container.textContent).toContain(EMPTY_TEXT);
  });

  it('draws the rows the catalog returns', async () => {
    invokeMock.mockResolvedValue([
      { name: 'ban', usage: '/ban <user>', description: 'Ban a user', category: 'mod', label: 'Moderation' },
    ]);
    render();
    await act(async () => {});
    expect(container.textContent).toContain('/ban');
    expect(container.textContent).not.toContain(EMPTY_TEXT);
  });
});
