import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('./api', () => ({ buildPluginApi: vi.fn() }));
vi.mock('./hostLibs', () => ({ installHostLibs: vi.fn() }));

import { planUiSync, type PluginInfoLite } from './loader';

const ui = (id: string, version: string, enabled = true): PluginInfoLite => ({
  id,
  name: id,
  version,
  kind: 'ui',
  has_ui: true,
  enabled,
});

describe('planUiSync', () => {
  it('loads an enabled ui plugin that is not loaded', () => {
    expect(planUiSync(new Map(), [ui('a', '1.0.0')])).toEqual({ unload: [], load: ['a'] });
  });

  it('leaves a plugin alone when its loaded version is still the registry version', () => {
    expect(planUiSync(new Map([['a', '1.0.0']]), [ui('a', '1.0.0')])).toEqual({ unload: [], load: [] });
  });

  it('a version bump unloads the old bundle and loads the new one', () => {
    expect(planUiSync(new Map([['a', '0.5.9']]), [ui('a', '0.5.10')])).toEqual({
      unload: ['a'],
      load: ['a'],
    });
  });

  it('unloads a plugin that was turned off or uninstalled', () => {
    const plan = planUiSync(
      new Map([
        ['a', '1.0.0'],
        ['b', '1.0.0'],
      ]),
      [ui('a', '1.0.0', false)],
    );
    expect(plan).toEqual({ unload: ['a', 'b'], load: [] });
  });

  it('ignores a process plugin with no UI module', () => {
    const process: PluginInfoLite = { id: 'p', name: 'p', version: '1', kind: 'process', has_ui: false, enabled: true };
    expect(planUiSync(new Map(), [process])).toEqual({ unload: [], load: [] });
  });
});
