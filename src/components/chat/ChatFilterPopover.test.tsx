// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChatFilterPopover from './ChatFilterPopover';
import ChatFilterStrip from './ChatFilterStrip';
import { useAppStore } from '../../stores/AppStore';
import { useLocalChatViewStore } from '../../stores/localChatViewStore';

MotionGlobalConfig.skipAnimations = true;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
  useAppStore.setState((s) => ({
    settings: {
      ...s.settings,
      chat_filters: {
        ...s.settings.chat_filters,
        hide_bots: false,
        hide_commands: false,
      },
      chat_query: {
        ...s.settings.chat_query,
        filters: [
          { id: 'f-links', name: 'Links', expr: 'flags.has_link', enabled: true },
          { id: 'f-disabled', name: 'Disabled', expr: 'flags.sub', enabled: false },
        ],
      },
    },
  }));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
});

describe('ChatFilterPopover and ChatFilterStrip', () => {
  it('toggles all 4 presets, stops propagation on trigger click, sets aria-expanded, and closes on Escape', async () => {
    const parentClick = vi.fn();
    const onFilterChange = vi.fn();

    await act(async () => {
      root.render(
        <div onClick={parentClick}>
          <ChatFilterPopover
            channelKey="forsen"
            surfaceId="main-chat"
            filterId={null}
            onFilterIdChange={onFilterChange}
          />
          <ChatFilterStrip
            channelKey="forsen"
            surfaceId="main-chat"
            filterId={null}
            onFilterIdChange={onFilterChange}
          />
        </div>,
      );
    });

    expect(host.querySelector('[data-chat-filter-strip]')).toBeNull();

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Filter chat"]');
    expect(trigger).not.toBeNull();
    expect(trigger?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(trigger?.querySelector('.dropdown-label')).toBeNull();

    await act(async () => {
      trigger!.click();
    });

    expect(parentClick).not.toHaveBeenCalled();
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat filters"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.hasAttribute('data-sn-owns-keys')).toBe(true);

    const labels = ['Mods only', 'Subs only', 'Hide bots', 'Hide commands'];
    for (const label of labels) {
      const btn = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button[role="checkbox"]')).find(
        (b) => b.textContent?.includes(label),
      );
      expect(btn, label).toBeDefined();
      await act(async () => {
        btn!.click();
      });
    }

    expect(useLocalChatViewStore.getState().views['main-chat::forsen']).toEqual([
      'mod',
      'sub',
      'nobots',
      'nocmds',
    ]);
    expect(trigger?.querySelector('.dropdown-label')?.textContent).toBe('4 filters');

    const strip = host.querySelector('[data-chat-filter-strip]');
    expect(strip).not.toBeNull();
    expect(strip?.textContent).toContain('Mods only');
    expect(strip?.textContent).toContain('Hide bots');

    const removeBots = strip?.querySelector<HTMLButtonElement>('button[aria-label="Remove Hide bots filter"]');
    await act(async () => {
      removeBots!.click();
    });
    expect(useLocalChatViewStore.getState().views['main-chat::forsen']).toEqual(['mod', 'sub', 'nocmds']);

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows On globally badges when global hide_bots or hide_commands are enabled and composes saved filters', async () => {
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_filters: {
          ...s.settings.chat_filters,
          hide_bots: true,
          hide_commands: true,
        },
      },
    }));

    let currentFilterId: string | null = null;
    const renderAll = async () => {
      await act(async () => {
        root.render(
          <>
            <ChatFilterPopover
              channelKey="forsen"
              surfaceId="main-chat"
              filterId={currentFilterId}
              onFilterIdChange={(id) => {
                currentFilterId = id;
              }}
            />
            <ChatFilterStrip
              channelKey="forsen"
              surfaceId="main-chat"
              filterId={currentFilterId}
              onFilterIdChange={(id) => {
                currentFilterId = id;
              }}
            />
          </>,
        );
      });
    };

    await renderAll();

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Filter chat"]')!;
    await act(async () => {
      trigger.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat filters"]')!;
    const botBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="checkbox"]')).find(
      (b) => b.textContent?.includes('Hide bots'),
    )!;
    const cmdBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="checkbox"]')).find(
      (b) => b.textContent?.includes('Hide commands'),
    )!;

    expect(botBtn.disabled).toBe(true);
    expect(botBtn.getAttribute('aria-checked')).toBe('true');
    expect(botBtn.textContent).toContain('On globally');
    expect(cmdBtn.disabled).toBe(true);
    expect(cmdBtn.textContent).toContain('On globally');

    const linksRadio = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="radio"]')).find(
      (b) => b.textContent?.includes('Links'),
    )!;
    await act(async () => {
      linksRadio.click();
    });
    expect(currentFilterId).toBe('f-links');

    await renderAll();
    const strip = host.querySelector('[data-chat-filter-strip]')!;
    expect(strip.textContent).toContain('Links');

    const clearBtn = Array.from(strip.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent === 'Clear',
    )!;
    await act(async () => {
      clearBtn.click();
    });
    expect(currentFilterId).toBeNull();
  });

  it('highlights the trigger when per-channel auto-translate is enabled without showing Reset filters', async () => {
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_translation: {
          target_language: 'en',
          engine: 'google_gtx',
          custom_endpoint: '',
          show_translate_button: true,
          ...s.settings.chat_translation,
          auto_translate_global: false,
          auto_translate_channels: ['forsen'],
        },
      },
    }));

    await act(async () => {
      root.render(
        <ChatFilterPopover channelKey="forsen" surfaceId="main-chat" filterId={null} />,
      );
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Filter chat"]')!;
    expect(trigger.className).toContain('text-accent-on-surface');

    await act(async () => {
      trigger.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat filters"]')!;
    expect(dialog.textContent).not.toContain('Reset filters');
  });
});
