import { useEffect, useState } from 'react';
import { useFreshIds } from '../../hooks/useFreshIds';
import { Dropdown } from '../ui/Dropdown';
import { Tooltip } from '../ui/Tooltip';
import { Toggle } from '../ui/Toggle';
import { useAppStore } from '../../stores/AppStore';
import {
  ToastPosition,
  DEFAULT_TOAST_POSITION,
  DEFAULT_TOAST_EDGE_OFFSET,
  type LiveNotificationSettings,
  type MentionSettings,
} from '../../types';
import { invoke } from '@tauri-apps/api/core';
import { Award, Bell, ExternalLink, Gift, X } from 'lucide-react';
import { ProviderLogo } from '../ProviderLogo';
import { parseKey } from '../../utils/providerKey';
import { toggleMentionChatMuted } from '../../stores/mentionInboxStore';
import { SettingsSection, SettingsRow } from './_primitives';
import { SoundVolume } from './SoundControls';
import { useSettingReset } from './settingReset';
import { t as translate, useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { InlineSlider, SubControl, SubControls } from '../plugins/settingsPageKit';
import { useSoundOptions } from '../../hooks/useSoundOptions';
import { playTestNotificationSound } from '../../utils/notificationSound';
import { RESTLESS_ACCOLADE_ID, bumpTestNotificationClicks } from '../../utils/notifAchievement';
import { restlessReached } from '../../utils/clientAccolades';
import { earnClientAccolade } from '../../utils/earnAccolade';
import { alertKey, alertOn, loadAlertTypes, useAlertTypes } from '../../mobile/alertTypes';
import { loadNoticeTypes, noticeHidden, noticeKey, useNoticeTypes } from '../../utils/notices';
import { openSystemNotifySettings, useSystemNotifyPermission } from '../../utils/systemNotifyPermission';

import { Logger } from '../../utils/logger';
import { IS_LINUX, IS_MAC } from '../../utils/platform';
import { fieldsIn, setSettingsFields } from '../../utils/settingsFields';
import { useLiveAlertChannels } from '../../hooks/useLiveAlertChannels';
import { whichChannelsDetail } from '../../utils/liveAlerts';
import { LiveAlertChannelsModal } from './LiveAlertChannelsModal';

// The "Notify me about" rows are the alert types Rust lists for desktop
// (services/alert_types.rs, `get_alert_types`), in its order and with the
// words both phones use. Read as soon as this panel's code loads, so the page
// draws whole on its first frame rather than growing a section under the
// reader.
void loadAlertTypes();
void loadNoticeTypes();

const SYSTEM_NAME = IS_MAC ? 'macOS' : IS_LINUX ? 'desktop' : 'Windows';

// How long the page waits for that list before it draws without it. The list
// normally answers in a frame; a page that waited on it with no limit stayed
// empty when it never came. Late rows then join "Notify me about" in place.
const ALERT_TYPES_WAIT_MS = 1200;
const IS_WINDOWS_DESKTOP = !IS_MAC && !IS_LINUX;

const TYPE_HELP_KEYS: Record<string, string> = {
  live: 'notifications-settings-help-live',
  favorite_live: 'notifications-settings-help-favorite-live',
  favorite_category: 'notifications-settings-help-favorite-category',
  mentions: 'notifications-settings-help-mentions',
  whispers: 'notifications-settings-help-whispers',
  drops: 'notifications-settings-help-drops',
  emote_drops: 'notifications-settings-help-emote-drops',
  badge_ending_soon: 'notifications-settings-help-badge-ending-soon',
  gift_subs: 'notifications-settings-help-gift-subs',
  twitch_rewards: 'notifications-settings-help-twitch-rewards',
  channel_points: IS_WINDOWS_DESKTOP
    ? 'notifications-settings-help-channel-points-windows'
    : 'notifications-settings-help-channel-points',
  predictions: 'notifications-settings-help-predictions',
  legendary_chests: 'notifications-settings-help-legendary-chests',
  updates: 'notifications-settings-help-updates',
};

// Every type's switch default comes from Rust's AlertType.default_on (alertOn).

// The six supported toast anchors, placed on a 3x3 grid that stands in for the
// screen. The middle row's sides are intentionally inert (vertically-centered
// toasts would overlap the video), leaving only the screen-center marker there.
const TOAST_ANCHORS: { value: ToastPosition; col: number; row: number }[] = [
  { value: 'top-left', col: 1, row: 1 },
  { value: 'top-center', col: 2, row: 1 },
  { value: 'top-right', col: 3, row: 1 },
  { value: 'bottom-left', col: 1, row: 3 },
  { value: 'bottom-center', col: 2, row: 3 },
  { value: 'bottom-right', col: 3, row: 3 },
];

const EDGE_OFFSET_MIN = 8;
const EDGE_OFFSET_MAX = 200;
// How far (px) the selected slot lifts toward center across the full spacing
// range, so dragging the spacing slider visibly moves the toast off its edge.
const PICKER_MAX_TRAVEL = 22;

const ToastPositionPicker = ({
  value,
  offset,
  onChange,
}: {
  value: ToastPosition;
  offset: number;
  onChange: (v: ToastPosition) => void;
}) => {
  const t = useT();
  const labelFor = (anchor: (typeof TOAST_ANCHORS)[number]) => t(`settings-opt-${anchor.value}`);
  const currentAnchor = TOAST_ANCHORS.find((a) => a.value === value);
  const currentLabel = currentAnchor ? labelFor(currentAnchor) : '';
  const travelFraction = Math.max(
    0,
    Math.min(1, (offset - EDGE_OFFSET_MIN) / (EDGE_OFFSET_MAX - EDGE_OFFSET_MIN)),
  );
  return (
    <div className="flex items-center gap-4">
      <div className="glass-input rounded-lg p-2.5" style={{ width: 200 }}>
        <div className="relative grid grid-cols-3 grid-rows-3 gap-1" style={{ aspectRatio: '16 / 10' }}>
          <div className="col-start-2 row-start-2 flex items-center justify-center">
            <span className="block w-1 h-1 rounded-full bg-textMuted/30" />
          </div>
          {TOAST_ANCHORS.map((anchor) => {
            const active = value === anchor.value;
            const anchorLabel = labelFor(anchor);
            const isTop = anchor.row === 1;
            const lift = travelFraction * PICKER_MAX_TRAVEL * (isTop ? 1 : -1);
            return (
              <Tooltip key={anchor.value} content={anchorLabel} side="top">
                <button
                  type="button"
                  onClick={() => onChange(anchor.value)}
                  aria-label={anchorLabel}
                  aria-pressed={active}
                  style={{ gridColumn: anchor.col, gridRow: anchor.row }}
                  className={`group flex items-center justify-center rounded-md cursor-pointer transition-colors ${
                    active ? 'bg-accent/10' : 'hover:bg-glass'
                  }`}
                >
                  <span
                    style={active ? { transform: `translateY(${lift}px)` } : undefined}
                    className={`block rounded-[3px] border transition-all ${
                      active
                        ? 'w-6 h-2.5 bg-accent border-accent'
                        : 'w-5 h-2 bg-textMuted/15 border-textMuted/50 group-hover:w-6 group-hover:h-2.5 group-hover:bg-accent/25 group-hover:border-accent/70'
                    }`}
                  />
                </button>
              </Tooltip>
            );
          })}
        </div>
      </div>
      <div className="text-[12px] text-textSecondary">
        <span className="font-medium text-textPrimary">{currentLabel}</span>
        <span className="block text-[11px] text-textMuted mt-0.5">{t('settings-notif-toast-picker-hint')}</span>
      </div>
    </div>
  );
};

const TryButton = ({ onClick }: { onClick: () => void }) => {
  const t = useT();
  return (
    <button
      onClick={onClick}
      className="glass-button flex items-center gap-2 px-3 py-1.5 rounded-lg text-textPrimary text-xs font-medium"
    >
      <Bell size={14} />
      {t('settings-notif-send')}
    </button>
  );
};

const NotificationsSettings = () => {
  const t = useT();
  const fmt = useFormat();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings, addToast } = useAppStore.getState();
  const resetFor = useSettingReset();
  const alertTypes = useAlertTypes();
  const noticeTypes = useNoticeTypes();
  const [stopWaiting, setStopWaiting] = useState(false);
  useEffect(() => {
    if (alertTypes !== null) return;
    const timer = setTimeout(() => setStopWaiting(true), ALERT_TYPES_WAIT_MS);
    return () => clearTimeout(timer);
  }, [alertTypes]);
  // macOS asks before StreamNook's first system notification; elsewhere this
  // is granted and never read.
  const { permission, ask } = useSystemNotifyPermission();
  const [testFlash, setTestFlash] = useState(false);
  const [channelsOpen, setChannelsOpen] = useState(false);

  const liveNotifications: LiveNotificationSettings = settings.live_notifications || {
    enabled: true,
    play_sound: true,
    show_live_notifications: true,
    show_favorite_live_notifications: true,
    show_whisper_notifications: true,
    show_update_notifications: true,
    show_drops_notifications: true,
    show_favorite_drops_notifications: true,
    show_channel_points_notifications: true,
    show_badge_notifications: true,
    show_badge_ending_soon_notifications: false,
    badge_ending_soon_timing: '24h_and_2h',
    show_gift_sub_notifications: true,
    show_twitch_reward_notifications: true,
    show_mention_notifications: true,
    show_prediction_notifications: false,
    use_dynamic_island: true,
    use_toast: true,
    toast_position: DEFAULT_TOAST_POSITION,
    toast_edge_offset: DEFAULT_TOAST_EDGE_OFFSET,
  };
  const systemOn = liveNotifications.use_native_notifications ?? false;

  // Where notifications show, previewed for real: a change to the island,
  // toasts, toast position or edge distance sends one silent sample through
  // the Test path (Rust's go-live mock, `is_test`), so it lands in the island
  // and as a toast exactly where your settings put them. Half a second after
  // the last change, so dragging the edge distance sends one, not dozens.
  const displaySig = [
    liveNotifications.use_dynamic_island ?? true,
    liveNotifications.use_toast ?? true,
    liveNotifications.toast_position ?? DEFAULT_TOAST_POSITION,
    liveNotifications.toast_edge_offset ?? DEFAULT_TOAST_EDGE_OFFSET,
  ].join('|');
  const displayChanged = useFreshIds([displaySig]).has(displaySig);
  useEffect(() => {
    if (!displayChanged) return;
    const timer = setTimeout(() => {
      invoke('send_test_notification').catch((error) => Logger.error('Failed to send the display preview:', error));
    }, 500);
    return () => clearTimeout(timer);
  }, [displaySig, displayChanged]);

  const soundOptions = useSoundOptions({ defaultId: 'boop' });

  // One field per write: only the changed switches, never the whole group from
  // this page's copy, which could put back a mute list another surface had
  // just changed (a bell, Copy from Twitch).
  const updateLiveNotifications = (updates: Partial<LiveNotificationSettings>) => {
    setSettingsFields(fieldsIn('live_notifications', updates)).catch((err) => {
      Logger.warn('[NotificationsSettings] save failed:', err);
      addToast(translate('notifications-settings-save-failed'), 'error');
    });
  };

  // Which channels: "Everything you follow except N" counts only mutes that
  // match a channel you follow now (Rust's `muted_count`). While the list is
  // not read (loading, or the master switch is off so it is never asked) the
  // stored list's length stands in; when it failed, it says how many are
  // muted. The phones' words, from `whichChannelsDetail`.
  const alertChannels = useLiveAlertChannels(liveNotifications.enabled);
  const rawMuted = liveNotifications.muted_live_channels?.length ?? 0;
  const listLoaded = alertChannels.list !== null || alertChannels.failed;
  const mutedCount = !listLoaded ? undefined : (alertChannels.list?.muted_count ?? null);
  const whichChannelsSummary = whichChannelsDetail(mutedCount, rawMuted, t, fmt);

  // System notifications on a Mac need its permission, asked the first time
  // they would be used: when they are turned on, or when a type is turned on
  // while they are. A refusal is shown under the System notifications row.
  const askIfNeeded = () => {
    if (IS_MAC && permission === 'default') void ask();
  };

  // What counts as a mention, and the chats that never notify (Rust's
  // `MentionSettings`; it reads them on save).
  const mentions: MentionSettings = settings.mentions ?? {};
  const updateMentions = (updates: Partial<MentionSettings>) => {
    updateSettings({ ...settings, mentions: { ...mentions, ...updates } });
  };
  const mutedChats = mentions.muted_channels ?? [];
  const mutedMixed = new Set(mutedChats.map((r) => parseKey(r).provider)).size > 1;

  // Dev builds only. Gift subs arrive days apart, so there is otherwise no
  // way to look at that row on demand. Prefers a real one off the feed and
  // falls back to a stand-in, so it also proves the query works end to end.
  const handleGiftSubPreview = async () => {
    try {
      await invoke('send_test_notification', { kind: 'gift_sub' });
    } catch (error) {
      Logger.error('Failed to preview gift sub notification:', error);
      addToast(translate('notifications-settings-gift-preview-failed'), 'error');
    }
  };

  // Dev builds only: the newest real reward row off your Twitch feed.
  const handleRewardPreview = async () => {
    try {
      await invoke('send_test_notification', { kind: 'twitch_reward' });
    } catch (error) {
      Logger.error('Failed to preview reward notification:', error);
      addToast(translate('notifications-settings-reward-preview-failed', { error: String(error) }), 'error');
    }
  };

  const handleTestSystemNotification = async () => {
    try {
      await invoke('test_system_notification');
    } catch (error) {
      Logger.error('Failed to send test system notification:', error);
    }
  };

  const handleTestPoints = async (kind: 'one' | 'prediction') => {
    try {
      await invoke('test_points_notification', { kind });
    } catch (error) {
      Logger.error('Failed to send test points notification:', error);
      addToast(translate('notifications-settings-sample-failed', { error: String(error) }), 'error');
    }
  };

  const handleTestNotification = async () => {
    // Played inside the press itself: a gesture-started sound plays under any
    // webview's audio policy, and it plays even if the sample fails to send.
    playTestNotificationSound(liveNotifications);
    setTestFlash(true);
    setTimeout(() => setTestFlash(false), 150);
    try {
      await invoke('send_test_notification');
      // "Insomniac" easter egg: reward the stubborn Test-clicker. The running
      // count is local. From the 50th click on, Rust is asked to save the
      // accolade (which also unlocks the Midnight Atmosphere for any member, no
      // sub required); the toast comes once, after Rust says yes, and a refused
      // save is asked again on the next click.
      const clicks = bumpTestNotificationClicks();
      if (restlessReached(clicks)) void earnClientAccolade(RESTLESS_ACCOLADE_ID);
    } catch (error) {
      Logger.error('Failed to send test notification:', error);
    }
  };

  // The list is read once a run, started when this code loaded; until it
  // answers (a moment, the first time) the page waits rather than drawing
  // without its types and then pushing everything under them down, but only
  // for ALERT_TYPES_WAIT_MS.
  if (alertTypes === null && !stopWaiting) return null;

  return (
    <div className="space-y-8">
      {channelsOpen && <LiveAlertChannelsModal onClose={() => setChannelsOpen(false)} />}
      <SettingsSection label="Notifications">
        <SettingsRow
          title="Notifications"
          onReset={resetFor(['live_notifications.enabled', true])}
          description={liveNotifications.enabled
            ? t('settings-notif-enabled-desc')
            : t('settings-notif-disabled-desc')}
          control={
            <Toggle
              enabled={liveNotifications.enabled}
              onChange={() => updateLiveNotifications({ enabled: !liveNotifications.enabled })}
            />
          }
        />
      </SettingsSection>

      {liveNotifications.enabled && (
        <>
          <SettingsSection
            label="Display"
            description={t('settings-notif-display-desc', { system: SYSTEM_NAME })}
          >
            <SettingsRow
              title="Dynamic Island"
              onReset={resetFor(['live_notifications.use_dynamic_island', true])}
              description="Notifications appear in the notification center at the top of the window."
              control={
                <Toggle
                  enabled={liveNotifications.use_dynamic_island ?? true}
                  onChange={() => updateLiveNotifications({
                    use_dynamic_island: !(liveNotifications.use_dynamic_island ?? true)
                  })}
                />
              }
            />

            <SettingsRow
              title="Toasts"
              onReset={resetFor(['live_notifications.use_toast', true])}
              description="Each notification also pops up as a small card at the edge of the window."
              help="Position: click a spot on the mini screen to move toasts to that corner or edge. Edge distance is how far they sit from the top or bottom edge of the window; raise it to push them further in."
              control={
                <Toggle
                  enabled={liveNotifications.use_toast ?? true}
                  onChange={() => updateLiveNotifications({
                    use_toast: !(liveNotifications.use_toast ?? true)
                  })}
                />
              }
            >
              {(liveNotifications.use_toast ?? true) && (
                <SubControls>
                  <SubControl
                    title="Position"
                    onReset={resetFor(['live_notifications.toast_position', DEFAULT_TOAST_POSITION])}
                    stacked
                    control={
                      <ToastPositionPicker
                        value={liveNotifications.toast_position ?? DEFAULT_TOAST_POSITION}
                        offset={liveNotifications.toast_edge_offset ?? DEFAULT_TOAST_EDGE_OFFSET}
                        onChange={(toast_position) => updateLiveNotifications({ toast_position })}
                      />
                    }
                  />
                  <SubControl
                    title="Edge distance"
                    onReset={resetFor(['live_notifications.toast_edge_offset', DEFAULT_TOAST_EDGE_OFFSET])}
                    control={
                      <InlineSlider
                        value={liveNotifications.toast_edge_offset ?? DEFAULT_TOAST_EDGE_OFFSET}
                        min={EDGE_OFFSET_MIN}
                        max={EDGE_OFFSET_MAX}
                        step={4}
                        label={t('notifications-settings-edge-distance-label')}
                        format={(v) => `${v}px`}
                        onChange={(toast_edge_offset) => updateLiveNotifications({ toast_edge_offset })}
                      />
                    }
                  />
                </SubControls>
              )}
            </SettingsRow>

            <SettingsRow
              title="System notifications"
              onReset={resetFor(['live_notifications.use_native_notifications', false])}
              description={t('settings-notif-system-desc', { system: SYSTEM_NAME })}
              help={IS_WINDOWS_DESKTOP
                ? 'Clicking one, or its button, opens StreamNook on what it is about. They stay silent, since StreamNook already plays your sound. While this is on they take the place of the cards in MultiChat.'
                : 'They stay silent, since StreamNook already plays your sound. While this is on they take the place of the cards in MultiChat.'}
              control={
                <Toggle
                  enabled={systemOn}
                  onChange={() => {
                    updateLiveNotifications({ use_native_notifications: !systemOn });
                    if (!systemOn) askIfNeeded();
                  }}
                />
              }
            >
              {systemOn && (
                <>
                  {/* Only a Mac can refuse. Said under the row it stops, with
                      the way to undo it, the same line the setup step shows. */}
                  {IS_MAC && permission === 'denied' && (
                    <div className="mb-3 flex items-center justify-between gap-4 rounded-lg border border-warning/30 bg-warning/5 py-2.5 pl-4 pr-3">
                      <p className="text-[12px] leading-relaxed text-textSecondary">
                        {t('notifications-settings-mac-denied')}
                      </p>
                      <button
                        type="button"
                        onClick={openSystemNotifySettings}
                        className="glass-button flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-textPrimary"
                      >
                        {t('notifications-settings-open-mac-settings')}
                        <ExternalLink size={12} />
                      </button>
                    </div>
                  )}
                  <SubControls>
                    <SubControl
                      title="Try one"
                      control={<TryButton onClick={handleTestSystemNotification} />}
                    />
                  </SubControls>
                </>
              )}
            </SettingsRow>
          </SettingsSection>

          <SettingsSection
            label="Notify me about"
            description="Pick which events are worth a notification."
          >
            {(alertTypes ?? []).map((type) => {
              const key = alertKey(type);
              if (!key) return null;
              const on = alertOn(type, liveNotifications);
              return (
                <SettingsRow
                  key={type.id}
                  title={type.title}
                  shownTitle={t.or(`alert-type-${type.id}-title`, type.title)}
                  onReset={resetFor(type.setting)}
                  description={t.or(`alert-type-${type.id}-detail`, type.detail)}
                  help={TYPE_HELP_KEYS[type.id] ? t(TYPE_HELP_KEYS[type.id]) : undefined}
                  control={
                    <Toggle
                      enabled={on}
                      onChange={() => {
                        updateLiveNotifications({ [key]: !on } as Partial<LiveNotificationSettings>);
                        if (!on && systemOn) askIfNeeded();
                      }}
                    />
                  }
                >
                  {/* What a type's own notification can carry on desktop,
                      nested under it while it is on. One expression, so a
                      type with nothing nested passes no children at all and
                      its row keeps the plain height. */}
                  {type.id === 'live' ? (
                    // Always shown, on or off, so the line never appears and
                    // disappears under the reader; mutes also apply to favorites.
                    <SubControls>
                      <SubControl
                        title="Which channels"
                        control={
                          <div className="flex items-center gap-3">
                            <span className="text-[12px] text-textSecondary">{whichChannelsSummary}</span>
                            <button
                              type="button"
                              onClick={() => setChannelsOpen(true)}
                              className="glass-button rounded-lg px-3 py-1.5 text-xs font-semibold text-textPrimary"
                            >
                              {t('notifications-settings-choose')}
                            </button>
                          </div>
                        }
                      />
                      {/* Desktop reads it in Rust's go-live door; on a phone the
                          push registration carries it and the push server
                          writes the alert to match. */}
                      <SubControl
                        title="Streamer's message"
                        control={
                          <Toggle
                            enabled={liveNotifications.streamer_go_live_text ?? false}
                            onChange={() =>
                              updateLiveNotifications({
                                streamer_go_live_text: !(liveNotifications.streamer_go_live_text ?? false),
                              })
                            }
                          />
                        }
                      />
                    </SubControls>
                  ) : type.id === 'badge_ending_soon' ? (
                    <SubControls>
                      <SubControl
                        title="Reminder timing"
                        onReset={resetFor(['live_notifications.badge_ending_soon_timing', '24h_and_2h'])}
                        control={
                          <Dropdown
                            value={liveNotifications.badge_ending_soon_timing || '24h_and_2h'}
                            onChange={(v) =>
                              updateLiveNotifications({
                                badge_ending_soon_timing: v as '24h_and_2h' | '24h' | '2h',
                              })
                            }
                            className="w-48"
                            ariaLabel={t('settings-row-reminder-timing')}
                            options={[
                              { value: '24h_and_2h', label: t('badge-reminder-timing-24h-and-2h') },
                              { value: '24h', label: t('badge-reminder-timing-24h') },
                              { value: '2h', label: t('badge-reminder-timing-2h') },
                            ]}
                          />
                        }
                      />
                    </SubControls>
                  ) : type.id === 'drops' && on ? (
                    <SubControls>
                      <SubControl
                        title="New drops"
                        onReset={resetFor(['live_notifications.show_favorite_drops_notifications', true])}
                        control={
                          <Toggle
                            enabled={liveNotifications.show_favorite_drops_notifications ?? true}
                            onChange={() => updateLiveNotifications({
                              show_favorite_drops_notifications: !(liveNotifications.show_favorite_drops_notifications ?? true)
                            })}
                          />
                        }
                      />
                    </SubControls>
                  ) : type.id === 'channel_points' && on && systemOn ? (
                    <SubControls>
                      {IS_WINDOWS_DESKTOP && (
                        <SubControl
                          title="Rewards button"
                          onReset={resetFor(['live_notifications.points_rewards_button', false])}
                          control={
                            <Toggle
                              enabled={liveNotifications.points_rewards_button ?? false}
                              onChange={() => updateLiveNotifications({
                                points_rewards_button: !(liveNotifications.points_rewards_button ?? false)
                              })}
                            />
                          }
                        />
                      )}
                      {IS_WINDOWS_DESKTOP && (
                        <SubControl
                          title="Next reward"
                          onReset={resetFor(['live_notifications.points_next_reward', false])}
                          control={
                            <Toggle
                              enabled={liveNotifications.points_next_reward ?? false}
                              onChange={() => updateLiveNotifications({
                                points_next_reward: !(liveNotifications.points_next_reward ?? false)
                              })}
                            />
                          }
                        />
                      )}
                      <SubControl
                        title="Try one"
                        control={<TryButton onClick={() => handleTestPoints('one')} />}
                      />
                    </SubControls>
                  ) : type.id === 'predictions' && on && systemOn ? (
                    <SubControls>
                      <SubControl
                        title="Try one"
                        control={<TryButton onClick={() => handleTestPoints('prediction')} />}
                      />
                    </SubControls>
                  ) : null}
                </SettingsRow>
              );
            })}
          </SettingsSection>

          {noticeTypes && noticeTypes.length > 0 && (
            <SettingsSection
              label="Small notices"
              description="Short confirmations you can do without. Errors always show."
            >
              {noticeTypes.map((notice) => {
                const on = !noticeHidden(liveNotifications, notice.id);
                return (
                  <SettingsRow
                    key={notice.id}
                    title={notice.title}
                    shownTitle={t.or(`notice-type-${notice.id}-title`, notice.title)}
                    onReset={resetFor(notice.setting)}
                    description={t.or(`notice-type-${notice.id}-detail`, notice.detail)}
                    control={
                      <Toggle
                        enabled={on}
                        onChange={() =>
                          updateLiveNotifications({ [noticeKey(notice.id)]: !on } as Partial<LiveNotificationSettings>)
                        }
                      />
                    }
                  />
                );
              })}
            </SettingsSection>
          )}

          <SettingsSection
            label="Sound"
            description="A quiet sound with each notification, if you want one."
          >
            <SettingsRow
              title="Sound"
              onReset={resetFor(['live_notifications.play_sound', true])}
              description="Plays a soft sound with each notification."
              help="Every tone is soft and short, so none of them will startle you. Volume: let go of the slider to hear it."
              control={
                <Toggle
                  enabled={liveNotifications.play_sound}
                  onChange={() => updateLiveNotifications({ play_sound: !liveNotifications.play_sound })}
                />
              }
            >
              {liveNotifications.play_sound && (
                <SubControls>
                  <SubControl
                    title="Tone"
                    onReset={resetFor(['live_notifications.sound_type', 'boop'])}
                    control={
                      <Dropdown
                        value={liveNotifications.sound_type || 'boop'}
                        onChange={(v) => updateLiveNotifications({ sound_type: v })}
                        className="w-44"
                        ariaLabel={t('notifications-settings-sound-aria')}
                        options={soundOptions}
                      />
                    }
                  />
                  <SubControl
                    title="Volume"
                    onReset={resetFor(['live_notifications.sound_volume', 100])}
                    control={
                      <SoundVolume
                        value={liveNotifications.sound_volume ?? 100}
                        onChange={(sound_volume) => updateLiveNotifications({ sound_volume })}
                        sound={liveNotifications.sound_type || 'boop'}
                        label={t('notifications-settings-sound-volume-aria')}
                      />
                    }
                  />
                </SubControls>
              )}
            </SettingsRow>

            <SettingsRow
              title="Test notification"
              description="Fires a sample notification so you can check the position, sound, and style you picked."
              control={
                <button
                  onClick={handleTestNotification}
                  className="glass-button flex items-center gap-2 px-4 py-2 rounded-lg text-textPrimary text-sm font-medium"
                  style={testFlash ? { backgroundColor: 'color-mix(in srgb, var(--color-success) 50%, var(--glass-under, transparent))', transition: 'none' } : undefined}
                >
                  <Bell size={16} />
                  {t('notifications-settings-test')}
                </button>
              }
            />

            {import.meta.env.DEV && (
              <SettingsRow
                title="Gift sub preview"
                description="Development builds only. Shows the gift sub row using a real one from your Twitch feed when there is one."
                control={
                  <button
                    onClick={handleGiftSubPreview}
                    className="glass-button flex items-center gap-2 px-4 py-2 rounded-lg text-textPrimary text-sm font-medium"
                  >
                    <Gift size={16} />
                    {t('common-preview')}
                  </button>
                }
              />
            )}

            {import.meta.env.DEV && (
              <SettingsRow
                title="Reward preview"
                description="Development builds only. Shows the newest real badge or drop reward from your Twitch feed."
                control={
                  <button
                    onClick={handleRewardPreview}
                    className="glass-button flex items-center gap-2 px-4 py-2 rounded-lg text-textPrimary text-sm font-medium"
                  >
                    <Award size={16} />
                    {t('common-preview')}
                  </button>
                }
              />
            )}
          </SettingsSection>
        </>
      )}

      {/* Outside the master switch: what counts as a mention also decides
          what the Dynamic Island's notification history keeps, notifications
          or not. Whether a mention notifies is its row in Notify me about. */}
      <SettingsSection
        label="Mentions"
        description="Everything that mentions or replies to you is kept in the Dynamic Island's notification history."
      >
        <SettingsRow
          title="Counts as a mention"
          description="Your @name always counts. These count too, for notifications and in that history."
        >
          <SubControls>
            <SubControl
              title="Name without @"
              onReset={resetFor(['mentions.match_bare_login', true])}
              control={
                <Toggle
                  enabled={mentions.match_bare_login ?? true}
                  onChange={() => updateMentions({ match_bare_login: !(mentions.match_bare_login ?? true) })}
                />
              }
            />
            <SubControl
              title="Display name"
              onReset={resetFor(['mentions.match_display_name', true])}
              control={
                <Toggle
                  enabled={mentions.match_display_name ?? true}
                  onChange={() => updateMentions({ match_display_name: !(mentions.match_display_name ?? true) })}
                />
              }
            />
            <SubControl
              title="Highlight words"
              onReset={resetFor(['mentions.highlight_words', true])}
              control={
                <Toggle
                  enabled={mentions.highlight_words ?? true}
                  onChange={() => updateMentions({ highlight_words: !(mentions.highlight_words ?? true) })}
                />
              }
            />
          </SubControls>
        </SettingsRow>
        <SettingsRow
          title="Muted chats"
          onReset={resetFor(['mentions.muted_channels', []])}
          description={mutedChats.length === 0
            ? 'None. Nothing said in a chat you mute notifies you or is kept in that history.'
            : 'Nothing said in these chats notifies you or is kept in that history.'}
        >
          {mutedChats.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {mutedChats.map((room) => {
                const { provider, channel } = parseKey(room);
                return (
                  <span
                    key={room}
                    className="glass-input inline-flex h-7 items-center gap-1.5 rounded-full pl-2.5 pr-1 text-[12.5px] text-textPrimary"
                  >
                    {mutedMixed && <ProviderLogo provider={provider} size={12} />}
                    {channel}
                    <Tooltip content={t('notifications-settings-unmute')} side="top">
                      <button
                        type="button"
                        aria-label={t('notifications-settings-unmute-channel', { channel })}
                        onClick={() => void toggleMentionChatMuted(room)}
                        className="flex h-5 w-5 items-center justify-center rounded-full text-textMuted transition-colors hover:bg-white/10 hover:text-textPrimary"
                      >
                        <X size={12} />
                      </button>
                    </Tooltip>
                  </span>
                );
              })}
            </div>
          )}
        </SettingsRow>
        {/* Rust tells the server and pulls what it found into that history on
            launch (services/mention_watch.rs); the desktop gets no push. */}
        <SettingsRow
          title="Mentions while you're away"
          onReset={resetFor(['mentions.away_alerts', false])}
          description="StreamNook's server watches chat in channels you follow for your name and replies, and keeps your mentions and highlights the same on all your devices. Kept 7 days."
          control={
            <Toggle
              enabled={mentions.away_alerts ?? false}
              onChange={() => updateMentions({ away_alerts: !(mentions.away_alerts ?? false) })}
            />
          }
        />
      </SettingsSection>

      <SettingsSection label="About" bare>
        <div className="glass-panel p-3 rounded-lg border border-accent/20">
          <div className="flex items-start gap-3">
            <div className="text-accent mt-0.5">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-xs text-textPrimary font-medium mb-1">
                {t('notifications-settings-about-title')}
              </p>
              <p className="text-xs text-textSecondary">
                {t('notifications-settings-about-body', { system: SYSTEM_NAME })}
              </p>
            </div>
          </div>
        </div>
      </SettingsSection>
    </div>
  );
};

export default NotificationsSettings;
