// @vitest-environment happy-dom
import React, { act, memo } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendChatMessage } from '../services/twitchChat';
import { useAppStore } from '../stores/AppStore';
import {
  useChatTranslationStore,
  useMessageTranslation,
  type TranslationAnswer,
  type TranslationLanguage,
} from '../stores/chatTranslationStore';
import { languageForRooms } from './translationCopy';
import { useAutoTranslateFeed } from '../hooks/useAutoTranslateFeed';
import {
  BLENDED_AUTO_TRANSLATE_KEY,
  applyTranslatedSpans,
  buildTranslatableSegments,
  extractTranslatableTextSpans,
  isTranslatableMessage,
  langLabel,
  resolveTranslationId,
  type EmoteSegment,
} from './chatTranslation';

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

const line = (id: string, text: string) => ({ id, text_spans: [text], channel: 'alpha' });

const translated = (id: string, text: string): TranslationAnswer => ({
  id,
  status: 'translated',
  translated_spans: [text],
  detected_lang: 'es',
  target_lang: 'en',
});

function makeMsg(
  id: string,
  content: string,
  extra: Partial<BackendChatMessage> = {},
): BackendChatMessage {
  return {
    id,
    user_id: '42',
    username: 'carlos',
    display_name: 'Carlos',
    content,
    color: '#9147FF',
    badges: [],
    timestamp: String(Date.now()),
    tags: { id, 'tmi-sent-ts': String(Date.now()) },
    segments: [{ type: 'text', content }],
    ...extra,
  } as BackendChatMessage;
}

