// StreamNook-native highlight settings subsection: tier-aware highlights for
// Ethereal (#1) and Mythic (#2-#10) badge holders and cross-channel alerts when
// another StreamNook member chats in an open background channel.
import { useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { IS_MOBILE } from '../../utils/platform';
import { SettingsSection, SettingsRow, SegmentedSelect } from './_primitives';
import { Toggle } from '../ui/Toggle';
import { useSettingReset } from './settingReset';
import type { ChatHighlightSettings, StreamnookUserNotifyMode } from '../../types';

const DESKTOP_ALERT_OPTIONS: Array<{ value: StreamnookUserNotifyMode; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 'island', label: 'Dynamic Island' },
  { value: 'toast', label: 'Toast' },
  { value: 'sound', label: 'Toast + Sound' },
];

const MOBILE_ALERT_OPTIONS: Array<{ value: Exclude<StreamnookUserNotifyMode, 'island'>; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 'toast', label: 'Banner' },
  { value: 'sound', label: 'Banner + Sound' },
];

function parseNotifyMode(raw: unknown): StreamnookUserNotifyMode {
  if (raw === 'island' || raw === 'toast' || raw === 'sound') return raw;
  return 'off';
}

const StreamNookHighlightsSettings = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const resetFor = useSettingReset();
  const highlights = settings.chat_highlights;
  const tierHighlightsOn = highlights?.streamnook_tier_highlights === true;
  const rawNotify = parseNotifyMode(highlights?.streamnook_user_notify);
  const mobileNotify: Exclude<StreamnookUserNotifyMode, 'island'> =
    rawNotify === 'island' ? 'toast' : rawNotify;

  const writeHighlights = (patch: Partial<ChatHighlightSettings>) => {
    updateSettings({
      ...settings,
      chat_highlights: {
        phrases: highlights?.phrases ?? [],
        ...highlights,
        ...patch,
      },
    });
  };

  return (
    <SettingsSection
      label="StreamNook"
      description="Highlights for StreamNook members in chat, and alerts when they chat in your other open channels."
    >
      <SettingsRow
        title="Tier highlights"
        onReset={resetFor(['chat_highlights.streamnook_tier_highlights', false])}
        description="Adds a subtle colored edge and wash to Ethereal (#1) and Mythic (#2-#10) StreamNook badge holders in chat, with no flash or sound."
        control={
          <Toggle
            enabled={tierHighlightsOn}
            onChange={() => writeHighlights({ streamnook_tier_highlights: !tierHighlightsOn })}
            ariaLabel={t('settings-row-tier-highlights')}
          />
        }
      />

      <SettingsRow
        title="StreamNook user alerts"
        onReset={resetFor(['chat_highlights.streamnook_user_notify', 'off'])}
        description="Tells you when another StreamNook member chats in a channel you have open but are not looking at, so you can jump to it."
      >
        {IS_MOBILE ? (
          <SegmentedSelect<Exclude<StreamnookUserNotifyMode, 'island'>>
            fullWidth
            value={mobileNotify}
            onChange={(value) => writeHighlights({ streamnook_user_notify: value })}
            options={MOBILE_ALERT_OPTIONS}
          />
        ) : (
          <SegmentedSelect<StreamnookUserNotifyMode>
            value={rawNotify}
            onChange={(value) => writeHighlights({ streamnook_user_notify: value })}
            options={DESKTOP_ALERT_OPTIONS}
          />
        )}
      </SettingsRow>
    </SettingsSection>
  );
};

export default StreamNookHighlightsSettings;
