import { beforeEach, describe, expect, it, vi } from 'vitest';

// SN-296: the badge order and the hidden badge services are Rust's. A window
// that saves a `chat_design` built from an older copy keeps the store's copy
// of those two fields (it ignores its own settings event, so nothing else
// would fix it), and the badge services lane writes them into the store
// through a local-only action.

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from './AppStore';
import type { Settings } from '../types';

function hold(design: Record<string, unknown>) {
  const settings = useAppStore.getState().settings;
  useAppStore.setState({
    settings: { ...settings, chat_design: { ...settings.chat_design, ...design } } as unknown as Settings,
  });
}

beforeEach(() => {
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(undefined);
});

describe('Rust-owned chat_design fields in the store', () => {
  // Fails without the change: `next` takes the caller's `chat_design` whole.
  it('updateSettings with an old badge order and badge services keeps the store copy', async () => {
    hold({ badge_order: ['streamnook', 'platform'], hidden_badge_providers: ['ffz'], font_size: 14 });
    const held = useAppStore.getState().settings;
    const stale = {
      ...held,
      chat_design: { ...held.chat_design, badge_order: [], hidden_badge_providers: [], font_size: 18 },
    } as unknown as Settings;
    await useAppStore.getState().updateSettings(stale);
    const design = useAppStore.getState().settings.chat_design!;
    expect(design.font_size).toBe(18);
    expect(design.badge_order).toEqual(['streamnook', 'platform']);
    expect(design.hidden_badge_providers).toEqual(['ffz']);
    expect(invokeMock).toHaveBeenCalledWith('patch_settings', expect.anything());
  });

  // Fails without the change: the action does not exist.
  it('setRustOwnedChatDesign sets only the Rust-owned fields and invokes nothing', () => {
    hold({ hidden_badge_providers: [], font_size: 14 });
    useAppStore.getState().setRustOwnedChatDesign({ hidden_badge_providers: ['dankchat'], font_size: 30 } as never);
    const design = useAppStore.getState().settings.chat_design!;
    expect(design.hidden_badge_providers).toEqual(['dankchat']);
    expect(design.font_size).toBe(14);
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
