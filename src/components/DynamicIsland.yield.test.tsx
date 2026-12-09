// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import DynamicIsland from './DynamicIsland';

let host: HTMLElement;
let slot: HTMLElement;
let root: Root;

beforeEach(() => {
  useAppStore.setState({ showDropsOverlay: false, isCommandPaletteOpen: false, isSettingsOpen: false });
  slot = document.createElement('div');
  slot.id = 'sn-island-slot';
  document.body.appendChild(slot);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  slot.remove();
});

function door(): HTMLButtonElement {
  const button = slot.querySelector<HTMLButtonElement>('button[aria-expanded]');
  expect(button, 'the notification door').not.toBeNull();
  return button!;
}

function openIsland() {
  act(() => root.render(<DynamicIsland />));
  act(() => door().click());
  expect(door().getAttribute('aria-expanded')).toBe('true');
}

describe('DynamicIsland gives way to layers', () => {
  it('folds away when Drops opens over it', () => {
    openIsland();
    act(() => useAppStore.setState({ showDropsOverlay: true }));
    expect(door().getAttribute('aria-expanded')).toBe('false');
  });

  it('opens and stays open over Drops that was already up', () => {
    useAppStore.setState({ showDropsOverlay: true });
    openIsland();
    act(() => useAppStore.setState({ showDropsOverlay: true }));
    expect(door().getAttribute('aria-expanded')).toBe('true');
  });

  it('folds away when the palette opens over Drops', () => {
    useAppStore.setState({ showDropsOverlay: true });
    openIsland();
    act(() => useAppStore.setState({ isCommandPaletteOpen: true }));
    expect(door().getAttribute('aria-expanded')).toBe('false');
  });
});