describe('chatTranslation utils', () => {
  it('buildTranslatableSegments splits provider emojis while preserving Rust emote segments', () => {
    const kickSegs = buildTranslatableSegments({
      provider: 'kick',
      content: 'Hola 🔥 KEKW',
      segments: [
        { type: 'text', content: 'Hola 🔥 ' },
        { type: 'emote', content: 'KEKW', emote_id: 'k1', emote_url: 'https://emotes.test/kekw.png' },
      ],
    });
    expect(kickSegs.some((s) => s.type === 'emote' && s.content === 'KEKW')).toBe(true);
    expect(kickSegs[0].type).toBe('text');
    expect(kickSegs[0].content).toContain('Hola');

    const fallbackSegs = buildTranslatableSegments(
      { content: 'Hola KEKW amigo', provider: 'twitch' },
      {
        twitch: [{ id: '1', name: 'KEKW', url: 'https://emotes.test/kekw.png', provider: 'twitch' }],
        '7tv': [],
        bttv: [],
        ffz: [],
        kick: [],
        youtube: [],
      },
    );
    expect(fallbackSegs.map((s) => `${s.type}:${s.content}`)).toEqual([
      'text:Hola ',
      'emote:KEKW',
      'text: amigo',
    ]);
  });

  it('extractTranslatableTextSpans leaves whitespace-only BTTV/7TV spacers untouched', () => {
    const segments: EmoteSegment[] = [
      { type: 'text', content: 'Hola ' },
      { type: 'emote', content: 'w!', emoteId: 'mod1', modifierFlags: 1 },
      { type: 'text', content: ' ' },
      { type: 'emote', content: 'KEKW', emoteId: 'e1', emoteUrl: 'https://emotes.test/kekw.png' },
      { type: 'text', content: '   ' },
      { type: 'emote', content: 'SnowTime', emoteId: 'zw1', isZeroWidth: true },
      { type: 'text', content: ' amigo' },
    ];
    const { textSpans, runs } = extractTranslatableTextSpans(segments);
    expect(textSpans).toEqual(['Hola ', ' amigo']);

    const applied = applyTranslatedSpans(segments, runs, ['Hello ', ' friend']);
    expect(applied[0].content).toBe('Hello ');
    expect(applied[1]).toBe(segments[1]);
    expect(applied[2]).toBe(segments[2]);
    expect(applied[2].content).toBe(' ');
    expect(applied[3]).toBe(segments[3]);
    expect(applied[4]).toBe(segments[4]);
    expect(applied[4].content).toBe('   ');
    expect(applied[5]).toBe(segments[5]);
    expect(applied[6].content).toBe(' friend');
  });

  it('sends a sentence as a sentence, though a Twitch message comes as a segment per word', () => {
    const words = ['Super,', ' ', 'wie', ' ', 'er', ' ', 'lacht', ' '];
    const segments: EmoteSegment[] = [
      { type: 'mention', content: '@kai' },
      { type: 'text', content: ' ' },
      ...words.map((content): EmoteSegment => ({ type: 'text', content })),
      { type: 'emote', content: 'omE', emoteId: 'e1' },
      { type: 'text', content: ' ' },
      { type: 'text', content: 'krass' },
    ];
    const { textSpans, runs } = extractTranslatableTextSpans(segments);
    expect(textSpans).toEqual([' Super, wie er lacht ', ' krass']);

    const applied = applyTranslatedSpans(segments, runs, [' Great, how he laughs ', ' wild']);
    expect(applied.map((s) => `${s.type}:${s.content}`)).toEqual([
      'mention:@kai',
      'text: Great, how he laughs ',
      'emote:omE',
      'text: wild',
    ]);
    expect(applyTranslatedSpans(segments, runs, ['one'])).toEqual(segments);
  });

  it('isTranslatableMessage allows normal and /me rows and excludes system/event/cheer rows', () => {
    expect(isTranslatableMessage(makeMsg('m1', 'Hola'))).toBe(true);
    expect(isTranslatableMessage(makeMsg('m2', '\x01ACTION baila\x01'))).toBe(true);
    expect(isTranslatableMessage('raw string')).toBe(false);
    expect(isTranslatableMessage(makeMsg('sys', 'connected', { username: 'System' }))).toBe(false);
    expect(isTranslatableMessage(makeMsg('sub', 'resub', { tags: { 'msg-id': 'resub' } }))).toBe(false);
    expect(isTranslatableMessage(makeMsg('cheer', 'cheer100 hola', { tags: { bits: '100' } }))).toBe(false);
    expect(
      isTranslatableMessage(
        makeMsg('ws', 'streak', {
          tags: { 'msg-id': 'viewermilestone', 'msg-param-category': 'watch-streak' },
        }),
      ),
    ).toBe(false);
    expect(
      isTranslatableMessage(makeMsg('don', 'charity', { tags: { 'msg-id': 'charitydonation' } })),
    ).toBe(false);
    expect(isTranslatableMessage(makeMsg('raid', 'raid', { tags: { 'msg-id': 'raid' } }))).toBe(false);
    expect(
      isTranslatableMessage(makeMsg('chest', '', { tags: { 'msg-id': 'emotelevelingchestshare' } })),
    ).toBe(false);
    expect(
      isTranslatableMessage(
        makeMsg('chest-shared', '', {
          tags: { 'msg-id': 'sharedchatnotice', 'source-msg-id': 'emotelevelingchestshare' },
        }),
      ),
    ).toBe(false);
    expect(
      isTranslatableMessage(makeMsg('rew', 'Hydrate', { tags: { 'sn-reward-title': 'Hydrate' } })),
    ).toBe(false);
    expect(resolveTranslationId(makeMsg('id-1', 'hi'), 'tag-1')).toBe('id-1');
    expect(langLabel('zh-CN')).toBe('ZH-CN');
    expect(langLabel('es')).toBe('ES');
  });
});

