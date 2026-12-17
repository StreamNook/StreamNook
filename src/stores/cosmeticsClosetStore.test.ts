// Unit tests for cosmeticsClosetStore: tagged slot cache sync, safe Keep capture, color normalization, and upfront diagnostics.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import type { ExternalPickerView, StreamNookPickerView } from '../types/profileView';

const { applyLocalMock, invokeMock, listenMock, picksState } = vi.hoisted(() => {
  const state: {
    userId: string | null;
    ext: ExternalPickerView | null;
    sn: StreamNookPickerView | null;
    patchExt: (fn: (ext: ExternalPickerView) => ExternalPickerView) => void;
    patchSn: (fn: (sn: StreamNookPickerView) => StreamNookPickerView) => void;
  } = {
    userId: null,
    ext: null,
    sn: null,
    patchExt: (fn) => {
      if (state.ext) state.ext = fn(state.ext);
    },
    patchSn: (fn) => {
      if (state.sn) state.sn = fn(state.sn);
    },
  };
  return {
    applyLocalMock: vi.fn((_userId: string, _change: unknown) => true),
    invokeMock: vi.fn((_cmd: string, _args?: unknown) => Promise.resolve([])),
    listenMock: vi.fn(async (_event: string, _handler: unknown) => () => {}),
    picksState: state,
  };
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: unknown) => invokeMock(cmd, args),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: (event: string, handler: unknown) => listenMock(event, handler),
}));

vi.mock('../services/cosmeticsCache', () => ({
  applyLocalCosmeticSelection: (userId: string, change: unknown) => applyLocalMock(userId, change),
}));

vi.mock('../mobile/profile/picksStore', () => ({
  usePicksStore: {
    getState: () => picksState,
    setState: (partial: Partial<typeof picksState>) => Object.assign(picksState, partial),
  },
}));

import {
  applyClosetResultToLocalCaches,
  buildCosmeticCacheChange,
  buildLookFromPickerState,
  buildQuickSeventvBadgeSelection,
  diagnoseLookIssues,
  NAMED_TWITCH_CHAT_COLORS,
  normalizeTwitchChatColor,
  resetCosmeticsClosetStartedForTest,
  twitchChatColorHex,
  type ClosetApplyResult,
  type CosmeticLook,
} from './cosmeticsClosetStore';
import { usePicksStore } from '../mobile/profile/picksStore';

function sampleExt(overrides?: Partial<ExternalPickerView>): ExternalPickerView {
  return {
    seventv_signed_in: true,
    seventv_user_id: '7tv-u1',
    paints: [
      { id: 'p1', name: 'Neon', def: { id: 'p1', name: 'Neon' } as never, worn: true },
      { id: 'p2', name: 'Sub Only', def: { id: 'p2', name: 'Sub Only' } as never, worn: false, cannot_wear: true },
    ],
    seventv_badges: [
      {
        badge: { id: 'b1', name: 'Crown', title: 'Crown', url: 'https://cdn.7tv.app/badge/b1/4x.webp', fallbacks: [] },
        worn: false,
      },
      {
        badge: { id: 'b2', name: 'Locked', title: 'Locked', url: 'https://cdn.7tv.app/badge/b2/4x.webp', fallbacks: [] },
        worn: false,
        cannot_wear: true,
      },
    ],
    drops_signed_in: true,
    twitch_selectable: [
      { id: 'predictions', version: 'blue-1', title: 'Predictions Blue', image_url: 'https://cdn/blue', is_selected: true },
      { id: 'predictions', version: 'pink-2', title: 'Predictions Pink', image_url: 'https://cdn/pink', is_selected: false },
    ],
    twitch_earned: [],
    chat_clients: [],
    chat_color: '#1e90ff',
    named_colors: NAMED_TWITCH_CHAT_COLORS.map((c) => ({ label: t(c.labelKey), value: c.value, hex: c.hex })),
    ...overrides,
  };
}

