// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendChatMessage } from '../services/twitchChat';
import { useAppStore } from '../stores/AppStore';
import { useChatTranslationStore } from '../stores/chatTranslationStore';
import ChatMessage from './ChatMessage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() =>
  vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>(async () => null),
);

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: invokeMock,
  convertFileSrc: (p: string) => p,
}));

vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

function makeRow(
  id: string,
  content: string,
  extra: Partial<BackendChatMessage> = {},
): BackendChatMessage {
  return {
    id,
    user_id: '200',
    username: 'carlos',
    display_name: 'Carlos',
    content,
    color: '#9147FF',
    badges: [],
    timestamp: String(Date.now()),
    tags: { id, 'user-id': '200', 'display-name': 'Carlos' },
    segments: [{ type: 'text', content }],
    ...extra,
  } as BackendChatMessage;
}

const line = (id: string, text: string) => ({ id, text_spans: [text], channel: 'alpha' });

describe('ChatMessage translation UI', () => {
  let host: HTMLDivElement;
  let root: Root | null = null;
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    invokeMock.mockReset();
    useChatTranslationStore.getState().resetAll();
    useAppStore.setState({
      settings: {
        ...originalSettings,
        chat_translation: {
          target_language: 'en',
          auto_translate_global: false,
          auto_translate_channels: [],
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
    useChatTranslationStore.getState().resetAll();
    vi.restoreAllMocks();
  });

  it('translates from hover dock, toggles back to the original, and copies untouched original text', async () => {
    const onMessageCopy = vi.fn();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === 'translate_chat_message') {
        return {
          translated_spans: ['Hello friend'],
          detected_lang: 'es',
          target_lang: 'en',
          status: 'translated',
        };
      }
      return null;
    });

    const row = makeRow('msg-reg-1', 'Hola amigo');
    await act(async () => {
      root!.render(
        <ChatMessage
          message={row}
          onMessageCopy={onMessageCopy}
          onUsernameRightClick={() => {}}
        />,
      );
    });

    const rowEl = host.firstElementChild as HTMLElement;
    await act(async () => {
      rowEl.dispatchEvent(new Event('pointermove', { bubbles: true }));
    });

    const dock = host.querySelector('[data-row-dock="true"]');
    expect(dock?.className).toContain('max-w-[calc(100%-16px)]');

    const translateBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Translate message"]');
    expect(translateBtn).toBeTruthy();

    await act(async () => {
      translateBtn!.click();
    });

    expect(host.textContent).toContain('Hello friend');
    const badge = host.querySelector<HTMLButtonElement>('[data-translation-badge]');
    expect(badge?.getAttribute('aria-label')).toBe('Show original');
    expect(badge?.textContent).toBe('');
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Show original"]')).toBeTruthy();

    const copyChatboxBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Copy to chatbox"]');
    const copyClipboardBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Copy to clipboard"]');
    await act(async () => {
      copyChatboxBtn!.click();
      copyClipboardBtn!.click();
    });
    expect(onMessageCopy).toHaveBeenCalledWith('Hola amigo');
    expect(writeText).toHaveBeenCalledWith('Hola amigo');

    await act(async () => {
      badge!.click();
    });
    expect(host.textContent).toContain('Hola amigo');
    expect(host.querySelector('[data-translation-badge]')?.getAttribute('data-translation-badge')).toBe('original');
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Show translation"]')).toBeTruthy();
  });

  it('says for a moment that a clicked message is already in the language, and nothing in auto', async () => {
    invokeMock.mockResolvedValue({
      translated_spans: ['Hello already'],
      detected_lang: 'en',
      target_lang: 'en',
      status: 'same_language',
    });

    vi.useFakeTimers();
    const manualRow = makeRow('msg-same-manual', 'Hello already');
    await act(async () => {
      root!.render(<ChatMessage message={manualRow} />);
    });
    await act(async () => {
      await useChatTranslationStore.getState().translateMessage(line('msg-same-manual', 'Hello already'), 'en');
    });

    const note = () => host.querySelector('[data-translation-same-language]');
    expect(note()?.textContent).toBe('Already in English');
    await act(async () => void vi.advanceTimersByTime(5_000));
    expect(note()).toBeNull();
    expect(useChatTranslationStore.getState().entries.has('msg-same-manual')).toBe(false);

    invokeMock.mockResolvedValue([
      { id: 'msg-same-auto', translated_spans: ['Hello auto'], detected_lang: 'en', target_lang: 'en', status: 'same_language' },
    ]);
    const autoRow = makeRow('msg-same-auto', 'Hello auto');
    await act(async () => {
      root!.render(<ChatMessage message={autoRow} />);
    });
    await act(async () => {
      await useChatTranslationStore.getState().translateLines([line('msg-same-auto', 'Hello auto')], 'en');
    });

    expect(host.querySelector('[data-translation-same-language]')).toBeNull();
    expect(host.textContent).not.toContain('Already in');
    vi.useRealTimers();
  });

  it('shows the language a message waits for, then why it failed, and retries when pressed', async () => {
    const answers: ((value: unknown) => void)[] = [];
    invokeMock.mockImplementation((cmd: string) =>
      cmd === 'translate_chat_message' ? new Promise((resolve) => answers.push(resolve)) : Promise.resolve(null),
    );
    await act(async () => {
      root!.render(<ChatMessage message={makeRow('msg-wait', 'Hola amigo')} />);
    });
    await act(async () => {
      void useChatTranslationStore.getState().translateMessage(line('msg-wait', 'Hola amigo'), 'en');
    });
    const loading = () => host.querySelector('[data-translation-loading]')?.textContent;
    expect(loading()).toBe('Translating');
    expect(host.querySelector('.sn-translating')?.textContent).toContain('Hola amigo');

    const spanish = { code: 'es', name: 'Spanish', bytes: 0, percent: 40, rooms: [], waiting_ids: ['msg-wait'] };
    const rev = useChatTranslationStore.getState().languagesRev;
    await act(async () => {
      useChatTranslationStore
        .getState()
        .adoptLanguages({ rev: rev + 2, languages: [{ ...spanish, state: 'downloading' as const }] });
      useChatTranslationStore.getState().adoptLanguages({ rev: rev + 1, languages: [] });
    });
    expect(loading()).toBe('Getting Spanish 40%');

    const failed = { id: 'msg-wait', status: 'failed', reason: 'offline', detected_lang: 'en', problem_name: 'German', translated_spans: [] };
    await act(async () => answers[0](failed));
    const problem = () => host.querySelector<HTMLButtonElement>('[data-translation-error]');
    expect(problem()?.textContent).toBe("Couldn't get German");
    expect(problem()?.getAttribute('aria-label')).toContain('Check your connection');

    await act(async () => problem()!.click());
    expect(answers).toHaveLength(2);
    expect(loading()).toBe('Getting Spanish 40%');

    const unknown = { id: 'msg-wait', status: 'failed', reason: 'unknown_language', translated_spans: [] };
    await act(async () => answers[1](unknown));
    expect(problem()?.textContent).toBe("Can't tell the language");
    expect(host.querySelector('button[data-translation-error]')).toBeNull();
  });

  it('renders inline translation badge on /me action rows and gigantified emote rows', async () => {
    invokeMock.mockResolvedValue({
      translated_spans: ['dances happily '],
      detected_lang: 'es',
      target_lang: 'en',
      status: 'translated',
    });

    const actionRow = makeRow('msg-me-1', '\x01ACTION baila feliz\x01', {
      segments: [
        { type: 'text', content: 'baila feliz ' },
        { type: 'emote', content: 'KEKW', emote_id: 'e1', emote_url: 'https://emotes.test/kekw.png' },
      ],
      tags: {
        id: 'msg-me-1',
        'user-id': '200',
        'display-name': 'Carlos',
        'msg-id': 'gigantified-emote-message',
      },
    });

    await act(async () => {
      await useChatTranslationStore.getState().translateMessage(line('msg-me-1', 'baila feliz '), 'en');
    });

    await act(async () => {
      root!.render(<ChatMessage message={actionRow} />);
    });

    expect(host.textContent).toContain('dances happily');
    expect(host.querySelector('[data-translation-badge]')).toBeTruthy();
  });
});
