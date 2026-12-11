// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../stores/AppStore';
import ChatTranslationSettings from './ChatTranslationSettings';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() =>
  vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>(async () => null),
);
const setSettingsFieldsMock = vi.hoisted(() => vi.fn(async () => {}));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: invokeMock,
}));

vi.mock('../../utils/settingsFields', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/settingsFields')>()),
  setSettingsFields: setSettingsFieldsMock,
}));

describe('ChatTranslationSettings', () => {
  let host: HTMLDivElement;
  let root: Root | null = null;
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    invokeMock.mockReset();
    setSettingsFieldsMock.mockClear();
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === 'get_translation_provider_status') {
        return {
          has_deepl_key: false,
          has_libre_key: false,
          resolved_target_lang: 'en',
          rate_limited_secs: 0,
        };
      }
      if (cmd === 'set_translation_api_key') {
        return true;
      }
      return [];
    });
    useAppStore.setState({
      settings: {
        ...originalSettings,
        chat_translation: {
          target_language: 'auto',
          engine: 'deepl',
          custom_endpoint: '',
          auto_translate_global: false,
          auto_translate_channels: ['twitch:alpha', '__blended__'],
          show_translate_button: true,
        },
      },
    });
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    host.remove();
    useAppStore.setState({ settings: originalSettings });
    vi.restoreAllMocks();
  });

  it('stores BYO DeepL API keys via set_translation_api_key and never writes keys into settings', async () => {
    await act(async () => {
      root!.render(<ChatTranslationSettings />);
    });

    expect(host.textContent).toContain('Chat Translation');
    expect(host.textContent).toContain('Currently resolving to EN.');
    expect(host.textContent).toContain('Blended chat');
    expect(host.textContent).toContain('twitch:alpha');

    const keyInput = host.querySelector<HTMLInputElement>('#chat-translation-api-key');
    expect(keyInput).toBeTruthy();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(keyInput, 'my-secret-deepl-key:fx');
      keyInput!.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save key'),
    );
    expect(saveBtn).toBeTruthy();

    await act(async () => {
      saveBtn!.click();
    });

    expect(invokeMock).toHaveBeenCalledWith('set_translation_api_key', {
      provider: 'deepl',
      apiKey: 'my-secret-deepl-key:fx',
    });
    expect(setSettingsFieldsMock).not.toHaveBeenCalled();
    expect(JSON.stringify(useAppStore.getState().settings)).not.toContain('my-secret-deepl-key');
  });
});
