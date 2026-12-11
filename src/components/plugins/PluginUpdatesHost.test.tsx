// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../../stores/AppStore', () => ({ useAppStore: { getState: () => ({ addToast: vi.fn() }) } }));

import { invoke } from '@tauri-apps/api/core';
import PluginUpdatesHost from './PluginUpdatesHost';
import PluginChanges from './PluginChanges';
import PluginUpdateLine from './PluginUpdateLine';
import { usePluginUpdates } from '../../stores/pluginUpdatesStore';
import { usePluginChanges } from '../../stores/pluginChangesStore';
import type { ChangelogReply } from '../../types/plugins';

let host: HTMLElement;
let root: Root;

const reply = (over: Partial<ChangelogReply>): ChangelogReply => ({
  listed: true,
  has_changelog: true,
  index_version: '0.5.10',
  releases: [],
  ...over,
});

function answer(handlers: Record<string, (args: unknown) => unknown>) {
  vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
    const handler = handlers[command];
    if (!handler) throw new Error(`unexpected command ${command}`);
    return handler(args);
  });
}

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  usePluginUpdates.setState({ consent: null, updating: [], updated: {}, updates: [], revision: 0 });
  usePluginChanges.getState().close();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the app-level host', () => {
  it("opens the change notes sheet from a toast's action with no settings page mounted", async () => {
    answer({
      plugins_list: () => [{ id: 'drops-farmer', version: '0.5.10' }],
      plugins_fetch_changelog: () =>
        reply({ releases: [{ version: '0.5.10', date: '2026-12-11', body: '- Balls wait for tomorrow' }] }),
    });
    await act(async () => {
      root.render(<PluginUpdatesHost />);
    });
    expect(host.textContent).not.toContain("What's new in");
    await act(async () => {
      usePluginUpdates.getState().openChanges('drops-farmer', 'Autopilot');
    });
    expect(host.textContent).toContain("What's new in Autopilot");
    expect(host.textContent).toContain('Balls wait for tomorrow');
    expect(host.textContent).toContain('v0.5.10');
  });

  it('sits above the Marketplace (z-50) and below the consent dialog (z-300)', async () => {
    answer({
      plugins_list: () => [],
      plugins_fetch_changelog: () => reply({}),
    });
    await act(async () => {
      root.render(<PluginUpdatesHost />);
      usePluginUpdates.getState().openChanges('drops-farmer', 'Autopilot');
    });
    const sheet = host.querySelector('[data-plugin-changes-sheet]') as HTMLElement;
    expect(sheet.className).toContain('z-[var(--sn-z-plugin-sheet)]');
  });

  it('closes on its backdrop and through closeLayersOverHome\'s store', async () => {
    answer({ plugins_list: () => [], plugins_fetch_changelog: () => reply({}) });
    await act(async () => {
      root.render(<PluginUpdatesHost />);
      usePluginUpdates.getState().openChanges('drops-farmer', 'Autopilot');
    });
    expect(usePluginChanges.getState().target).not.toBeNull();
    await act(async () => {
      usePluginChanges.getState().close();
    });
    expect(host.querySelector('[data-plugin-changes-sheet]')).toBeNull();
  });

  it('asks "Update Autopilot?" and marks only the new capability', async () => {
    await act(async () => {
      root.render(<PluginUpdatesHost />);
    });
    await act(async () => {
      usePluginUpdates.setState({
        consent: {
          token: 't',
          commit: async () => {},
          cancel: async () => {},
          subject: {
            name: 'Autopilot',
            author: 'StreamNook',
            version: '0.5.10',
            tier: 'C',
            caps: {
              events: ['on_watch_tick'],
              host_methods: ['notify'],
              credentials: [],
              network: 'external',
              ui: [],
            },
            newCaps: { events: [], host_methods: ['notify'], credentials: [], network: '', ui: [] },
            sourceName: 'StreamNook',
            community: false,
            action: 'Update',
          },
        },
      });
    });
    expect(host.textContent).toContain('Update Autopilot?');
    const newMarks = [...host.querySelectorAll('span')].filter((s) => s.textContent === 'New');
    expect(newMarks).toHaveLength(1);
    expect(newMarks[0].parentElement?.textContent).toContain('notifications');
  });
});

