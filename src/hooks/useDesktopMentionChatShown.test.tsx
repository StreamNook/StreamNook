// @vitest-environment happy-dom
// Verifies useDesktopMentionChatShown distinguishes genuinely off-screen chat
// states (hover-reveal, fs-chat-hidden, nook-slices-have-chat) from transient
// in-chat popovers (emote-picker, drops-drawer).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const appState = {
  isHomeActive: false,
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

const multiNookState = {
  isMultiNookActive: false,
  isChatHidden: false,
};

vi.mock('../stores/AppStore', () => ({
  useAppStore: (selector: (s: typeof appState) => unknown) => selector(appState),
}));

vi.mock('../stores/multiNookStore', () => ({
  usemultiNookStore: (selector: (s: typeof multiNookState) => unknown) => selector(multiNookState),
}));

import { useDesktopMentionChatShown } from './useChatSurfaceShown';
import { resetChatCovers, setChatCover, setMentionChatHidden } from '../utils/chatCovers';

function Probe() {
  const shown = useDesktopMentionChatShown();
  return <div data-testid="shown">{String(shown)}</div>;
}

describe('useDesktopMentionChatShown', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    resetChatCovers();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    resetChatCovers();
  });

  it('stays true for emote-picker and drops-drawer covers, and turns false for hidden chat states', () => {
    act(() => {
      root.render(<Probe />);
    });
    const text = () => host.querySelector('[data-testid="shown"]')?.textContent;
    expect(text()).toBe('true');

    act(() => {
      setChatCover('emote-picker', true);
      setChatCover('drops-drawer', true);
    });
    expect(text()).toBe('true');

    act(() => {
      setMentionChatHidden('hover-reveal', true);
    });
    expect(text()).toBe('false');

    act(() => {
      setMentionChatHidden('hover-reveal', false);
      setMentionChatHidden('fs-chat-hidden', true);
    });
    expect(text()).toBe('false');

    act(() => {
      setMentionChatHidden('fs-chat-hidden', false);
      setMentionChatHidden('nook-slices-have-chat', true);
    });
    expect(text()).toBe('false');

    act(() => {
      setMentionChatHidden('nook-slices-have-chat', false);
    });
    expect(text()).toBe('true');
  });
});
