import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { useClientCapabilities } from '../../stores/clientCapabilitiesStore';
import { Logger } from '../../utils/logger';
// Rendered inside ChatSettings, so this reaches the phone too. Shared panel,
// so a platform branch here is legitimate.
import { IS_MOBILE } from '../../utils/platform';
import { SettingsSection, SettingsRow, SegmentedSelect, SwitchList } from './_primitives';
import { InlineSlider, SubControl, SubControls } from '../plugins/settingsPageKit';
import type { ChatDesignSettings, HighlightDisplayStyle } from '../../types';
import { useSettingReset } from './settingReset';
import { ScrollbarMarksPreview, type PreviewDesign } from './ChatPreview';
import { normalizePaddingStyle } from '../../utils/chatLayoutUtils';
import { FALLBACK_MARK_KINDS, MARK_KIND_OPTIONS } from '../chat/scrollbarMarkLayout';
import { useT } from '../../i18n';

const STYLE_HINT_KEYS: Record<HighlightDisplayStyle, string> = {
  standard: 'highlight-appearance-settings-hint-standard',
  solid: 'highlight-appearance-settings-hint-solid',
  minimal: 'highlight-appearance-settings-hint-minimal',
  none: 'highlight-appearance-settings-hint-none',
};

// A phone has no window title to flash, so its None says only what the row shows.
const PHONE_STYLE_HINT_KEYS: Record<HighlightDisplayStyle, string> = {
  ...STYLE_HINT_KEYS,
  none: 'highlight-appearance-settings-hint-none-phone',
};

