// Mobile notification settings: its own panel over the SAME persisted settings
// fields as the desktop panel, which is built around in-window delivery that a
// phone lacks (the system shade is the only surface that works backgrounded).
import React, { createElement, useCallback, useEffect, useState } from 'react';
import { ArrowSquareOut } from 'phosphor-react';
import { BatteryWarning, BellRing, ChevronRight, Send, TriangleAlert } from 'lucide-react';
import { t as translate, useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { SettingsRow, SettingsSection, SettingsSubGroup } from '../../components/settings/_primitives';
import { thenRun, useSettingReset } from '../../components/settings/settingReset';
import { GROUP_ICON, GROUP_ICON_STROKE, GroupCard, GroupIcon, GroupRow } from '../ui/GroupedList';
import { settingIcon } from './settingsIcons';
import { NotifiedChannelsSheet } from './NotifiedChannelsSheet';
import { alertChannels } from '../notifyChannels';
import { whichChannelsDetail } from '../liveAlertsText';
import {
  applyDelivery,
  ensureNotificationPermission,
  getNotifyDelivery,
  postSystemNotification,
  type NotifyChannelId,
  type NotifyDelivery,
} from '../notifications';
import {
  isIgnoringBatteryOptimizations,
  openChannelSettings,
  openNotificationSettings,
  requestIgnoreBatteryOptimizations,
} from '../nativeBridge';
import type { LiveNotificationSettings } from '../../types';
import { Logger } from '../../utils/logger';
import { fieldsIn, setSettingsFields } from '../../utils/settingsFields';
import { ProviderMark } from '../../components/ProviderLogo';
import { roomName, roomProvider, setRoomMuted } from '../mentions/mentionInbox';
import { alertKey, alertOn, useAlertTypes } from '../alertTypes';
import { noticeHidden, noticeKey, useNoticeTypes } from '../../utils/notices';

// The "Notify me about" rows are the alert types Rust lists for this build
// (services/alert_types.rs), the same list and words the iPhone draws. Types
// the phone cannot send are not in it: no Channel points (a backgrounded
// WebView cannot poll, so the only state it
// could fire in was picture-in-picture, where it flooded the shade; its OS
// channel id stays reserved).

const INTERVALS = [15, 30, 60];

const Toggle: React.FC<{ on: boolean; disabled?: boolean; onChange: () => void }> = ({
  on,
  disabled,
  onChange,
}) => (
  <button
    onClick={onChange}
    disabled={disabled}
    role="switch"
    aria-checked={on}
    className={`shrink-0 w-11 h-6 rounded-full relative transition-colors ${
      on ? 'bg-accent' : 'bg-surface'
    } ${disabled ? 'opacity-40' : ''}`}
  >
    <span
      className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-[left] duration-200 ease-out"
      style={{ left: on ? 22 : 2 }}
    />
  </button>
);

/** The mention rules, as Rust reads them (services/mention_inbox.rs and the
 *  chat rules). Each row writes its one field. */
const MENTION_RULES: { key: 'match_bare_login' | 'match_display_name' | 'highlight_words'; label: string }[] = [
  { key: 'match_bare_login', label: 'Name without @' },
  { key: 'match_display_name', label: 'Display name' },
  { key: 'highlight_words', label: 'Highlight words' },
];

/**
 * Mentions: what counts as one and the chats where they stay quiet, the
 * `mentions` group. Whether a mention notifies is its "Notify me about" row.
 * Rust decides every notification and every inbox entry from these. Same
 * rows as the iPhone.
 */
const MentionsSection: React.FC = () => {
  const t = useT();
  const mentions = useAppStore((s) => s.settings.mentions);
  const resetFor = useSettingReset();
  const muted = mentions?.muted_channels ?? [];
  const mixed = new Set(muted.map(roomProvider)).size > 1;

  const write = (changes: Record<string, unknown>) =>
    setSettingsFields(changes).catch((err) => {
      Logger.warn('[MobileNotificationsSettings] save failed:', err);
      useAppStore.getState().addToast(translate('m-mobile-notifications-settings-save-failed'), 'error');
    });

  return (
    <SettingsSection label="Mentions">
      {/* What counts, its own row: these also decide what the Mentions list
          keeps, so they stay live with the notification off. */}
      <SettingsRow
        title="Counts as a mention"
        description="Your @name always counts. These count too, in Mentions and for notifications."
      />
      <SettingsSubGroup>
        {MENTION_RULES.map(({ key, label }) => {
          const on = mentions?.[key] !== false;
          return (
            <SettingsRow
              key={key}
              title={label}
              onReset={resetFor(`mentions.${key}`)}
              control={<Toggle on={on} onChange={() => void write(fieldsIn('mentions', { [key]: !on }))} />}
            />
          );
        })}
      </SettingsSubGroup>

      <SettingsRow
        title="Muted chats"
        description={
          muted.length > 0
            ? 'Mentions here never notify you or reach the Mentions list.'
            : 'None. Mute a chat from its row in Mentions.'
        }
        onReset={resetFor('mentions.muted_channels')}
      >
        {muted.length > 0 && (
          <div className="-mt-1 flex flex-col">
            {muted.map((room) => (
              <div key={room} className="flex items-center gap-2 min-h-[40px]">
                {mixed && <ProviderMark provider={roomProvider(room)} size={14} />}
                <span className="flex-1 min-w-0 truncate text-[14px] text-textPrimary">{roomName(room)}</span>
                <button
                  onClick={() => void setRoomMuted(room, false)}
                  className="sn-touch -mr-2 px-2 text-[13px] font-medium text-textSecondary active:text-textPrimary"
                  aria-label={t('m-mobile-notifications-settings-unmute-aria', { name: roomName(room) })}
                >
                  {t('m-mobile-notifications-settings-unmute')}
                </button>
              </div>
            ))}
          </div>
        )}
      </SettingsRow>

      {/* Rust tells the server and pulls what it finds into Mentions
          (services/mention_watch.rs). */}
      <SettingsRow
        title="Mentions while you're away"
        description="StreamNook's server watches chat in channels you follow for your name and replies, and keeps your mentions and highlights the same on all your devices. Kept 7 days."
        onReset={resetFor('mentions.away_alerts')}
        control={
          <Toggle
            on={mentions?.away_alerts === true}
            onChange={() => void write(fieldsIn('mentions', { away_alerts: mentions?.away_alerts !== true }))}
          />
        }
      />
    </SettingsSection>
  );
};

const MobileNotificationsSettings: React.FC = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const resetFor = useSettingReset();
  const [delivery, setDelivery] = useState<NotifyDelivery | null>(null);
  const [batteryExempt, setBatteryExempt] = useState<boolean | null>(null);
  const [channelsOpen, setChannelsOpen] = useState(false);
  // Rust counts the muted channels you still follow (a muted channel you have
  // since unfollowed does not count); the stored list's length stands in while
  // that answer is on its way, and when the follow list cannot be read.
  const mutedList = settings.live_notifications?.muted_live_channels;
  const [mutedCount, setMutedCount] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    alertChannels()
      .then((r) => {
        if (!cancelled) setMutedCount(r.muted_count);
      })
      .catch(() => {
        if (!cancelled) setMutedCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mutedList]);
  const alertTypes = useAlertTypes() ?? [];
  const noticeTypes = useNoticeTypes() ?? [];

  // Every fix on this screen happens in Android's own settings, which means
  // leaving the app and coming back. Without re-reading on return the panel
  // keeps showing the problem that was just fixed, which reads as the fix
  // having failed. The bump is what event handlers use to ask for a re-read;
  // the read itself lives inside the effect so its state commits land after a
  // real await rather than synchronously in the effect body.
  const [readToken, setReadToken] = useState(0);
  const refresh = useCallback(() => setReadToken((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    const read = async () => {
      const next = await getNotifyDelivery();
      if (cancelled) return;
      setDelivery(next);
      setBatteryExempt(isIgnoringBatteryOptimizations());
    };
    void read();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void read();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [readToken]);

  const prefs: Partial<LiveNotificationSettings> = settings.live_notifications ?? {};
  const masterOn = prefs.enabled !== false;

  // One field per write: the changed switches only, never the whole group from
  // this screen's copy, which could put back a list another surface had just
  // edited (the muted channels, from the player's bell).
  const patch = useCallback(
    async (changes: Partial<LiveNotificationSettings>) => {
      const current = useAppStore.getState().settings.live_notifications;
      if (!current) return;
      // On mobile the system shade IS the delivery surface, so keep the
      // native flag on whenever any category is enabled.
      const written = { ...changes, use_native_notifications: true };
      try {
        await setSettingsFields(fieldsIn('live_notifications', written));
      } catch (err) {
        Logger.warn('[MobileNotificationsSettings] save failed:', err);
        useAppStore.getState().addToast(translate('m-mobile-notifications-settings-save-failed'), 'error');
        return;
      }
      applyDelivery({ ...current, ...written });
    },
    [],
  );

  const requestPermission = async () => {
    await ensureNotificationPermission();
    refresh();
  };

  const permission = delivery?.permission ?? 'default';

  // Turning a type on asks for the permission when Android will still show the
  // prompt, as the setup step does; a refusal Android has made permanent leaves
  // the card's settings route.
  const toggleType = async (key: keyof LiveNotificationSettings, on: boolean) => {
    await patch({ [key]: on } as Partial<LiveNotificationSettings>);
    if (on && permission !== 'granted' && permission !== 'blocked') await requestPermission();
  };
  const toggleMaster = async () => {
    const on = !masterOn;
    await patch({ enabled: on });
    const anyOn = alertTypes.some((alert) => alertOn(alert, prefs));
    if (on && anyOn && permission !== 'granted' && permission !== 'blocked') await requestPermission();
  };
  const granted = permission === 'granted';
  // Granted but switched off at the app level: the runtime permission alone
  // would report this as working.
  const appOff = granted && delivery?.appEnabled === false;
  const blocked = delivery?.blockedChannels ?? [];

  // A reset goes through the same follow-up as a toggle: the background
  // checks and the push registration track the switches.
  const resetWith = (...specs: Parameters<typeof resetFor>) =>
    thenRun(resetFor(...specs), (next) => {
      if (next.live_notifications) applyDelivery(next.live_notifications);
    });

  // Sections in the settings pages' grouped style, named as the settings
  // catalog names them so a search hit lands on its row.
  return (
    <div className="space-y-6">
      {/* Master switch. Off means nothing arrives by any route, so it says so
          rather than leaving the categories below looking live. */}
      <SettingsSection label="Notifications">
        <SettingsRow
          title="Notifications"
          description={
            masterOn ? 'StreamNook can alert you about the categories below.' : 'All StreamNook notifications are off.'
          }
          onReset={resetWith(['live_notifications.enabled', true])}
          control={<Toggle on={masterOn} onChange={() => void toggleMaster()} />}
        />
      </SettingsSection>

      {masterOn && (
        <>
          {/* Permission. Whenever it is missing, BOTH routes are offered: the
              in-app prompt stops working once Android decides the refusal is
              permanent, and nothing in the app can tell that apart reliably, so
              the settings route is never hidden behind a guess. A state, not a
              setting, so a card with no label of its own. */}
          {!granted || appOff ? (
            <GroupCard>
              <StatusBlock
                icon={<TriangleAlert size={GROUP_ICON} strokeWidth={GROUP_ICON_STROKE} className="text-warning" />}
                title={
                  appOff
                    ? t('m-mobile-notifications-settings-app-off-title')
                    : t('m-mobile-notifications-settings-not-allowed-title')
                }
                text={
                  appOff
                    ? t('m-mobile-notifications-settings-app-off-text')
                    : permission === 'blocked'
                      ? t('m-mobile-notifications-settings-blocked-text')
                      : t('m-mobile-notifications-settings-not-allowed-text')
                }
              >
                {!granted && permission !== 'blocked' && (
                  <button
                    onClick={() => void requestPermission()}
                    className="glass-button sn-touch w-full text-[13.5px] font-semibold text-textPrimary"
                  >
                    {t('m-mobile-notifications-settings-allow')}
                  </button>
                )}
                <button
                  onClick={openNotificationSettings}
                  className="glass-button sn-touch w-full text-[13.5px] font-medium text-textSecondary flex items-center justify-center gap-1.5"
                >
                  {t('m-mobile-notifications-settings-open-system')}
                  <ArrowSquareOut size={14} />
                </button>
              </StatusBlock>
            </GroupCard>
          ) : (
            <GroupCard>
              <StatusBlock
                icon={<BellRing size={GROUP_ICON} strokeWidth={GROUP_ICON_STROKE} className="text-textSecondary" />}
                title={t('m-mobile-notifications-settings-system-title')}
                text={t('m-mobile-notifications-settings-system-text')}
              >
                <button
                  onClick={openNotificationSettings}
                  className="glass-button sn-touch w-full text-[13.5px] font-medium text-textSecondary flex items-center justify-center gap-1.5"
                >
                  {t('m-mobile-notifications-settings-sounds')}
                  <ArrowSquareOut size={14} />
                </button>
              </StatusBlock>
            </GroupCard>
          )}

          <SettingsSection label="Notify me about">
            {alertTypes.map((type) => {
              const key = alertKey(type);
              if (!key) return null;
              const on = alertOn(type, prefs);
              // Silenced in Android's own settings. The in-app toggle cannot
              // undo it, so saying "on" here would be a lie.
              const osBlocked = blocked.includes(type.channel as NotifyChannelId);
              return (
                <React.Fragment key={type.id}>
                  <SettingsRow
                    title={type.title}
                    shownTitle={t.or(`alert-type-${type.id}-title`, type.title)}
                    description={t.or(`alert-type-${type.id}-detail`, type.detail)}
                    onReset={resetWith([type.setting, type.default_on !== false])}
                    control={
                      <Toggle
                        on={on && !osBlocked}
                        disabled={osBlocked}
                        onChange={() => void toggleType(key, !on)}
                      />
                    }
                  >
                    {osBlocked && (
                      <button
                        onClick={() => openChannelSettings(type.channel)}
                        className="-mt-2 text-[13px] text-warning flex items-center gap-1"
                      >
                        {t('m-mobile-notifications-settings-silenced')}
                        <ArrowSquareOut size={12} />
                      </button>
                    )}
                  </SettingsRow>
                  {/* Right under the row it narrows. Only meaningful while live
                      alerts are on, but shown either way so the setting does not
                      appear and disappear under the reader. */}
                  {type.id === 'live' && (
                    <GroupRow
                      data-setting-row="Which channels"
                      onClick={() => setChannelsOpen(true)}
                      icon={createElement(settingIcon('Notify me about', 'Which channels'), {
                        size: GROUP_ICON,
                        strokeWidth: GROUP_ICON_STROKE,
                        className: 'text-textSecondary',
                      })}
                      detail={whichChannelsDetail(mutedCount, mutedList?.length ?? 0, t)}
                      trailing={
                        <span className="flex h-6 shrink-0 items-center self-start">
                          <ChevronRight size={16} className="text-textMuted" />
                        </span>
                      }
                    >
                      {t('m-mobile-notifications-settings-which-channels')}
                    </GroupRow>
                  )}
                  {type.id === 'badge_ending_soon' && (
                    <SettingsRow
                      title="Reminder timing"
                      shownTitle={t('settings-row-reminder-timing')}
                      description={t('settings-desc-when-to-warn-before-a-4e86')}
                      onReset={resetWith(['live_notifications.badge_ending_soon_timing', '24h_and_2h'])}
                    >
                      <div className="flex gap-2">
                        {([
                          ['24h_and_2h', 'badge-reminder-timing-24h-and-2h'],
                          ['24h', 'badge-reminder-timing-24h'],
                          ['2h', 'badge-reminder-timing-2h'],
                        ] as const).map(([val, labelKey]) => {
                          const active = (prefs.badge_ending_soon_timing ?? '24h_and_2h') === val;
                          return (
                            <button
                              key={val}
                              onClick={() => void patch({ badge_ending_soon_timing: val })}
                              className={`flex-1 sn-touch rounded-lg px-2 py-2 text-[12.5px] leading-tight transition-colors ${
                                active ? 'bg-accent text-white font-semibold' : 'bg-surface text-textSecondary'
                              }`}
                            >
                              {t(labelKey)}
                            </button>
                          );
                        })}
                      </div>
                    </SettingsRow>
                  )}
                </React.Fragment>
              );
            })}
          </SettingsSection>

          {noticeTypes.length > 0 && (
            <SettingsSection label="Small notices">
              {noticeTypes.map((notice) => {
                const on = !noticeHidden(prefs, notice.id);
                return (
                  <SettingsRow
                    key={notice.id}
                    title={notice.title}
                    shownTitle={t.or(`notice-type-${notice.id}-title`, notice.title)}
                    description={t.or(`notice-type-${notice.id}-detail`, notice.detail)}
                    onReset={resetWith([notice.setting, true])}
                    control={
                      <Toggle
                        on={on}
                        onChange={() => void patch({ [noticeKey(notice.id)]: !on } as Partial<LiveNotificationSettings>)}
                      />
                    }
                  />
                );
              })}
            </SettingsSection>
          )}

          <MentionsSection />

          {/* The background poll and push only carry go-live alerts: listed
              with them. */}
          {alertTypes.some((alert) => alert.id === 'live') && (
            <SettingsSection label="Background checking">
              {/* Battery first, deliberately. Android withholds network from
                  background work entirely once an app it considers unused drops
                  far enough down, so this is not a tuning knob: it decides
                  whether closed-app notifications happen at all. */}
              {batteryExempt === false && (
                <StatusBlock
                  icon={<BatteryWarning size={GROUP_ICON} strokeWidth={GROUP_ICON_STROKE} className="text-warning" />}
                  title={t('m-mobile-notifications-settings-unreliable-title')}
                  text={t('m-mobile-notifications-settings-unreliable-text')}
                >
                  <button
                    onClick={requestIgnoreBatteryOptimizations}
                    className="glass-button sn-touch w-full text-[13.5px] font-semibold text-textPrimary"
                  >
                    {t('m-mobile-notifications-settings-run-background')}
                  </button>
                </StatusBlock>
              )}

              <SettingsRow
                title="Instant alerts"
                description="Pushed the moment a channel goes live. When off, alerts arrive on the scheduled check below."
                onReset={resetWith(['live_notifications.push_notifications', true])}
                control={
                  <Toggle
                    on={prefs.push_notifications !== false}
                    onChange={() => void patch({ push_notifications: prefs.push_notifications === false })}
                  />
                }
              />

              {/* No separate background toggle: the periodic check IS the
                  delivery pipeline, app open or closed, so the master switch
                  above is the only honest control. A second toggle here meant
                  "notifications on" could silently deliver nothing. */}
              <SettingsRow
                title="How often to check"
                description="Checking less often uses less battery. Android may still wait longer than this."
                onReset={resetWith(['live_notifications.background_interval_minutes', 15])}
              >
                <div className="flex gap-2">
                  {INTERVALS.map((m) => {
                    const active = (prefs.background_interval_minutes ?? 15) === m;
                    return (
                      <button
                        key={m}
                        onClick={() => void patch({ background_interval_minutes: m })}
                        className={`flex-1 sn-touch rounded-lg py-2 text-[13px] transition-colors ${
                          active ? 'bg-accent text-white font-semibold' : 'bg-surface text-textSecondary'
                        }`}
                      >
                        {t('m-mobile-notifications-settings-minutes', { count: m })}
                      </button>
                    );
                  })}
                </div>
              </SettingsRow>
            </SettingsSection>
          )}
        </>
      )}

      {/* What counts as a mention also fills the Mentions list, so it stays
          reachable with every notification switched off. */}
      {!masterOn && <MentionsSection />}

      <GroupCard>
        <GroupRow
          onClick={() =>
            void postSystemNotification({
              title: 'StreamNook',
              body: translate('m-mobile-notifications-settings-test-body'),
            })
          }
          icon={<Send size={GROUP_ICON} strokeWidth={GROUP_ICON_STROKE} className="text-textSecondary" />}
        >
          {t('m-mobile-notifications-settings-test')}
        </GroupRow>
      </GroupCard>

      <NotifiedChannelsSheet open={channelsOpen} onClose={() => setChannelsOpen(false)} />
    </div>
  );
};

const StatusBlock: React.FC<{
  icon: React.ReactNode;
  title: string;
  text: string;
  children: React.ReactNode;
}> = ({ icon, title, text, children }) => (
  <div className="py-3">
    <div className="flex items-center gap-3">
      <GroupIcon>{icon}</GroupIcon>
      <span className="text-[15px] leading-6 font-semibold text-textPrimary">{title}</span>
    </div>
    <p className="pl-9 mt-0.5 text-[13px] leading-[18px] text-textSecondary">{text}</p>
    <div className="pl-9 mt-3 flex flex-col gap-2">{children}</div>
  </div>
);

export default MobileNotificationsSettings;
