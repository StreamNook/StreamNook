// The host slots that own a plugin's controls. Mirrors `HOME_PLACES` in
// src-tauri/src/plugin_host/home.rs; each slot owner must render its plugins
// through `useSlotWithOffNotices` so an installed plugin never leaves a blank.

export const HOME_SLOTS = ['drops.settings', 'integrations.settings'] as const;

export type HomeSlot = (typeof HOME_SLOTS)[number];

/** The file that owns each slot, relative to `src/`. */
export const HOME_SLOT_OWNERS: Record<HomeSlot, string> = {
  'drops.settings': 'components/DropsCenter.tsx',
  'integrations.settings': 'components/settings/IntegrationsSettings.tsx',
};
