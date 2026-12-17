import type { CompactViewPreset } from '../types';
import type { TranslateFn } from '../i18n';

export const BUILT_IN_COMPACT_PRESETS: CompactViewPreset[] = [
  { id: 'preset-1080x608', name: 'settings-compact-preset-1080x608', width: 1080, height: 608, isBuiltIn: true },
  
  // 4K monitor preset (half of 3840x2160)
  { id: 'preset-1920x1080', name: 'settings-compact-preset-1920x1080', width: 1920, height: 1080, isBuiltIn: true },
  
  // 1440p monitor preset (half of 2560x1440)
  { id: 'preset-1280x720', name: 'settings-compact-preset-1280x720', width: 1280, height: 720, isBuiltIn: true },
  
  { id: 'preset-1366x768', name: 'settings-compact-preset-1366x768', width: 1366, height: 768, isBuiltIn: true },
  { id: 'preset-960x540', name: 'settings-compact-preset-960x540', width: 960, height: 540, isBuiltIn: true },
  { id: 'preset-854x480', name: 'settings-compact-preset-854x480', width: 854, height: 480, isBuiltIn: true },
];

export const DEFAULT_COMPACT_PRESET_ID = 'preset-1080x608';

export function compactViewPresetName(preset: CompactViewPreset, t: TranslateFn): string {
  return preset.isBuiltIn ? t.or(`settings-compact-${preset.id}`, preset.name) : preset.name;
}

export function getSelectedCompactViewPreset(
  selectedPresetId?: string,
  customPresets?: CompactViewPreset[]
): CompactViewPreset {
  const id = selectedPresetId || DEFAULT_COMPACT_PRESET_ID;
  
  const builtIn = BUILT_IN_COMPACT_PRESETS.find(p => p.id === id);
  if (builtIn) return builtIn;
  
  const custom = customPresets?.find(p => p.id === id);
  if (custom) return custom;
  
  return BUILT_IN_COMPACT_PRESETS[0];
}
