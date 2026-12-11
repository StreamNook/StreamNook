// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MultiNookSlot } from '../../types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), { getState: () => ({ settings: {}, addToast: () => {} }), setState: vi.fn(), subscribe: vi.fn() }),
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
}));
vi.mock('../../utils/settingsBroadcast', () => ({ patchSettings: vi.fn().mockResolvedValue(undefined) }));

import { usemultiNookStore } from '../../stores/multiNookStore';
import { useMultiNookChatFocus } from './useMultiNookChatFocus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const slot = (id: string, channelLogin: string): MultiNookSlot => ({ id, channelLogin, volume: 1, muted: false, isFocused: false });

type Focus = ReturnType<typeof useMultiNookChatFocus>;
const onRender = vi.fn<(focus: Focus) => void>();
function Probe({ pinned }: { pinned: boolean }) {
  onRender(useMultiNookChatFocus(pinned));
  return null;
}
const renders = () => onRender.mock.calls.length;
const seen = () => onRender.mock.calls.at(-1)?.[0];

let root: Root;
beforeEach(() => {
  onRender.mockClear();
  usemultiNookStore.setState({ slots: [slot('a', 'alpha'), slot('b', 'beta')], activeChatChannelId: 'twitch:alpha' });
  root = createRoot(document.createElement('div'));
});
afterEach(() => act(() => root.unmount()));

describe('which chats follow the grid focus', () => {
  it('a pinned chat is not re-rendered when the viewer moves between slices', () => {
    act(() => root.render(<Probe pinned />));
    const before = renders();
    act(() => usemultiNookStore.setState({ activeChatChannelId: 'twitch:beta' }));
    act(() => usemultiNookStore.setState({ slots: [slot('a', 'alpha'), slot('b', 'beta'), slot('c', 'gamma')] }));
    expect(renders()).toBe(before);
    expect(seen()).toEqual({ activeChatChannelId: null, slots: [] });
  });

  it('a chat that follows the grid sees every focus change', () => {
    act(() => root.render(<Probe pinned={false} />));
    expect(seen()?.activeChatChannelId).toBe('twitch:alpha');
    act(() => usemultiNookStore.setState({ activeChatChannelId: 'twitch:beta' }));
    expect(seen()?.activeChatChannelId).toBe('twitch:beta');
    expect(seen()?.slots.map((s) => s.channelLogin)).toEqual(['alpha', 'beta']);
  });
});