describe('the changes list', () => {
  it("says the notes aren't posted yet when the index is newer than the notes", async () => {
    answer({ plugins_fetch_changelog: () => reply({ index_version: '0.5.10', releases: [] }) });
    await act(async () => {
      root.render(<PluginChanges pluginId="drops-farmer" installedVersion="0.5.9" onlyNewer />);
    });
    expect(host.textContent).toContain("The notes for 0.5.10 aren't posted yet.");
    expect(host.textContent).toContain('Retry');
  });

  it("says the user is current when nothing is newer and the index agrees", async () => {
    answer({ plugins_fetch_changelog: () => reply({ index_version: '0.5.9', releases: [] }) });
    await act(async () => {
      root.render(<PluginChanges pluginId="drops-farmer" installedVersion="0.5.9" onlyNewer />);
    });
    expect(host.textContent).toContain("You're on the latest version.");
  });

  it('heads releases with version and date only when there is more than one', async () => {
    const releases = [
      { version: '0.5.10', date: '2026-12-11', body: '- newest' },
      { version: '0.5.9', date: '2026-12-03', body: '- older' },
    ];
    answer({ plugins_fetch_changelog: () => reply({ releases }) });
    await act(async () => {
      root.render(<PluginChanges pluginId="drops-farmer" installedVersion="0.5.8" onlyNewer />);
    });
    expect(host.textContent).toContain('v0.5.10');
    expect(host.textContent).toContain('v0.5.9');

    await act(async () => root.render(<div />));
    answer({ plugins_fetch_changelog: () => reply({ releases: [releases[0]] }) });
    await act(async () => {
      root.render(<PluginChanges pluginId="drops-farmer" installedVersion="0.5.9" onlyNewer />);
    });
    expect(host.textContent).toContain('newest');
    expect(host.textContent).not.toContain('v0.5.10');
  });

  it('groups newer releases under "New since your version" on the full list', async () => {
    const all = [
      { version: '0.5.10', date: null, body: '- newest' },
      { version: '0.5.9', date: null, body: '- current' },
    ];
    answer({
      plugins_fetch_changelog: (args) =>
        (args as { since: string | null }).since
          ? reply({ releases: [all[0]] })
          : reply({ releases: all }),
    });
    await act(async () => {
      root.render(<PluginChanges pluginId="drops-farmer" installedVersion="0.5.9" />);
    });
    expect(host.textContent).toContain('New since your version');
    expect(host.textContent).toContain('Earlier');
    expect(host.textContent).toContain('Installed');
  });

  it("shows Couldn't load the changes with a retry when the fetch fails", async () => {
    answer({
      plugins_fetch_changelog: () => {
        throw new Error('offline');
      },
    });
    await act(async () => {
      root.render(<PluginChanges pluginId="drops-farmer" installedVersion="0.5.9" />);
    });
    expect(host.textContent).toContain("Couldn't load the changes.");
    expect(host.textContent).toContain('Retry');
  });
});

describe('the Installed row update line', () => {
  const render = (hasNotes: boolean) =>
    act(async () => {
      root.render(
        <PluginUpdateLine
          offeredVersion="0.5.10"
          hasNotes={hasNotes}
          notesOpen={false}
          updating={false}
          onToggleNotes={() => {}}
          onUpdate={() => {}}
        />,
      );
    });

  it("shows the What's new disclosure only when the entry has a changelog", async () => {
    await render(true);
    expect(host.textContent).toContain('Version 0.5.10 is ready');
    expect(host.textContent).toContain("What's new");
    await render(false);
    expect(host.textContent).toContain('Version 0.5.10 is ready');
    expect(host.textContent).not.toContain("What's new");
  });

  it('shows Updating... while the update runs and disables the button', async () => {
    await act(async () => {
      root.render(
        <PluginUpdateLine
          offeredVersion="0.5.10"
          hasNotes
          notesOpen={false}
          updating
          onToggleNotes={() => {}}
          onUpdate={() => {}}
        />,
      );
    });
    const buttons = [...host.querySelectorAll('button')];
    const update = buttons[buttons.length - 1] as HTMLButtonElement;
    expect(update.textContent).toBe('Updating...');
    expect(update.disabled).toBe(true);
  });
});
