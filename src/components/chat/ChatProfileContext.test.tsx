// @vitest-environment happy-dom
import { act, memo } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../stores/AppStore';
import { useChatProfileStore } from '../../stores/chatProfileStore';
import { ChatProfileProvider } from './ChatProfileContext';
import {
  useChatProfileControl,
  useEffectiveChatSettings,
} from './chatProfileContextStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(() => new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

describe('ChatProfileContext split rendering isolation', () => {
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
  });

  afterEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
  });

  it('causes zero re-renders of EffectiveChatSettings consumers on unrelated AppSettings writes', async () => {
    let rowRenders = 0;
    let lastFontSize: number | undefined;
    let lastControlProfileId: string | null = null;

    const EffectiveRowConsumer = memo(() => {
      rowRenders += 1;
      const eff = useEffectiveChatSettings();
      lastFontSize = eff.chatDesign?.font_size;
      return <div data-testid="row">{eff.chatDesign?.font_size ?? 14}</div>;
    });

    const ControlConsumer = memo(() => {
      const ctrl = useChatProfileControl();
      lastControlProfileId = ctrl.profile?.id ?? null;
      return <div data-testid="ctrl">{ctrl.profile?.name ?? 'Default'}</div>;
    });

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <ChatProfileProvider>
          <EffectiveRowConsumer />
          <ControlConsumer />
        </ChatProfileProvider>,
      );
    });

    const baselineRenders = rowRenders;
    expect(baselineRenders).toBe(1);
    expect(lastControlProfileId).toBeNull();

    await act(async () => {
      useAppStore.setState((s) => ({
        settings: {
          ...s.settings,
          theme: 'catppuccin-latte',
          quality: '1080p60',
          video_player: { ...s.settings.video_player, volume: 0.42 },
        },
      }));
    });

    expect(rowRenders).toBe(baselineRenders);

    await act(async () => {
      useChatProfileStore.getState().setOptimisticActive('streaming');
    });

    expect(rowRenders).toBe(baselineRenders + 1);
    expect(lastFontSize).toBe(16);
    expect(lastControlProfileId).toBe('streaming');

    await act(async () => root.unmount());
    host.remove();
  });
});
