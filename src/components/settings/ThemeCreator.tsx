import { useState, useEffect } from 'react';
import { Dropdown } from '../ui/Dropdown';
import { ChevronDown, ChevronRight, Palette, Trash2, Save, X, Wand2 } from 'lucide-react';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { useAppStore } from '../../stores/AppStore';
import ThemeColorPicker from '../ThemeColorPicker';
import { Tooltip } from '../ui/Tooltip';
import {
  themes,
  getThemeById,
  applyTheme,
  createDefaultCustomPalette,
  customThemeToTheme,
  OLED_THEME_ID,
  getOledTheme,
} from '../../themes';
import { filterUnlockedThemes, useEarnedThemeAccolades } from '../../themes/themeUnlocks';
import type { CustomTheme, CustomThemePalette, CustomThemeColor } from '../../types';

interface ThemeCreatorProps {
  editingTheme?: CustomTheme;
  onClose: () => void;
  onSave: (theme: CustomTheme) => void;
  onDelete?: (themeId: string) => void;
}

interface ColorSection {
  id: string;
  nameKey: string;
  colors: Array<{
    key: keyof CustomThemePalette | string;
    labelKey: string;
    path?: string[]; // For nested properties like highlight.pink
  }>;
}

const COLOR_SECTIONS: ColorSection[] = [
  {
    id: 'core',
    nameKey: 'theme-creator-section-core',
    colors: [
      { key: 'background', labelKey: 'theme-creator-color-background' },
      { key: 'backgroundSecondary', labelKey: 'theme-creator-color-background-secondary' },
      { key: 'backgroundTertiary', labelKey: 'theme-creator-color-background-tertiary' },
    ],
  },
  {
    id: 'surface',
    nameKey: 'theme-creator-section-surface',
    colors: [
      { key: 'surface', labelKey: 'theme-creator-color-surface' },
      { key: 'surfaceHover', labelKey: 'theme-creator-color-surface-hover' },
      { key: 'surfaceActive', labelKey: 'theme-creator-color-surface-active' },
    ],
  },
  {
    id: 'text',
    nameKey: 'theme-creator-section-text',
    colors: [
      { key: 'textPrimary', labelKey: 'theme-creator-color-text-primary' },
      { key: 'textSecondary', labelKey: 'theme-creator-color-text-secondary' },
      { key: 'textMuted', labelKey: 'theme-creator-color-text-muted' },
    ],
  },
  {
    id: 'accent',
    nameKey: 'theme-creator-section-accent',
    colors: [
      { key: 'accent', labelKey: 'theme-creator-color-accent' },
      { key: 'accentHover', labelKey: 'theme-creator-color-accent-hover' },
      { key: 'accentMuted', labelKey: 'theme-creator-color-accent-muted' },
    ],
  },
  {
    id: 'border',
    nameKey: 'theme-creator-section-border',
    colors: [
      { key: 'border', labelKey: 'theme-creator-color-border' },
      { key: 'borderLight', labelKey: 'theme-creator-color-border-light' },
      { key: 'borderSubtle', labelKey: 'theme-creator-color-border-subtle' },
    ],
  },
  {
    id: 'semantic',
    nameKey: 'theme-creator-section-semantic',
    colors: [
      { key: 'success', labelKey: 'theme-creator-color-success' },
      { key: 'warning', labelKey: 'theme-creator-color-warning' },
      { key: 'error', labelKey: 'theme-creator-color-error' },
      { key: 'info', labelKey: 'theme-creator-color-info' },
    ],
  },
  {
    id: 'scrollbar',
    nameKey: 'theme-creator-section-scrollbar',
    colors: [
      { key: 'scrollbarThumb', labelKey: 'theme-creator-color-scrollbar-thumb' },
      { key: 'scrollbarTrack', labelKey: 'theme-creator-color-scrollbar-track' },
    ],
  },
  {
    id: 'highlight',
    nameKey: 'theme-creator-section-highlight',
    colors: [
      { key: 'highlight.pink', labelKey: 'theme-creator-color-pink', path: ['highlight', 'pink'] },
      { key: 'highlight.purple', labelKey: 'theme-creator-color-purple', path: ['highlight', 'purple'] },
      { key: 'highlight.blue', labelKey: 'theme-creator-color-blue', path: ['highlight', 'blue'] },
      { key: 'highlight.cyan', labelKey: 'theme-creator-color-cyan', path: ['highlight', 'cyan'] },
      { key: 'highlight.green', labelKey: 'theme-creator-color-green', path: ['highlight', 'green'] },
      { key: 'highlight.yellow', labelKey: 'theme-creator-color-yellow', path: ['highlight', 'yellow'] },
      { key: 'highlight.orange', labelKey: 'theme-creator-color-orange', path: ['highlight', 'orange'] },
      { key: 'highlight.red', labelKey: 'theme-creator-color-red', path: ['highlight', 'red'] },
    ],
  },
];

