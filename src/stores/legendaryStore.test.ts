import { beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, answers } = vi.hoisted(() => ({
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
  answers: [] as unknown[],
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => (cmd === 'legendary_status' ? (answers.shift() ?? null) : null)),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: (event: { payload: unknown }) => void) => {
    handlers.set(name, cb);
    return () => handlers.delete(name);
  }),
  emit: vi.fn(async () => {}),
}));

vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { invoke } from '@tauri-apps/api/core';
import type { MultiNookSlot } from '../types';
import { useAppStore } from './AppStore';
import { usemultiNookStore } from './multiNookStore';
import {
  COLLECTION_ASK_HOLD_MS,
  __resetLegendaryStoreForTests,
  openLegendaryCollection,
  startLegendaryStatus,
  takeCollectionAsk,
  useLegendaryStore,
  watchedTwitchLogin,
} from './legendaryStore';

const status = (over: Record<string, unknown> = {}) => ({
  eligible: true,
  owns: true,
  chests: { free: 0, paid: 2, ftue: 0 },
  unacked: true,
  results_waiting: false,
  opening: false,
  can_show_entry: true,
  entry_label: 'Emote Collection, 8 of 20 · 2 Emote Chests',
  ...over,
});

const asks = () => vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'legendary_status').length;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('legendaryStore', () => {
  beforeEach(() => {
    __resetLegendaryStoreForTests();
    handlers.clear();
    answers.length = 0;
    vi.mocked(invoke).mockClear();
  });

  it('loads the status at boot, once however often it is started', async () => {
    answers.push(status());
    await startLegendaryStatus();
    await startLegendaryStatus();
    expect(asks()).toBe(1);
    expect(useLegendaryStore.getState().status?.chests.paid).toBe(2);
    expect(handlers.has('legendary-emotes-updated')).toBe(true);
    expect(handlers.has('app-locale-changed')).toBe(true);
  });

  it('takes a pushed status without asking, and asks again on a null push', async () => {
    answers.push(status());
    await startLegendaryStatus();
    handlers.get('legendary-emotes-updated')!({ payload: status({ results_waiting: true }) });
    expect(useLegendaryStore.getState().status?.results_waiting).toBe(true);
    expect(asks()).toBe(1);
    answers.push(status({ can_show_entry: false }));
    handlers.get('legendary-emotes-updated')!({ payload: null });
    await flush();
    expect(asks()).toBe(2);
    expect(useLegendaryStore.getState().status?.can_show_entry).toBe(false);
  });

  it('asks again when the app language changes, for Rust to reword the label', async () => {
    answers.push(status());
    await startLegendaryStatus();
    answers.push(status({ entry_label: 'Emote-Sammlung, 8 von 20' }));
    handlers.get('app-locale-changed')!({ payload: {} });
    await flush();
    expect(asks()).toBe(2);
    expect(useLegendaryStore.getState().status?.entry_label).toBe('Emote-Sammlung, 8 von 20');
  });

  it('drops an answer a newer push overtook', async () => {
    let release!: (value: unknown) => void;
    vi.mocked(invoke).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const started = startLegendaryStatus();
    await flush();
    handlers.get('legendary-emotes-updated')!({ payload: status({ opening: true }) });
    release(status({ opening: false }));
    await started;
    expect(useLegendaryStore.getState().status?.opening).toBe(true);
  });
});

