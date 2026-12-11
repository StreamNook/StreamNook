import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MultiNookSlot, MultiNookTileMeta } from '../types';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  startStream: vi.fn().mockResolvedValue(undefined),
  appState: {
    settings: {} as Record<string, unknown>,
    addToast: vi.fn(),
    startStream: vi.fn(),
  },
}));
mocks.appState.startStream = mocks.startStream;

vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => mocks.invoke(...a) }));
vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), {
    getState: () => mocks.appState,
    setState: vi.fn(),
    subscribe: vi.fn(),
  }),
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
}));
vi.mock('../utils/settingsBroadcast', () => ({ patchSettings: vi.fn().mockResolvedValue(undefined) }));

import { usemultiNookStore } from './multiNookStore';
import { patchSettings } from '../utils/settingsBroadcast';

function slot(id: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return { id, channelLogin: 'shared', volume: 1, muted: true, isFocused: false, ...over };
}

const report = (live: boolean, started_at?: string | null): MultiNookTileMeta => ({
  login: 'shared',
  live,
  title: null,
  game_name: null,
  tags: null,
  broadcaster_type: null,
  user_id: null,
  display_name: null,
  profile_image_url: null,
  started_at,
});

const tile = (id?: string) =>
  id
    ? usemultiNookStore.getState().slots.find((s) => s.id === id)!
    : usemultiNookStore.getState().slots[0];

beforeEach(() => {
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue(undefined);
  mocks.startStream.mockReset();
  mocks.startStream.mockResolvedValue(undefined);
  mocks.appState.settings = {};
  mocks.appState.addToast.mockReset();
  vi.mocked(patchSettings).mockClear();
  usemultiNookStore.setState({
    slots: [slot('tile-1', { offline: false, streamUrl: 'http://localhost:1/stream.m3u8' })],
    maximizedSlotId: null,
    activeChatChannelId: null,
    isMultiNookActive: true,
  });
});

