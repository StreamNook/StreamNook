import React from 'react';
import { useAppStore } from '../../stores/AppStore';
import { SettingsSection, SettingsRow, SegmentedSelect } from './_primitives';
import { SubControl, SubControls } from '../plugins/settingsPageKit';
import { Dropdown } from '../ui/Dropdown';
import { useSettingReset } from './settingReset';
import type { BuiltInHighlightSettings, BuiltInHighlightRule } from '../../types';
import { IS_MOBILE } from '../../utils/platform';
import { t as translate, useT } from '../../i18n';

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

type RuleKey = keyof BuiltInHighlightSettings;

const ROWS: Array<{
  key: RuleKey;
  /** The canonical English title settings search and anchors read. */
  anchor: string;
  label: string;
  hint: string;
  /** The phone's words, where they differ (the iPhone page's). */
  phoneHint?: string;
  defaultColor: string;
  defaultEnabled: boolean;
}> = [
  {
    key: 'first_time_chatter',
    anchor: 'First-time chatters',
    get label() { return translate('settings-row-first-time-chatters'); },
    get hint() { return translate('settings-desc-highlight-someones-first-message-ever-13e7'); },
    get phoneHint() { return translate('settings-desc-highlight-a-users-first-ever-207e'); },
    defaultColor: '#a855f7',
    defaultEnabled: true,
  },
  {
    key: 'returning_chatter',
    anchor: 'Returning chatters',
    get label() { return translate('settings-row-returning-chatters'); },
    get hint() { return translate('settings-desc-highlight-users-coming-back-after-0efb'); },
    get phoneHint() { return translate('settings-desc-highlight-users-coming-back-after-a1d9'); },
    defaultColor: '#22d3ee',
    defaultEnabled: false,
  },
  {
    key: 'self_message',
    anchor: 'Your own messages',
    get label() { return translate('settings-row-your-own-messages'); },
    get hint() { return translate('settings-desc-tint-your-own-outgoing-messages-8512'); },
    defaultColor: '#facc15',
    defaultEnabled: false,
  },
  {
    key: 'raider',
    anchor: 'Raid announcements',
    get label() { return translate('settings-row-raid-announcements'); },
    get hint() { return translate('settings-desc-highlight-the-x-is-raiding-a57f'); },
    defaultColor: '#ef4444',
    defaultEnabled: false,
  },
  {
    key: 'followed_users',
    anchor: 'Followed users',
    get label() { return translate('settings-row-followed-users'); },
    get hint() { return translate('settings-desc-highlight-messages-from-streamers-and-3f40'); },
    defaultColor: '#34d399',
    defaultEnabled: false,
  },
];

const BuiltInHighlightsSettings = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const builtIn = settings.chat_highlights?.built_in ?? {};
  const resetFor = useSettingReset();

  const patchRule = (key: RuleKey, patch: Partial<BuiltInHighlightRule>) => {
    const row = ROWS.find((r) => r.key === key)!;
    const current: BuiltInHighlightRule = builtIn[key] ?? {
      enabled: row.defaultEnabled,
      color: row.defaultColor,
    };
    updateSettings({
      ...settings,
      chat_highlights: {
        phrases: settings.chat_highlights?.phrases ?? [],
        ...settings.chat_highlights,
        built_in: {
          ...builtIn,
          [key]: { ...current, ...patch },
        },
      },
    });
  };

  return (
    <SettingsSection
      label="Chatter Highlights"
      description="Highlight messages from certain kinds of chatters. Works alongside your phrase highlights and never changes the mention or reply flash."
    >
      {ROWS.map((row) => {
        const rule: BuiltInHighlightRule = builtIn[row.key] ?? {
          enabled: row.defaultEnabled,
          color: row.defaultColor,
        };
        const firstTimeExtras = row.key === 'first_time_chatter' && rule.enabled;
        const path = `chat_highlights.built_in.${row.key}`;
        return (
          <React.Fragment key={row.key}>
            <SettingsRow
              title={row.anchor}
              shownTitle={row.label}
              onReset={resetFor([`${path}.color`, row.defaultColor], [`${path}.enabled`, row.defaultEnabled])}
              description={IS_MOBILE ? (row.phoneHint ?? row.hint) : row.hint}
              help={
                row.key === 'first_time_chatter'
                  ? 'Style is a fading wash with a bar down the left, a full dimmed fill across the whole row, or a ring around the message; Ring fill adds a faint color-matched fill inside it. Glint is a short highlight as the row lands (a sheen, a pulse, or a spark around the edge), and Loop keeps it going.'
                  : undefined
              }
              control={
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={rule.color}
                    onChange={(e) => patchRule(row.key, { color: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border border-borderSubtle"
                    aria-label={t('built-in-highlights-settings-color')}
                  />
                  <Toggle enabled={rule.enabled} onChange={() => patchRule(row.key, { enabled: !rule.enabled })} />
                </div>
              }
            >
              {firstTimeExtras && (
                <SubControls>
                  <SubControl
                    title="Style"
                    onReset={resetFor([`${path}.style`, 'wash'])}
                    control={
                      <SegmentedSelect<'wash' | 'solid' | 'ring'>
                        value={rule.style ?? 'wash'}
                        onChange={(style) => patchRule(row.key, { style })}
                        options={[
                          { value: 'wash', label: 'Wash' },
                          { value: 'solid', label: 'Full fill' },
                          { value: 'ring', label: 'Ring' },
                        ]}
                      />
                    }
                  />
                  {(rule.style ?? 'wash') === 'ring' && (
                    <SubControl
                      title="Ring fill"
                      onReset={resetFor([`${path}.fill`, false])}
                      control={<Toggle enabled={rule.fill ?? false} onChange={() => patchRule(row.key, { fill: !(rule.fill ?? false) })} />}
                    />
                  )}
                  <SubControl
                    title="Arrival effect"
                    onReset={resetFor([`${path}.animation`, 'none'])}
                    control={
                      <Dropdown<'none' | 'sheen' | 'pulse' | 'chase'>
                        value={rule.animation ?? 'none'}
                        onChange={(animation) => patchRule(row.key, { animation })}
                        className="w-36"
                        ariaLabel="First-time glint"
                        options={[
                          { value: 'none', label: t('settings-opt-none') },
                          { value: 'sheen', label: t('settings-opt-sheen') },
                          { value: 'pulse', label: t('settings-opt-pulse') },
                          { value: 'chase', label: t('settings-opt-chase') },
                        ]}
                      />
                    }
                  />
                  {(rule.animation ?? 'none') !== 'none' && (
                    <SubControl
                      title="Loop"
                      onReset={resetFor([`${path}.animate_repeat`, false])}
                      control={
                        <Toggle
                          enabled={rule.animate_repeat ?? false}
                          onChange={() => patchRule(row.key, { animate_repeat: !(rule.animate_repeat ?? false) })}
                        />
                      }
                    />
                  )}
                </SubControls>
              )}
            </SettingsRow>
          </React.Fragment>
        );
      })}
    </SettingsSection>
  );
};

export default BuiltInHighlightsSettings;