describe('openLegendaryCollection, the one way in', () => {
  beforeEach(() => {
    __resetLegendaryStoreForTests();
    useAppStore.setState({ currentStream: null });
    usemultiNookStore.setState({ isMultiNookActive: false, slots: [], activeChatChannelId: null });
    vi.useRealTimers();
  });

  it('in MultiNook, asks for the chat slot the person last used, never the main stream', () => {
    const slot = (id: string, channelLogin: string, channelId: string, provider?: 'kick') =>
      ({ id, channelLogin, channelId, ...(provider ? { provider } : {}) }) as unknown as MultiNookSlot;
    useAppStore.setState({
      currentStream: { user_id: '99', user_login: 'main', user_name: 'Main' } as unknown as ReturnType<
        typeof useAppStore.getState
      >['currentStream'],
    });
    usemultiNookStore.setState({
      isMultiNookActive: true,
      slots: [slot('a', 'first', '11'), slot('b', 'second', '22'), slot('c', 'kicker', 'k3', 'kick')],
      activeChatChannelId: 'twitch:second',
    });
    openLegendaryCollection();
    expect(useLegendaryStore.getState().collectionAsk?.channelId).toBe('22');
    expect(takeCollectionAsk({ channelId: '99', login: 'main' })).toBe(false);
    expect(takeCollectionAsk({ channelId: '22', login: 'second' })).toBe(true);
    usemultiNookStore.setState({ activeChatChannelId: 'kick:kicker' });
    openLegendaryCollection();
    expect(useLegendaryStore.getState().collectionAsk?.channelId).toBe('99');
    usemultiNookStore.setState({ isMultiNookActive: false });
    useAppStore.setState({ currentStream: null });
    openLegendaryCollection();
    expect(useLegendaryStore.getState().collectionAsk?.channelId).toBeNull();
  });

  it("names the chat on screen for a notice click: MultiNook's active Twitch slot, else the main stream, else none", () => {
    const slot = (id: string, channelLogin: string, channelId: string, provider?: 'kick') =>
      ({ id, channelLogin, channelId, ...(provider ? { provider } : {}) }) as unknown as MultiNookSlot;
    expect(watchedTwitchLogin()).toBeNull();
    useAppStore.setState({
      currentStream: { user_id: '99', user_login: 'main', user_name: 'Main' } as unknown as ReturnType<
        typeof useAppStore.getState
      >['currentStream'],
    });
    expect(watchedTwitchLogin()).toBe('main');
    usemultiNookStore.setState({
      isMultiNookActive: true,
      slots: [slot('a', 'first', '11'), slot('b', 'second', '22'), slot('c', 'kicker', 'k3', 'kick')],
      activeChatChannelId: 'twitch:second',
    });
    expect(watchedTwitchLogin()).toBe('second');
    usemultiNookStore.setState({ activeChatChannelId: 'kick:kicker' });
    expect(watchedTwitchLogin()).toBe('main');
    usemultiNookStore.setState({ isMultiNookActive: false, activeChatChannelId: 'twitch:second' });
    expect(watchedTwitchLogin()).toBe('main');
  });

  it('with no channel named, asks for the Twitch channel being watched', () => {
    useAppStore.setState({
      currentStream: { user_id: '99', user_login: 'watched', user_name: 'Watched' } as unknown as ReturnType<
        typeof useAppStore.getState
      >['currentStream'],
    });
    openLegendaryCollection();
    expect(useLegendaryStore.getState().collectionAsk?.channelId).toBe('99');
    expect(takeCollectionAsk({ channelId: '42', login: 'chan' })).toBe(false);
    expect(takeCollectionAsk({ channelId: '99', login: 'watched' })).toBe(true);
    useAppStore.setState({
      currentStream: { user_id: 'k1', user_login: 'kickchan', provider: 'kick' } as unknown as ReturnType<
        typeof useAppStore.getState
      >['currentStream'],
    });
    openLegendaryCollection();
    expect(useLegendaryStore.getState().collectionAsk?.channelId).toBeNull();
  });

  it('is taken once, by the chat it names', () => {
    openLegendaryCollection({ channelId: '42' });
    expect(takeCollectionAsk({ channelId: '7', login: 'other' })).toBe(false);
    expect(takeCollectionAsk({ channelId: '42', login: 'chan' })).toBe(true);
    expect(takeCollectionAsk({ channelId: '42', login: 'chan' })).toBe(false);
  });

  it('matches a login without case, and with no channel named, any Twitch chat', () => {
    openLegendaryCollection({ login: 'Summit1G' });
    expect(takeCollectionAsk({ channelId: null, login: 'xqc' })).toBe(false);
    expect(takeCollectionAsk({ channelId: null, login: 'summit1g' })).toBe(true);
    openLegendaryCollection();
    expect(takeCollectionAsk({ channelId: '7', login: 'other' })).toBe(true);
  });

  it('drops an ask nobody took within a minute', () => {
    vi.useFakeTimers();
    openLegendaryCollection();
    vi.advanceTimersByTime(COLLECTION_ASK_HOLD_MS + 1);
    expect(takeCollectionAsk({ channelId: '42', login: 'chan' })).toBe(false);
    expect(useLegendaryStore.getState().collectionAsk).toBeNull();
    vi.useRealTimers();
  });
});