describe('multiNookStore startedAt lifecycle', () => {
  it('applySlotMetadata sets, keeps, and clears startedAt while preserving object identity', () => {
    const start = '2026-12-10T12:00:00Z';
    usemultiNookStore.getState().applySlotMetadata([report(true, start)]);
    expect(tile().startedAt).toBe(start);

    const slotsBefore = usemultiNookStore.getState().slots;
    const tileBefore = tile();
    usemultiNookStore.getState().applySlotMetadata([report(true, start)]);
    expect(usemultiNookStore.getState().slots).toBe(slotsBefore);
    expect(tile()).toBe(tileBefore);

    usemultiNookStore.getState().applySlotMetadata([report(true, null)]);
    expect(tile()).toBe(tileBefore);
    expect(tile().startedAt).toBe(start);

    usemultiNookStore.getState().applySlotMetadata([report(false, start)]);
    expect(tile().startedAt).toBeUndefined();
    expect(tile().offline).toBe(true);
  });

  it('markSlotEnded clears startedAt and respects the no-op guard', () => {
    usemultiNookStore.setState({
      slots: [
        slot('kick-1', {
          provider: 'kick',
          offline: true,
          loadError: true,
          streamUrl: undefined,
          startedAt: '2026-12-10T10:00:00Z',
        }),
      ],
    });
    usemultiNookStore.getState().markSlotEnded('kick-1');
    expect(tile('kick-1').startedAt).toBeUndefined();

    const slotsAfter = usemultiNookStore.getState().slots;
    usemultiNookStore.getState().markSlotEnded('kick-1');
    expect(usemultiNookStore.getState().slots).toBe(slotsAfter);
  });

  it('batchLoadMissingStreams clears offline for non-Twitch and preserves Twitch tri-state', async () => {
    mocks.invoke.mockImplementation((cmd: string, args: { streamId?: string }) => {
      if (cmd === 'start_multi_nook') return Promise.resolve(`http://localhost/proxy/${args.streamId}`);
      return Promise.resolve(undefined);
    });
    usemultiNookStore.setState({
      slots: [
        slot('kick-retry', { provider: 'kick', channelLogin: 'kickch', offline: true }),
        slot('tw-retry', { channelLogin: 'tw1', offline: true }),
        slot('tw-fresh', { channelLogin: 'tw2', offline: undefined }),
        slot('tw-live', { channelLogin: 'tw3', offline: false }),
      ],
    });

    await usemultiNookStore.getState().batchLoadMissingStreams();

    expect(tile('kick-retry').offline).toBe(false);
    expect(tile('tw-retry').offline).toBeUndefined();
    expect(tile('tw-fresh').offline).toBeUndefined();
    expect(tile('tw-live').offline).toBe(false);
  });

  it('addSlot captures started_at for Twitch and live non-Twitch, ignoring offline non-Twitch', async () => {
    usemultiNookStore.setState({ slots: [] });
    mocks.invoke.mockImplementation((cmd: string, args: { provider?: string; channel?: string; login?: string }) => {
      if (cmd === 'resolve_stream_for_login') {
        return Promise.resolve({
          user_id: '10',
          user_name: 'TwitchUser',
          started_at: '2026-12-10T11:00:00Z',
        });
      }
      if (cmd === 'provider_channel_meta' && args.channel === 'kicklive') {
        return Promise.resolve({
          user_id: '20',
          user_name: 'KickLive',
          is_live: true,
          started_at: '2026-12-10T11:30:00Z',
        });
      }
      if (cmd === 'provider_channel_meta' && args.channel === 'kickoff') {
        return Promise.resolve({
          user_id: '21',
          user_name: 'KickOff',
          is_live: false,
          started_at: '2026-12-10T09:00:00Z',
        });
      }
      return Promise.resolve(undefined);
    });

    await usemultiNookStore.getState().addSlot('twitchuser', 'twitch');
    await usemultiNookStore.getState().addSlot('kicklive', 'kick');
    await usemultiNookStore.getState().addSlot('kickoff', 'kick');

    const slots = usemultiNookStore.getState().slots;
    expect(slots.find((s) => s.channelLogin === 'twitchuser')?.startedAt).toBe('2026-12-10T11:00:00Z');
    expect(slots.find((s) => s.channelLogin === 'kicklive')?.startedAt).toBe('2026-12-10T11:30:00Z');
    expect(slots.find((s) => s.channelLogin === 'kickoff')?.startedAt).toBeUndefined();
  });

  it('patchSlotMeta patches live slots without saving and aborts on offline, errored, or missing slots', () => {
    usemultiNookStore.setState({
      slots: [
        slot('live-kick', { provider: 'kick', offline: false }),
        slot('off-kick', { provider: 'kick', offline: true }),
        slot('err-kick', { provider: 'kick', loadError: true }),
      ],
    });

    usemultiNookStore.getState().patchSlotMeta('live-kick', {
      startedAt: '2026-12-10T12:15:00Z',
      title: 'Live Title',
      gameName: 'Chess',
    });
    expect(tile('live-kick').startedAt).toBe('2026-12-10T12:15:00Z');
    expect(tile('live-kick').title).toBe('Live Title');
    expect(tile('live-kick').gameName).toBe('Chess');
    expect(patchSettings).not.toHaveBeenCalled();

    const slotsSame = usemultiNookStore.getState().slots;
    usemultiNookStore.getState().patchSlotMeta('live-kick', { startedAt: '2026-12-10T12:15:00Z' });
    expect(usemultiNookStore.getState().slots).toBe(slotsSame);

    usemultiNookStore.getState().patchSlotMeta('off-kick', { startedAt: '2026-12-10T12:15:00Z' });
    usemultiNookStore.getState().patchSlotMeta('err-kick', { startedAt: '2026-12-10T12:15:00Z' });
    usemultiNookStore.getState().patchSlotMeta('missing', { startedAt: '2026-12-10T12:15:00Z' });
    expect(tile('off-kick').startedAt).toBeUndefined();
    expect(tile('err-kick').startedAt).toBeUndefined();
  });

  it('saveSlots and loadStoredSlots strip startedAt', async () => {
    usemultiNookStore.setState({
      slots: [slot('tile-1', { startedAt: '2026-12-10T12:00:00Z' })],
    });
    await usemultiNookStore.getState().saveSlots();
    const saved = vi.mocked(patchSettings).mock.calls[0][0] as unknown as {
      multi_nook_slots: MultiNookSlot[];
    };
    expect(saved.multi_nook_slots[0]).not.toHaveProperty('startedAt');

    mocks.appState.settings = {
      multi_nook_slots: [slot('tile-restored', { startedAt: '2026-12-10T08:00:00Z' })],
    };
    usemultiNookStore.getState().loadStoredSlots();
    expect(tile('tile-restored')).not.toHaveProperty('startedAt');
  });

  it('promoteSlotToSolo forwards startedAt when live and empty string when offline or errored', async () => {
    mocks.invoke.mockResolvedValue(null);
    usemultiNookStore.setState({
      slots: [slot('live-1', { channelLogin: 'alpha', startedAt: '2026-12-10T10:00:00Z' })],
    });
    await usemultiNookStore.getState().promoteSlotToSolo('live-1');
    expect(mocks.startStream).toHaveBeenCalledWith(
      'alpha',
      expect.objectContaining({ started_at: '2026-12-10T10:00:00Z' }),
      false,
      undefined,
    );

    mocks.startStream.mockClear();
    usemultiNookStore.setState({
      slots: [
        slot('off-1', {
          channelLogin: 'beta',
          offline: true,
          startedAt: '2026-12-10T10:00:00Z',
        }),
      ],
    });
    await usemultiNookStore.getState().promoteSlotToSolo('off-1');
    expect(mocks.startStream).toHaveBeenCalledWith(
      'beta',
      expect.objectContaining({ started_at: '' }),
      false,
      undefined,
    );
  });
});
