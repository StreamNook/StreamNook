// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../stores/AppStore';
import { useChatTranslationStore, type TranslationLanguage } from '../../stores/chatTranslationStore';
import ChatTranslationSettings from './ChatTranslationSettings';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() =>
  vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>(async () => null),
);

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: invokeMock,
}));

vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

const language = (code: string, name: string, extra: Partial<TranslationLanguage> = {}): TranslationLanguage => ({
  code,
  name,
  state: 'installed',
  bytes: 31 * 1048576,
  percent: 0,
  waiting_ids: [],
  rooms: [],
  ...extra,
});

describe('ChatTranslationSettings', () => {
  let host: HTMLDivElement;
  let root: Root;
  let languages: TranslationLanguage[];
  let rev = 1;
  const originalSettings = useAppStore.getState().settings;

  const show = async () => {
    await act(async () => root.render(<ChatTranslationSettings />));
  };
  const row = (code: string) => host.querySelector<HTMLElement>(`[data-translation-language="${code}"]`);

  beforeEach(() => {
    languages = [];
    invokeMock.mockReset();
    invokeMock.mockImplementation(async (cmd: string) =>
      cmd === 'get_translation_languages' ? { rev: ++rev, target: 'en', languages } : null,
    );
    useAppStore.setState({
      settings: {
        ...originalSettings,
        chat_translation: {
          target_language: 'auto',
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
    act(() => root.unmount());
    host.remove();
    useAppStore.setState({ settings: originalSettings });
    useChatTranslationStore.setState({ languages: [] });
  });

  it('says what Auto means and lists the chats turned on one by one', async () => {
    await show();
    expect(host.textContent).toContain('Auto is English on this device.');
    expect(host.textContent).toContain('Blended chat');
    expect(host.textContent).toContain('twitch:alpha');
    expect(host.textContent).toContain('None yet.');
  });

  it('lists the languages on this device by name and removes one', async () => {
    languages = [
      language('es', 'Spanish'),
      language('ja', 'Japanese', { state: 'downloading', percent: 35 }),
      language('fr', 'French', { state: 'removed' }),
    ];
    await show();
    const names = Array.from(host.querySelectorAll('[data-translation-language]')).map((el) => el.textContent);
    expect(names).toEqual(['JapaneseDownloading 35%', 'Spanish31 MB']);

    await act(async () => row('es')!.querySelector<HTMLButtonElement>('button[aria-label="Remove Spanish"]')!.click());
    expect(invokeMock).toHaveBeenCalledWith('remove_translation_language', { code: 'es' });
    await act(async () => row('ja')!.querySelector<HTMLButtonElement>('button[aria-label="Stop downloading Japanese"]')!.click());
    expect(invokeMock).toHaveBeenCalledWith('stop_translation_language', { code: 'ja' });
    expect(invokeMock).not.toHaveBeenCalledWith('remove_translation_language', { code: 'ja' });
  });

  it('says why a language failed and tries again', async () => {
    languages = [language('es', 'Spanish', { state: 'failed', reason: 'disk_full' })];
    await show();
    expect(row('es')!.textContent).toContain("There isn't enough space on this device for Spanish.");
    await act(async () => row('es')!.querySelector<HTMLButtonElement>('button[aria-label="Download Spanish again"]')!.click());
    expect(invokeMock).toHaveBeenCalledWith('get_translation_language', { code: 'es' });
  });
});
