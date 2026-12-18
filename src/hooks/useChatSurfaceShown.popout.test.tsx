// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const appState = {
  isHomeActive: true,
  isSettingsOpen: false,
  showBadgesOverlay: false,
  showWhispersOverlay: false,
  profileModalUser: null as unknown,
  isPlayerFullscreen: false,
  fsChatOpen: false,
  showDropsOverlay: false,
  showEmoteSetsOverlay: false,
  showMarketplaceOverlay: false,
};
const multiNookState = { isMultiNookActive: false, isChatHidden: false };

vi.mock('../stores/AppStore', () => ({
  useAppStore: (selector: (s: typeof appState) => unknown) => selector(appState),
}));
vi.mock('../stores/multiNookStore', () => ({
  usemultiNookStore: (selector: (s: typeof multiNookState) => unknown) => selector(multiNookState),
}));

import { useDesktopChatShown, useDesktopMentionChatShown, windowHasHomeScreen } from './useChatSurfaceShown';
import { resetChatCovers } from '../utils/chatCovers';

function Probe() {
  const pins = useDesktopChatShown({ chatViewActive: true, searchOpen: false });
  const mentions = useDesktopMentionChatShown();
  return <div data-testid="shown">{`${pins}|${mentions}`}</div>;
}

describe('a pop-out chat is never under the Home screen', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    resetChatCovers();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    window.location.hash = '';
  });

  const shownIn = (hash: string) => {
    window.location.hash = hash;
    act(() => root.render(<Probe />));
    return host.querySelector('[data-testid="shown"]')?.textContent;
  };

  it('only the main window has a Home screen', () => {
    expect(windowHasHomeScreen('')).toBe(true);
    expect(windowHasHomeScreen('#/multichat?x=1')).toBe(false);
    expect(windowHasHomeScreen('#/chat-overlay')).toBe(false);
    expect(windowHasHomeScreen('#/plugin/foo')).toBe(false);
  });

  it('the main window with Home up is covered, a MultiChat pop-out with the same store flag is shown', () => {
    expect(shownIn('')).toBe('false|false');
    expect(shownIn('#/multichat')).toBe('true|true');
  });
});
