// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../stores/AppStore';
import { useChatProfileStore } from '../../stores/chatProfileStore';
import { MobileChatProfileSheet } from './MobileChatProfileSheet';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../ui/MobileSheet', () => ({
  MobileSheet: ({
    open,
    title,
    children,
  }: {
    open: boolean;
    title?: string;
    children: React.ReactNode;
  }) =>
    open ? (
      <div data-mobile-sheet="" aria-label={title}>
        {children}
      </div>
    ) : null,
}));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async (cmd: string, args?: Record<string, unknown>) => {
    if (cmd === 'set_active_chat_profile') {
      return {
        effective_id: (args?.profileId as string | null) ?? null,
        source: 'manual',
        broadcast_active: false,
      };
    }
    return new Promise(() => {});
  }),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

describe('MobileChatProfileSheet', () => {
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
  });

  afterEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
  });

  it('lists Default + built-in profiles, switches profile, and fires onManageProfiles handoff', async () => {
    const onClose = vi.fn();
    const onManageProfiles = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <MobileChatProfileSheet open onClose={onClose} onManageProfiles={onManageProfiles} />,
      );
    });

    const text = document.body.textContent ?? '';
    expect(text).toContain('Default');
    expect(text).toContain('Watching');
    expect(text).toContain('Streaming');
    expect(text).toContain('Modding');
    expect(text).toContain('Fast Chat');
    expect(text).not.toContain('Mute pings');

    const fastBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Fast Chat'),
    );
    expect(fastBtn).toBeTruthy();
    await act(async () => {
      fastBtn!.click();
    });
    expect(useChatProfileStore.getState().effectiveId).toBe('fast');
    expect(onClose).toHaveBeenCalledTimes(1);

    const manageBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Manage profiles'),
    );
    expect(manageBtn).toBeTruthy();
    await act(async () => {
      manageBtn!.click();
    });
    expect(onManageProfiles).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    host.remove();
  });
});