describe('chatTranslationStore & memo isolation', () => {
  let host: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    invokeMock.mockReset();
    useChatTranslationStore.getState().resetAll();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    host.remove();
    useChatTranslationStore.getState().resetAll();
    vi.useRealTimers();
  });

  it('keeps the newest translations and every line still waiting for one', async () => {
    const lines = Array.from({ length: 1_205 }, (_, i) => line(`msg-${i}`, `hola ${i}`));
    invokeMock.mockImplementation((cmd: string) =>
      cmd === 'translate_chat_message'
        ? new Promise(() => {})
        : Promise.resolve(lines.map((l) => translated(l.id, `en:${l.text_spans[0]}`))),
    );
    const { translateMessage, translateLines } = useChatTranslationStore.getState();
    void translateMessage(line('clicked', 'Hola'), 'en');
    await translateLines(lines, 'en');
    const entries = useChatTranslationStore.getState().entries;
    expect(entries.size).toBe(1_200);
    expect(entries.get('clicked')?.status).toBe('loading');
    expect(entries.has('msg-5')).toBe(false);
    expect(entries.has('msg-6')).toBe(true);
    expect(entries.has('msg-1204')).toBe(true);
  });

  it('asks once for a line two panes show at the same time', async () => {
    invokeMock.mockResolvedValue([translated('both', 'Hello')]);
    const { translateLines } = useChatTranslationStore.getState();
    await Promise.all([translateLines([line('both', 'Hola')], 'en'), translateLines([line('both', 'Hola')], 'en')]);
    await translateLines([line('both', 'Hola')], 'en');
    expect(invokeMock.mock.calls.filter(([cmd]) => cmd === 'translate_chat_messages')).toHaveLength(1);
  });

  it('drops answers asked for in the language before', async () => {
    const answers: ((value: unknown) => void)[] = [];
    invokeMock.mockImplementation((cmd: string) =>
      cmd.startsWith('translate') ? new Promise((resolve) => answers.push(resolve)) : Promise.resolve(null),
    );
    const { translateMessage, translateLines, resetAll } = useChatTranslationStore.getState();
    const asked = [translateMessage(line('click', 'Hola'), 'en'), translateLines([line('auto', 'Hola')], 'en')];
    resetAll();
    answers[0](translated('click', 'Hello'));
    answers[1]([translated('auto', 'Hello')]);
    await Promise.all(asked);
    expect(useChatTranslationStore.getState().entries.size).toBe(0);
  });

  it('never lets auto-translate replace a message a person pressed', async () => {
    const answers: ((value: unknown) => void)[] = [];
    invokeMock.mockImplementation((cmd: string) =>
      cmd.startsWith('translate') ? new Promise((resolve) => answers.push(resolve)) : Promise.resolve(null),
    );
    const { translateMessage, translateLines } = useChatTranslationStore.getState();
    const auto = translateLines([line('x', 'Hola')], 'en');
    const click = translateMessage(line('x', 'Hola'), 'en');
    answers[0]([translated('x', 'Auto')]);
    await auto;
    expect(useChatTranslationStore.getState().entries.get('x')?.status).toBe('loading');
    answers[1](translated('x', 'Click'));
    await click;
    expect(useChatTranslationStore.getState().entries.get('x')?.translatedSpans).toEqual(['Click']);
  });

  it('shows a chat only the language its own rooms are waiting for', () => {
    const language = (code: string, rooms: string[], state: TranslationLanguage['state'] = 'downloading') =>
      ({ code, name: code, state, bytes: 0, percent: 0, waiting_ids: [], rooms }) satisfies TranslationLanguage;
    const languages = [
      language('es', ['alpha'], 'installed'),
      language('fr', ['alpha'], 'failed'),
      language('ja', ['beta']),
      language('de', ['kick:gamma'], 'removed'),
    ];
    expect(languageForRooms(languages, ['twitch:Alpha'])?.code).toBe('fr');
    expect(languageForRooms(languages, ['#alpha', 'beta'])?.code).toBe('ja');
    expect(languageForRooms(languages, ['kick:Gamma'])?.code).toBe('de');
    expect(languageForRooms(languages, ['delta'])).toBeNull();
  });

  it('isolates sibling rows so translating one row causes zero re-renders on siblings', async () => {
    const renders: Record<string, number> = { a: 0, b: 0 };

    const Row = memo(function Row({ id }: { id: string }) {
      renders[id] += 1;
      const tr = useMessageTranslation(id);
      return React.createElement('div', { 'data-row': id }, tr?.translatedSpans[0] ?? 'orig');
    });

    await act(async () => {
      root!.render(
        React.createElement(
          'div',
          null,
          React.createElement(Row, { id: 'a' }),
          React.createElement(Row, { id: 'b' }),
        ),
      );
    });
    expect(renders).toEqual({ a: 1, b: 1 });

    invokeMock.mockResolvedValueOnce({
      translated_spans: ['Hello'],
      detected_lang: 'es',
      target_lang: 'en',
      status: 'translated',
    });

    await act(async () => {
      await useChatTranslationStore.getState().translateMessage(line('a', 'Hola'), 'en');
    });

    expect(renders.a).toBeGreaterThan(1);
    expect(renders.b).toBe(1);
    expect(host.querySelector('[data-row="a"]')?.textContent).toBe('Hello');
    expect(host.querySelector('[data-row="b"]')?.textContent).toBe('orig');
  });

  it('re-translates instead of returning a stale entry when target language changes and resets on settings change', async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: Record<string, unknown>) =>
      cmd === 'translate_chat_message' ? translated('msg-lang', args?.targetLanguage === 'fr' ? 'Bonjour' : 'Hello') : null,
    );

    await useChatTranslationStore.getState().translateMessage(line('msg-lang', 'Hola'), 'en');
    expect(useChatTranslationStore.getState().entries.get('msg-lang')?.translatedSpans).toEqual(['Hello']);
    expect(useChatTranslationStore.getState().entries.get('msg-lang')?.requestedTarget).toBe('en');

    await useChatTranslationStore.getState().translateMessage(line('msg-lang', 'Hola'), 'fr');
    expect(useChatTranslationStore.getState().entries.get('msg-lang')?.translatedSpans).toEqual(['Bonjour']);
    expect(useChatTranslationStore.getState().entries.get('msg-lang')?.requestedTarget).toBe('fr');

    const prevSettings = useAppStore.getState().settings;
    useAppStore.setState({
      settings: {
        ...prevSettings,
        chat_translation: {
          target_language: 'de',
          auto_translate_global: false,
          auto_translate_channels: [],
          show_translate_button: true,
        },
      },
    });
    expect(useChatTranslationStore.getState().entries.size).toBe(0);
    useAppStore.setState({ settings: prevSettings });
  });
});

