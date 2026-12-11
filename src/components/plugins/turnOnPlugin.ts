// The one Turn on behind every button (Installed card, home header, off notice),
// and the matching turn off. Rust takes the target state, never a toggle.

import { invoke } from '@tauri-apps/api/core';
import { queueConsent, usePluginUpdates } from '../../stores/pluginUpdatesStore';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import type { PluginInfo } from '../../types/plugins';

const devConsentKey = (plugin: PluginInfo) => `plugin-consent:${plugin.id}@${plugin.version}`;

async function applyPower(pluginId: string, enabled: boolean): Promise<void> {
  await invoke('plugins_set_enabled', { pluginId, enabled });
  await useInstalledPlugins.getState().refresh();
}

function askDevConsent(plugin: PluginInfo): Promise<boolean> {
  return new Promise((resolve) => {
    const pending = {
      token: '',
      subject: {
        name: plugin.name,
        author: plugin.author,
        version: plugin.version,
        tier: plugin.tier,
        caps: plugin.granted,
        sourceName: 'a local folder',
        community: false,
        action: 'Enable' as const,
      },
      commit: async () => {
        localStorage.setItem(devConsentKey(plugin), '1');
        resolve(true);
      },
      cancel: async () => resolve(false),
    };
    usePluginUpdates.setState((s) => queueConsent(s, pending));
  });
}

/** Turns a plugin on. Resolves true once it is on, false when the person declined the first-enable consent. Throws when Rust refuses. */
export async function turnOnPlugin(plugin: PluginInfo): Promise<boolean> {
  const needsConsent = plugin.source === 'local-dev' && !localStorage.getItem(devConsentKey(plugin));
  if (needsConsent && !(await askDevConsent(plugin))) return false;
  await applyPower(plugin.id, true);
  return true;
}

export async function turnOffPlugin(plugin: PluginInfo): Promise<void> {
  await applyPower(plugin.id, false);
}