function sampleSn(overrides?: Partial<StreamNookPickerView>): StreamNookPickerView {
  return {
    badges: [
      { slug: 'founder', name: 'Founder', image_url: 'https://cdn/founder.png', worn: true },
    ],
    badge_hidden: false,
    atmospheres: [],
    theme: 'tier',
    show_chat_toggle: true,
    chat_atmosphere: true,
    ...overrides,
  };
}

describe('cosmeticsClosetStore', () => {
  beforeEach(() => {
    applyLocalMock.mockClear();
    invokeMock.mockReset();
    listenMock.mockClear();
    resetCosmeticsClosetStartedForTest();
    usePicksStore.setState({ userId: null, ext: null, sn: null });
  });

  it('normalizes Twitch named hexes to snake_case while keeping custom Prime/Turbo hexes', () => {
    expect(normalizeTwitchChatColor('#1E90FF')).toBe('dodger_blue');
    expect(normalizeTwitchChatColor('#8a2be2')).toBe('blue_violet');
    expect(normalizeTwitchChatColor('Golden Rod')).toBe('golden_rod');
    expect(normalizeTwitchChatColor('dodger_blue')).toBe('dodger_blue');
    expect(normalizeTwitchChatColor('#A1B2C3')).toBe('#a1b2c3');
    expect(normalizeTwitchChatColor('   ')).toBe('');
    expect(twitchChatColorHex('dodger_blue')).toBe('#1e90ff');
    expect(twitchChatColorHex('#A1B2C3')).toBe('#a1b2c3');
  });

  it('captures Keep instead of Clear for disconnected or empty providers when saving current look', () => {
    const disconnectedExt = sampleExt({
      seventv_signed_in: false,
      drops_signed_in: false,
      chat_color: undefined,
    });
    const nonMemberSn = sampleSn({ badges: [] });
    const look = buildLookFromPickerState('Safe Look', disconnectedExt, nonMemberSn, { isMember: false });
    expect(look.seventvPaint).toEqual({ mode: 'keep' });
    expect(look.seventvBadge).toEqual({ mode: 'keep' });
    expect(look.twitchBadge).toEqual({ mode: 'keep' });
    expect(look.chatColor).toEqual({ mode: 'keep' });
    expect(look.streamnookBadge).toEqual({ mode: 'keep' });

    const connectedLook = buildLookFromPickerState('Live Look', sampleExt(), sampleSn(), { isMember: true });
    expect(connectedLook.seventvPaint).toEqual({ mode: 'set', value: { id: 'p1', name: 'Neon' } });
    expect(connectedLook.seventvBadge).toEqual({ mode: 'clear' });
    expect(connectedLook.twitchBadge).toEqual({
      mode: 'set',
      value: {
        setId: 'predictions',
        version: 'blue-1',
        title: 'Predictions Blue',
        imageUrl: 'https://cdn/blue',
      },
    });
    expect(connectedLook.chatColor).toEqual({ mode: 'set', value: 'dodger_blue' });
    expect(connectedLook.streamnookBadge).toEqual({ mode: 'set', value: 'founder' });

    const hiddenSnLook = buildLookFromPickerState(
      'Hidden SN',
      sampleExt({ chat_color: '#a1b2c3', paints: [] }),
      sampleSn({ badge_hidden: true }),
      { isMember: true },
    );
    expect(hiddenSnLook.seventvPaint).toEqual({ mode: 'keep' });
    expect(hiddenSnLook.chatColor).toEqual({ mode: 'set', value: '#a1b2c3' });
    expect(hiddenSnLook.streamnookBadge).toEqual({ mode: 'clear' });
  });

  it('updates local cosmetic cache strictly for changed slots without wiping Keep or failed slots', () => {
    const paintDef = { id: 'p1', name: 'Neon' };
    const partialResult: ClosetApplyResult = {
      lookId: 'l1',
      lookName: 'Neon',
      userId: 'u-123',
      applied: ['seventv_paint', 'twitch_badge'],
      skipped: ['chat_color', 'streamnook_badge'],
      failed: [{ slot: 'seventv_badge', message: '7TV subscription required' }],
      seventvPaint: { status: 'set', id: 'p1', def: paintDef },
      seventvBadge: { status: 'unchanged' },
      twitchBadge: { setId: 'predictions', version: 'pink-2' },
      streamnookBadge: { status: 'unchanged' },
    };

    const change = buildCosmeticCacheChange(partialResult);
    expect(change).toEqual({ paintId: 'p1', paint: paintDef });
    expect('badgeId' in change).toBe(false);

    usePicksStore.setState({ userId: 'u-123', ext: sampleExt(), sn: sampleSn() });
    applyClosetResultToLocalCaches(partialResult);

    expect(applyLocalMock).toHaveBeenCalledTimes(1);
    expect(applyLocalMock).toHaveBeenCalledWith('u-123', { paintId: 'p1', paint: paintDef });

    const updatedExt = usePicksStore.getState().ext!;
    const selectedTw = updatedExt.twitch_selectable.filter((b) => b.is_selected);
    expect(selectedTw).toHaveLength(1);
    expect(selectedTw[0].id).toBe('predictions');
    expect(selectedTw[0].version).toBe('pink-2');

    applyLocalMock.mockClear();
    applyClosetResultToLocalCaches({
      ...partialResult,
      seventvPaint: { status: 'unchanged' },
      seventvBadge: { status: 'unchanged' },
    });
    expect(applyLocalMock).not.toHaveBeenCalled();

    applyClosetResultToLocalCaches({
      ...partialResult,
      seventvPaint: { status: 'cleared' },
      seventvBadge: { status: 'unchanged' },
    });
    expect(applyLocalMock).toHaveBeenCalledWith('u-123', { paintId: null, paint: null });
  });

  it('diagnoses upfront look warnings for disconnected auth, sub-gated items, and missing ownership', () => {
    const look: CosmeticLook = {
      id: 'l-warn',
      name: 'Warned',
      twitchBadge: { mode: 'set', value: { setId: 'predictions', version: 'pink-2' } },
      seventvBadge: { mode: 'set', value: { id: 'missing-b' } },
      seventvPaint: { mode: 'set', value: { id: 'p2' } },
      chatColor: { mode: 'keep' },
      streamnookBadge: { mode: 'set', value: 'founder' },
      createdAtMs: 0,
      updatedAtMs: 0,
    };

    const issues = diagnoseLookIssues(
      look,
      sampleExt({ drops_signed_in: false }),
      sampleSn({ badges: [] }),
      t,
      { isMember: false },
    );
    expect(issues).toEqual([
      { slot: 'seventv_paint', label: '7TV sub required' },
      { slot: 'seventv_badge', label: 'No longer owned' },
      { slot: 'twitch_badge', label: 'Drops sign-in needed' },
      { slot: 'streamnook_badge', label: 'Membership required' },
    ]);

    const disconnectedIssues = diagnoseLookIssues(
      look,
      sampleExt({ seventv_signed_in: false }),
      sampleSn(),
      t,
      { isMember: true },
    );
    expect(disconnectedIssues.filter((i) => i.label === 'Connect 7TV')).toHaveLength(2);
  });

  it('builds valid V4 7TV badge selection for quick swaps without legacy host stubs', () => {
    const ext = sampleExt();
    const withUrl = buildQuickSeventvBadgeSelection('b1', ext.seventv_badges[0]);
    expect(withUrl).toEqual({
      badgeId: 'b1',
      badge: {
        id: 'b1',
        name: 'Crown',
        description: 'Crown',
        images: [{ url: 'https://cdn.7tv.app/badge/b1/4x.webp', scale: 4, mime: 'image/webp' }],
      },
    });
    expect('host' in (withUrl.badge as Record<string, unknown>)).toBe(false);

    const withoutUrl = buildQuickSeventvBadgeSelection('b1', {
      ...ext.seventv_badges[0],
      badge: { ...ext.seventv_badges[0].badge, url: '' },
    });
    expect(withoutUrl).toEqual({ badgeId: 'b1' });
    expect('badge' in withoutUrl).toBe(false);

    expect(buildQuickSeventvBadgeSelection(null, null)).toEqual({ badgeId: null, badge: null });
  });
});