const ThemeCreator = ({ editingTheme, onClose, onSave, onDelete }: ThemeCreatorProps) => {
  const t = useT();
  const fmt = useFormat();
  const settings = useAppStore((s) => s.settings);
  
  const getInitialPalette = (): CustomThemePalette => {
    if (editingTheme) {
      return editingTheme.palette;
    }
    const baseTheme = getThemeById('winters-glass') || themes[0];
    return createDefaultCustomPalette(baseTheme);
  };

  const [themeName, setThemeName] = useState(editingTheme?.name || '');
  const [baseThemeId, setBaseThemeId] = useState('winters-glass');
  const earnedThemeAccolades = useEarnedThemeAccolades();
  const baseThemes = filterUnlockedThemes(themes, earnedThemeAccolades, settings.theme);
  const [palette, setPalette] = useState<CustomThemePalette>(getInitialPalette);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['core', 'accent']));
  const [hasChanges, setHasChanges] = useState(false);

  // Apply live preview when palette changes. It paints at once; applyTheme then
  // takes Rust's floors (muted and secondary text, the accent on cards), the
  // same ones saving applies, so the preview is the theme as it will be saved.
  useEffect(() => {
    const previewTheme: CustomTheme = {
      id: 'preview',
      name: 'Preview',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      palette,
    };
    applyTheme(customThemeToTheme(previewTheme, t, fmt));
    queueMicrotask(() => setHasChanges(true));
  }, [palette, t, fmt]);

  const restoreOriginalTheme = () => {
    const originalId = settings.theme || 'winters-glass';
    const customThemes = settings.custom_themes || [];
    const customTheme = customThemes.find((custom) => custom.id === originalId);
    
    if (customTheme) {
      applyTheme(customThemeToTheme(customTheme, t, fmt));
    } else if (originalId === OLED_THEME_ID) {
      // OLED's accent is user-chosen; restore it with the saved accent, not the
      // static default, so canceling the creator doesn't drop the chosen color.
      applyTheme(getOledTheme(settings.oled_accent));
    } else {
      const builtInTheme = getThemeById(originalId) || themes[0];
      applyTheme(builtInTheme);
    }
  };

  const handleCancel = () => {
    restoreOriginalTheme();
    onClose();
  };

  const handleBaseThemeChange = (themeId: string) => {
    setBaseThemeId(themeId);
    const baseTheme = getThemeById(themeId);
    if (baseTheme) {
      setPalette(createDefaultCustomPalette(baseTheme));
    }
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const getColorValue = (key: string, path?: string[]): CustomThemeColor => {
    if (path && path.length === 2) {
      const parent = palette[path[0] as keyof CustomThemePalette];
      if (typeof parent === 'object' && parent !== null && 'pink' in parent) {
        return parent[path[1] as keyof typeof parent] as CustomThemeColor;
      }
    }
    return palette[key as keyof CustomThemePalette] as CustomThemeColor;
  };

  const setColorValue = (key: string, value: CustomThemeColor, path?: string[]) => {
    setPalette((prev) => {
      if (path && path.length === 2) {
        const parentKey = path[0] as 'highlight';
        const childKey = path[1] as keyof typeof prev.highlight;
        return {
          ...prev,
          [parentKey]: {
            ...prev[parentKey],
            [childKey]: value,
          },
        };
      }
      return {
        ...prev,
        [key]: value,
      };
    });
  };

  const handleSave = () => {
    if (!themeName.trim()) {
      return;
    }

    const now = Date.now();
    const theme: CustomTheme = {
      id: editingTheme?.id || `custom-${now}`,
      name: themeName.trim(),
      createdAt: editingTheme?.createdAt || now,
      updatedAt: now,
      palette,
    };

    onSave(theme);
  };

  const handleGlassOpacityChange = (key: 'glassOpacity' | 'glassHoverOpacity' | 'glassActiveOpacity', value: string) => {
    setPalette((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-accent/20">
            <Palette size={20} className="text-accent" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-textPrimary">
              {editingTheme ? t('theme-creator-edit-title') : t('theme-creator-create-title')}
            </h3>
            <p className="text-xs text-textMuted">
              {t('theme-creator-subtitle')}
            </p>
          </div>
        </div>
        <button
          onClick={handleCancel}
          className="p-2 text-textSecondary hover:text-textPrimary hover:bg-glass rounded transition-all"
        >
          <X size={20} />
        </button>
      </div>

      <div>
        <label className="block text-sm font-medium text-textPrimary mb-2">
          {t('theme-creator-name')}
        </label>
        <input
          type="text"
          value={themeName}
          onChange={(e) => setThemeName(e.target.value)}
          placeholder={t('theme-creator-name-placeholder')}
          className="w-full px-4 py-2.5 glass-input text-textPrimary text-sm"
        />
      </div>

      {!editingTheme && (
        <div>
          <label className="block text-sm font-medium text-textPrimary mb-2">
            {t('theme-creator-base')}
          </label>
          <div className="flex items-center gap-3">
            <Dropdown
              value={baseThemeId}
              onChange={handleBaseThemeChange}
              className="flex-1"
              ariaLabel={t('theme-creator-base-label')}
              options={baseThemes.map((theme) => ({ value: theme.id, label: theme.name }))}
            />
            <Tooltip content={t('theme-creator-reset-tooltip')} side="top">
            <button
              onClick={() => handleBaseThemeChange(baseThemeId)}
              className="px-4 py-2.5 glass-button text-textSecondary hover:text-textPrimary flex items-center gap-2"
            >
              <Wand2 size={16} />
              {t('common-reset')}
            </button>
            </Tooltip>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {COLOR_SECTIONS.map((section) => (
          <div key={section.id} className="glass-panel rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection(section.id)}
              className="w-full flex items-center justify-between p-3 hover:bg-glass-hover transition-colors"
            >
              <span className="text-sm font-medium text-textPrimary">{t(section.nameKey)}</span>
              {expandedSections.has(section.id) ? (
                <ChevronDown size={16} className="text-textMuted" />
              ) : (
                <ChevronRight size={16} className="text-textMuted" />
              )}
            </button>

            {expandedSections.has(section.id) && (
              <div className="p-3 pt-0 space-y-3 border-t border-borderSubtle">
                {section.colors.map((colorDef) => (
                  <ThemeColorPicker
                    key={colorDef.key}
                    label={t(colorDef.labelKey)}
                    color={getColorValue(colorDef.key, colorDef.path)}
                    onChange={(value) => setColorValue(colorDef.key, value, colorDef.path)}
                    showOpacity={true}
                  />
                ))}
              </div>
            )}
          </div>
        ))}

        <div className="glass-panel rounded-lg overflow-hidden">
          <button
            onClick={() => toggleSection('glass')}
            className="w-full flex items-center justify-between p-3 hover:bg-glass-hover transition-colors"
          >
            <span className="text-sm font-medium text-textPrimary">{t('theme-creator-glass-effect')}</span>
            {expandedSections.has('glass') ? (
              <ChevronDown size={16} className="text-textMuted" />
            ) : (
              <ChevronRight size={16} className="text-textMuted" />
            )}
          </button>

          {expandedSections.has('glass') && (
            <div className="p-3 pt-0 space-y-4 border-t border-borderSubtle">
              <div>
                <label className="text-sm text-textSecondary mb-2 block">
                  {t('theme-creator-glass-opacity', { value: fmt.percent(parseFloat(palette.glassOpacity)) })}
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={palette.glassOpacity}
                  onChange={(e) => handleGlassOpacityChange('glassOpacity', e.target.value)}
                  className="w-full accent-accent cursor-pointer"
                />
              </div>
              <div>
                <label className="text-sm text-textSecondary mb-2 block">
                  {t('theme-creator-glass-hover-opacity', { value: fmt.percent(parseFloat(palette.glassHoverOpacity)) })}
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={palette.glassHoverOpacity}
                  onChange={(e) => handleGlassOpacityChange('glassHoverOpacity', e.target.value)}
                  className="w-full accent-accent cursor-pointer"
                />
              </div>
              <div>
                <label className="text-sm text-textSecondary mb-2 block">
                  {t('theme-creator-glass-active-opacity', { value: fmt.percent(parseFloat(palette.glassActiveOpacity)) })}
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={palette.glassActiveOpacity}
                  onChange={(e) => handleGlassOpacityChange('glassActiveOpacity', e.target.value)}
                  className="w-full accent-accent cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-borderSubtle">
        {editingTheme && onDelete ? (
          <button
            onClick={() => onDelete(editingTheme.id)}
            className="px-4 py-2 text-sm text-error hover:bg-error/10 rounded-lg transition-colors flex items-center gap-2"
          >
            <Trash2 size={16} />
            {t('theme-creator-delete')}
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={handleCancel}
            className="px-4 py-2 text-sm text-textSecondary hover:text-textPrimary hover:bg-glass rounded-lg transition-colors"
          >
            {t('common-cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={!themeName.trim()}
            className="px-4 py-2 glass-button text-sm font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save size={16} />
            {editingTheme ? t('theme-creator-update') : t('theme-creator-save')}
          </button>
        </div>
      </div>

      {hasChanges && (
        <p className="text-xs text-textMuted text-center">
          {t('theme-creator-preview-note')}
        </p>
      )}
    </div>
  );
};

export default ThemeCreator;