const Toggle = ({ enabled, onChange }: { enabled: boolean; onChange: () => void }) => (
  <button
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
      enabled ? 'bg-accent' : 'bg-gray-600'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
        enabled ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

/** `livePreview`: Settings > Chat's pinned chat preview is beside the page and
 *  draws the scrollbar marks, so the drawn sample is left out. */
const HighlightAppearanceSettings = ({ livePreview = false }: { livePreview?: boolean } = {}) => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const caps = useClientCapabilities();
  const appearance = settings.chat_highlights?.appearance ?? {};
  const displayStyle: HighlightDisplayStyle = appearance.display_style ?? 'standard';
  const opacity = appearance.opacity ?? 20;
  const resetFor = useSettingReset();

  const design = settings.chat_design;
  // Rust always sends a full chat_design block; the cast keeps the spread typed.
  const writeDesign = (patch: Partial<ChatDesignSettings>) =>
    updateSettings({ ...settings, chat_design: { ...(design as ChatDesignSettings), ...patch } });
  const marksOn = design?.scrollbar_marks ?? true;
  const markKinds = design?.scrollbar_mark_kinds ?? [...FALLBACK_MARK_KINDS];
  // Rust keeps the set in the settings order, so a list toggled back to the
  // default compares equal to it and the reset arrow goes away.
  const toggleMarkKind = (kind: string) => {
    void invoke('edit_settings_list', {
      path: 'chat_design.scrollbar_mark_kinds',
      edit: { op: 'toggle', value: kind },
    }).catch((err) => Logger.warn('[HighlightAppearance] mark kind toggle failed:', err));
  };
  const previewDesign: PreviewDesign = {
    show_dividers: design?.show_dividers ?? true,
    alternating_backgrounds: design?.alternating_backgrounds ?? false,
    message_spacing: design?.message_spacing ?? 8,
    padding_style: normalizePaddingStyle(design?.padding_style),
    font_size: design?.font_size ?? 14,
    font_weight: design?.font_weight ?? 400,
    show_timestamps: design?.show_timestamps ?? false,
    show_timestamp_seconds: design?.show_timestamp_seconds ?? false,
    timestamp_format: design?.timestamp_format ?? '12h',
    timestamp_position: design?.timestamp_position ?? 'inline',
    username_separator: design?.username_separator ?? (design?.username_colon ? 'colon' : 'none'),
    username_style: design?.username_style ?? 'plain',
    username_accent_source: design?.username_accent_source ?? 'user',
  };

  const writeAppearance = (patch: Partial<typeof appearance>) =>
    updateSettings({
      ...settings,
      chat_highlights: {
        phrases: settings.chat_highlights?.phrases ?? [],
        ...settings.chat_highlights,
        appearance: { ...appearance, ...patch },
      },
    });

  return (
    <SettingsSection
      label="Highlight Appearance"
      description="Applies to every highlight type below: phrases, usernames, badges, and chatter types."
    >
      <SettingsRow
        title="Style"
        onReset={resetFor(['chat_highlights.appearance.display_style', 'standard'])}
        description={t((IS_MOBILE ? PHONE_STYLE_HINT_KEYS : STYLE_HINT_KEYS)[displayStyle])}
        help="Opacity is how bright the row tint appears, in Standard and Full fill styles. 20% matches the original look."
      >
        <SegmentedSelect<HighlightDisplayStyle>
          fullWidth={IS_MOBILE}
          value={displayStyle}
          onChange={(value) => writeAppearance({ display_style: value })}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'solid', label: 'Full fill' },
            { value: 'minimal', label: 'Minimal' },
            { value: 'none', label: 'None' },
          ]}
        />
        {(displayStyle === 'standard' || displayStyle === 'solid') && (
          <SubControls>
            <SubControl
              title="Opacity"
              onReset={resetFor(['chat_highlights.appearance.opacity', 20])}
              control={
                <InlineSlider
                  value={opacity}
                  min={0}
                  max={100}
                  step={5}
                  label={t('highlight-appearance-settings-tint-opacity')}
                  format={(v) => `${v}%`}
                  onChange={(v) => writeAppearance({ opacity: v })}
                />
              }
            />
          </SubControls>
        )}
      </SettingsRow>

      {/* Desktop only: there is no window title to flash on Android and nothing
          to tab back from. The phone surfaces background highlights through
          system notifications instead (Settings > Notifications). */}
      {!IS_MOBILE && (
        <SettingsRow
          title="Title flash"
          onReset={resetFor(['chat_highlights.appearance.flash_title_when_unfocused', false])}
          description="Flashes the window title when a highlight lands while StreamNook is in the background, until you tab back."
          help="Chat history loaded when you join a channel never flashes."
          control={
            <Toggle
              enabled={appearance.flash_title_when_unfocused ?? false}
              onChange={() =>
                writeAppearance({ flash_title_when_unfocused: !appearance.flash_title_when_unfocused })
              }
            />
          }
        />
      )}

      {caps.scrollbar_marks && (
        <SettingsRow
          title="Scrollbar marks"
          onReset={resetFor('chat_design.scrollbar_marks')}
          description="Small ticks on the chat scrollbar show where mentions, subs, announcements and pinned messages are, so you can find what you missed while reading back."
          help="A tick takes its message's highlight color where it has one. A run of one kind, like a gift bomb, joins into one bar, and mentions draw on top of everything else."
          control={
            <Toggle
              enabled={marksOn}
              onChange={() => writeDesign({ scrollbar_marks: !marksOn })}
            />
          }
        >
          {marksOn && (
            <div className="space-y-4">
              <SubControls>
                <SubControl
                  title="Kinds"
                  stacked
                  onReset={resetFor('chat_design.scrollbar_mark_kinds')}
                  control={
                    <SwitchList
                      items={MARK_KIND_OPTIONS.map(({ kind, label }) => ({ id: kind, label }))}
                      isOn={(kind) => markKinds.includes(kind as (typeof markKinds)[number])}
                      onToggle={toggleMarkKind}
                    />
                  }
                />
              </SubControls>
              {!livePreview && <ScrollbarMarksPreview design={previewDesign} kinds={markKinds} mentionColor={design?.mention_color} />}
            </div>
          )}
        </SettingsRow>
      )}
    </SettingsSection>
  );
};

export default HighlightAppearanceSettings;
