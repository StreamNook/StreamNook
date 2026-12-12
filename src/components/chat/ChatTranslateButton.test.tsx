// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => null) }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: invokeMock,
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

import ChatTranslateButton from './ChatTranslateButton';
import { useAppStore } from '../../stores/AppStore';
import { useChatTranslationStore } from '../../stores/chatTranslationStore';
import { noteTranslatedByHand } from '../../utils/translateWholeChat';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const before = useAppStore.getState();
const translating = (channels: string[], everyChat = false) =>
  useAppStore.setState((s) => ({
    settings: {
      ...s.settings,
      chat_translation: {
        target_language: 'en',
        auto_translate_global: everyChat,
        auto_translate_channels: channels,
        show_translate_button: true,
      },
    },
  }));

describe('ChatTranslateButton', () => {
  let host: HTMLDivElement;
  let root: Root;
  const button = () => host.querySelector<HTMLButtonElement>('[data-chat-translate-button]');
  const panel = () => document.querySelector<HTMLElement>('[role="dialog"][aria-label="Translate chat"]');
  const show = () => act(async () => root.render(<ChatTranslateButton chat="alpha" rooms={['alpha']} />));

  beforeEach(() => {
    invokeMock.mockClear();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    useAppStore.setState({ settings: before.settings, addToast: before.addToast });
    useChatTranslationStore.setState({ languages: [] });
  });

  it('takes no room in the header until the chat translates, then turns it off in one press', async () => {
    translating([]);
    await show();
    expect(button()).toBeNull();

    await act(async () => translating(['alpha']));
    expect(button()?.getAttribute('aria-label')).toBe('Translating to English');
    await act(async () => button()!.click());
    await act(async () => panel()!.querySelector<HTMLButtonElement>('[role="switch"]')!.click());
    expect(invokeMock).toHaveBeenCalledWith('toggle_channel_auto_translate', { channel: 'alpha', enabled: false });
  });

  it('says what it is waiting for and offers the way out', async () => {
    translating(['alpha']);
    const german = { code: 'de', name: 'German', bytes: 0, percent: 40, waiting_ids: [], rooms: ['alpha'] };
    useChatTranslationStore.setState({ languages: [{ ...german, state: 'downloading' }] });
    await show();
    expect(button()?.getAttribute('aria-label')).toBe('Getting German 40%');

    await act(async () => useChatTranslationStore.setState({ languages: [{ ...german, state: 'failed', reason: 'offline' }] }));
    await act(async () => button()!.click());
    expect(panel()!.textContent).toContain("German couldn't be downloaded.");
    const again = [...panel()!.querySelectorAll('button')].find((b) => b.textContent === 'Try again');
    await act(async () => again!.click());
    expect(invokeMock).toHaveBeenCalledWith('get_translation_language', { code: 'de' });
  });

  it('offers the whole chat once, after the second message translated by hand', () => {
    const addToast = vi.fn();
    translating([]);
    useAppStore.setState({ addToast });
    noteTranslatedByHand('beta');
    expect(addToast).not.toHaveBeenCalled();
    noteTranslatedByHand('Beta');
    noteTranslatedByHand('beta');
    expect(addToast).toHaveBeenCalledTimes(1);
    addToast.mock.calls[0][2].onClick();
    expect(invokeMock).toHaveBeenCalledWith('toggle_channel_auto_translate', { channel: 'beta', enabled: true });

    translating(['gamma']);
    noteTranslatedByHand('gamma');
    noteTranslatedByHand('gamma');
    expect(addToast).toHaveBeenCalledTimes(1);
  });
});
