// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionGlobalConfig } from 'framer-motion';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { TwitchCategory } from '../types';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import NavFlipper from './NavFlipper';
import { useAppStore } from '../stores/AppStore';

const initialState = useAppStore.getState();

let root: Root | null = null;
let host: HTMLElement;

const forwardLabelFor = async (exited: TwitchCategory | null) => {
  // Home is up on the browse tab, and the category the person stepped back out of waits to be re-entered.
  useAppStore.setState({
    isHomeActive: true,
    streamUrl: null,
    homeActiveTab: 'browse',
    homeSelectedCategory: null,
    homeProviderCategory: null,
    homeLastExitedCategory: exited,
  } as never);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<NavFlipper />);
  });
  const buttons = Array.from(host.querySelectorAll('button'));
  return buttons[1]?.getAttribute('aria-label');
};

beforeEach(() => {
  useAppStore.setState(initialState, true);
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root!.unmount();
    });
    root = null;
  }
  host?.remove();
});

describe('the forward step back into a category', () => {
  it('says "Back to category" for a copy that has no name yet', async () => {
    // Without the fallback this reads "Back to " and nothing after it.
    expect(await forwardLabelFor({ id: '509658', name: '', box_art_url: '' })).toBe('Back to category');
  });

  it('says the name once the copy has one', async () => {
    expect(await forwardLabelFor({ id: '509658', name: 'Rust', box_art_url: '' })).toBe('Back to Rust');
  });
});

describe('the Tag page steps (SN-298)', () => {
  const draw = async (state: Record<string, unknown>) => {
    useAppStore.setState({
      isHomeActive: true,
      streamUrl: null,
      homeSelectedCategory: null,
      homeProviderCategory: null,
      homeLastExitedCategory: null,
      ...state,
    } as never);
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(<NavFlipper />);
    });
    return Array.from(host.querySelectorAll('button'));
  };

  it('back is on the Tag page and names where it lands', async () => {
    // Fails without the tag step: the flipper hid on the Tag page.
    const [back] = await draw({
      homeActiveTab: 'tag',
      homeTagPage: ['Speedrun'],
      homeTagReturn: { tab: 'recommended', category: null },
      isAuthenticated: false,
    });
    expect(back.disabled).toBe(false);
    expect(back.getAttribute('aria-label')).toBe('Back to Discover');
  });

  it('names the category it returns to, and the fallback tab for a missing return', async () => {
    const [back] = await draw({
      homeActiveTab: 'tag',
      homeTagPage: ['Speedrun'],
      homeTagReturn: { tab: 'category', category: { id: '509658', name: 'Rust', box_art_url: '' } },
      isAuthenticated: true,
    });
    expect(back.getAttribute('aria-label')).toBe('Back to Rust');
    await act(async () => {
      root!.unmount();
    });
    host.remove();
    const [fallback] = await draw({ homeActiveTab: 'tag', homeTagPage: ['Speedrun'], homeTagReturn: null, isAuthenticated: true });
    expect(fallback.getAttribute('aria-label')).toBe('Back to Following');
  });

  it('forward re-enters the tagged streams from where back landed', async () => {
    // Fails without the forward step: the Tag page could not be re-entered.
    const [, forward] = await draw({
      homeActiveTab: 'recommended',
      homeLastExitedTag: { tags: ['Speedrun'], from: { tab: 'recommended', category: null } },
    });
    expect(forward.disabled).toBe(false);
    expect(forward.getAttribute('aria-label')).toBe('Back to tagged streams');
    await act(async () => {
      forward.click();
    });
    expect(useAppStore.getState().homeActiveTab).toBe('tag');
    expect(useAppStore.getState().homeTagPage).toEqual(['Speedrun']);
  });

  it('offers no tag step from another tab', async () => {
    const buttons = await draw({
      homeActiveTab: 'following',
      homeLastExitedTag: { tags: ['Speedrun'], from: { tab: 'recommended', category: null } },
    });
    expect(buttons).toHaveLength(0);
  });
});
