// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SwitchList } from './_primitives';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const makeItems = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `item-${i}`, label: `Item ${i}` }));

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('SwitchList DOM data-long-list syncing (PR #260 perf fix)', () => {
  it('syncs data-long-list on its ancestor .settings-row across 5 -> 6 -> 5, multiple lists, and unmount', () => {
    act(() =>
      root.render(
        <div className="settings-row">
          <SwitchList items={makeItems(5)} isOn={() => false} onToggle={() => {}} />
        </div>,
      ),
    );
    const row = host.querySelector('.settings-row') as HTMLElement;
    expect(row.hasAttribute('data-long-list')).toBe(false);

    // Grows to 6 -> marks .settings-row
    act(() =>
      root.render(
        <div className="settings-row">
          <SwitchList items={makeItems(6)} isOn={() => false} onToggle={() => {}} />
        </div>,
      ),
    );
    expect(row.hasAttribute('data-long-list')).toBe(true);

    // Two lists in one row (one long, one short) -> removing the short one keeps data-long-list
    act(() =>
      root.render(
        <div className="settings-row">
          <SwitchList items={makeItems(6)} isOn={() => false} onToggle={() => {}} />
          <SwitchList items={makeItems(3)} isOn={() => false} onToggle={() => {}} />
        </div>,
      ),
    );
    expect(row.hasAttribute('data-long-list')).toBe(true);

    // Shrinks back to 5 -> clears data-long-list
    act(() =>
      root.render(
        <div className="settings-row">
          <SwitchList items={makeItems(5)} isOn={() => false} onToggle={() => {}} />
        </div>,
      ),
    );
    expect(row.hasAttribute('data-long-list')).toBe(false);

    // Unmounting a long list clears data-long-list on the surviving .settings-row
    act(() =>
      root.render(
        <div className="settings-row">
          <SwitchList items={makeItems(7)} isOn={() => false} onToggle={() => {}} />
        </div>,
      ),
    );
    expect(row.hasAttribute('data-long-list')).toBe(true);
    act(() => root.render(<div className="settings-row" />));
    expect(row.hasAttribute('data-long-list')).toBe(false);
  });
});