describe('useAutoTranslateFeed', () => {
  let host: HTMLDivElement;
  let root: Root | null = null;
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue([translated('live-1', 'Hello')]);
    useChatTranslationStore.getState().resetAll();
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
  });

  it('primes cursor without translating buffered history and filters live rows accurately', async () => {
    useAppStore.setState({
      settings: {
        ...originalSettings,
        chat_translation: {
          target_language: 'en',
          auto_translate_global: false,
          auto_translate_channels: ['twitch:alpha', BLENDED_AUTO_TRANSLATE_KEY],
          show_translate_button: true,
        },
      },
    });

    function Harness({
      messages,
      channelKey,
      isBlended = false,
    }: {
      messages: BackendChatMessage[];
      channelKey: string;
      isBlended?: boolean;
    }) {
      useAutoTranslateFeed({ messages, channelKey, isBlended });
      return null;
    }

    const buffered = [makeMsg('old-1', 'Hola buffered')];
    await act(async () => {
      root!.render(
        React.createElement(Harness, { messages: buffered, channelKey: 'twitch:alpha' }),
      );
    });
    expect(invokeMock).not.toHaveBeenCalled();

    const oldTs = String(Date.now() - 30_000);
    const nextBatch = [
      ...buffered,
      makeMsg('backfill-1', 'Hola backfill', { metadata: { from_backfill: true } as BackendChatMessage['metadata'] }),
      makeMsg('hist-1', 'Hola hist', { tags: { id: 'hist-1', historical: '1', 'tmi-sent-ts': String(Date.now()) } }),
      makeMsg('own-1', 'Hola own', { metadata: { is_own: true } as BackendChatMessage['metadata'] }),
      makeMsg('stale-1', 'Hola stale', { timestamp: oldTs, tags: { id: 'stale-1', 'tmi-sent-ts': oldTs } }),
      makeMsg('live-1', 'Hola amigo', { channel: 'alpha' }),
      makeMsg('live-2', 'Buenas'),
    ];
    await act(async () => {
      root!.render(
        React.createElement(Harness, { messages: nextBatch, channelKey: 'twitch:alpha' }),
      );
    });

    expect(invokeMock.mock.calls.filter(([cmd]) => cmd.startsWith('translate'))).toEqual([
      [
        'translate_chat_messages',
        {
          lines: [line('live-1', 'Hola amigo'), { ...line('live-2', 'Buenas'), channel: 'twitch:alpha' }],
          targetLanguage: 'en',
        },
      ],
    ]);
  });
});
