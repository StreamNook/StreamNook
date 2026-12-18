import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { settingsOnceLoaded } from '../../utils/settingsOnceLoaded';
import { restartApp } from '../../utils/restartApp';
import { Dropdown } from '../ui/Dropdown';
import { useAppStore } from '../../stores/AppStore';
import { useT } from '../../i18n';
// Shared panel: both shells render it, so a platform branch here is legitimate.
// Hides rows whose backing feature does not exist on Android.
import { IS_LINUX, IS_MAC, IS_MOBILE } from '../../utils/platform';
import { SettingsSection, SettingsRow, SegmentedSelect } from './_primitives';
import { InlineSlider, SubControl, SubControls } from '../plugins/settingsPageKit';
import { DEFAULT_AUDIO_BOOST, DEFAULT_SONG_ID } from '../../types';
import { aboutRevealNeedsShift } from '../../utils/playerMouseControls';
import { Fader } from '../AudioBoostFaders';
import { audioBoostFaderDefs, AUDIO_GRAPH_SUPPORTED } from '../../utils/audioBoost';
import { reportCodecPreference } from '../../utils/codecPreference';
import { openSongs } from '../../utils/songHistory';
import { GLAZE_PILL } from '../ui/glazeButtons';
import { invoke } from '@tauri-apps/api/core';
import { thenRun, useSettingReset } from './settingReset';
import { fillScale } from '../../mobile/player/videoFill';
import { useZoomToFill, writeZoomToFill } from '../../mobile/player/zoomToFill';
import { AUTO_GAP } from '../../utils/latency';
import { TitleBarTuckPreview } from './TitleBarTuckPreview';
import { GlassMultiSelect } from '../ui/GlassMultiSelect';
import {
  DEVICE_LANGUAGE_LABEL_KEY,
  discoveryLanguageOptions,
  nextDiscoveryLanguages,
} from '../../utils/discoveryLanguages';

const Toggle = ({ enabled, onChange }: { enabled: boolean; onChange: () => void }) => (
  <button
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${enabled ? 'bg-accent' : 'bg-gray-600'
      }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
    />
  </button>
);

// The action buttons that can appear in the player's top-right overlay. Ids
// match the gating in VideoPlayer. Undefined `player_overlay_buttons` = all on.
const OVERLAY_BUTTONS: { id: string; label: string; description?: string }[] = [
  {
    id: 'follow',
    label: 'Follow / Unfollow',
    description: 'The bell beside it turns live alerts on or off for that channel.',
  },
  { id: 'subscribe', label: 'Subscribe / Gift' },
  { id: 'clip', label: 'Create Clip' },
  {
    id: 'song',
    label: 'Songs',
    description: 'The music note identifies the song playing, and the arrow beside it opens your songs.',
  },
  { id: 'share', label: 'Share' },
  { id: 'clipsvods', label: 'Clips & VODs' },
  { id: 'multinook', label: 'Add to MultiNook' },
  { id: 'refresh', label: 'Refresh' },
  { id: 'close', label: 'Close Stream' },
].filter((b) => AUDIO_GRAPH_SUPPORTED || b.id !== 'song');

/** Rebuilds Home's Continue Watching row after a resume setting changes. The
 *  phones draw no such row, and a VOD opened there pulls its own synced place
 *  as it opens, so on a phone there is nothing to rebuild. */
const refreshContinueWatching = () => {
  if (IS_MOBILE) return;
  void invoke('refresh_home_section', { section: 'continue_watching' }).catch(() => {});
};

/** The native "Use second screen" switch: reads and writes through the bridge. */
function useSecondScreen() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!IS_MOBILE) return;
    invoke<boolean>('tv_second_screen', { on: null }).then(setOn).catch(() => {});
  }, []);
  const toggle = () => {
    const next = !on;
    setOn(next);
    invoke<boolean>('tv_second_screen', { on: next }).then(setOn).catch(() => setOn(!next));
  };
  return [on, toggle] as const;
}

/** What Zoom to fill does on this phone: its own screen on its side, with a
 *  16:9 picture fitted (bars at the sides) or filled (top and bottom trimmed).
 *  A screen no wider than 16:9 shows a 4:3 picture, so the change shows. Uses
 *  the player's own fillScale. */
const FillPreview = ({ on }: { on: boolean }) => {
  const [aspect] = useState(() => {
    const long = Math.max(window.screen.width, window.screen.height);
    const short = Math.min(window.screen.width, window.screen.height);
    return short > 0 ? long / short : 19.5 / 9;
  });
  const picture: [number, number] = aspect > 16 / 9 + 0.01 ? [16, 9] : [4, 3];
  const width = 168;
  const height = Math.round(width / aspect);
  const pictureWidth = (height * picture[0]) / picture[1];
  const scale = on ? fillScale(aspect * 90, 90, picture[0], picture[1]) : 1;
  return (
    <div
      aria-hidden
      className="relative mx-auto mt-1 overflow-hidden rounded-[10px] bg-black ring-1 ring-borderSubtle"
      style={{ width, height }}
    >
      <div
        className="absolute top-0 bottom-0 left-1/2 transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{
          width: pictureWidth,
          marginLeft: -pictureWidth / 2,
          transform: `scale(${scale})`,
          background: 'linear-gradient(135deg, var(--color-accent), color-mix(in srgb, var(--color-accent) 35%, #000))',
        }}
      />
    </div>
  );
};

const PlayerSettings = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const resetFor = useSettingReset();
  const zoomToFill = useZoomToFill();

  // Fallback only used if settings.streamlink is somehow absent.
  const streamlinkDefaults = {
    stream_timeout: 60,
    retry_streams: 3,
    enhanced_codecs: true,
  };

  const streamlink = settings.streamlink || streamlinkDefaults;
  const autoSwitch = settings.auto_switch;
  const autoSwitchEnabled = autoSwitch?.enabled ?? true;
  const autoSwitchMode = autoSwitch?.mode ?? 'same_category';
  const autoSwitchNotification = autoSwitch?.show_notification ?? true;
  const autoSwitchRaid = autoSwitch?.auto_redirect_on_raid ?? true;
  const autoSwitchOfflineChat = autoSwitch?.stay_in_offline_chat ?? false;
  const autoSwitchPriority = autoSwitch?.priority_channels ?? [];
  const streamQueue = settings.stream_queue;
  const queueAdvanceOnOffline = streamQueue?.advance_on_offline ?? true;
  const queueAdvanceOnCategory = streamQueue?.advance_on_category_change ?? false;
  const queueSkipOffline = streamQueue?.skip_offline ?? true;
  const [priorityDraft, setPriorityDraft] = useState('');
  const followedStreams = useAppStore((s) => s.followedStreams);
  const videoPlayer = settings.video_player;

  const setVideoPlayer = (patch: Partial<typeof videoPlayer>) => {
    updateSettings({ ...settings, video_player: { ...videoPlayer, ...patch } });
  };

  const scrollVolume = videoPlayer?.scroll_volume ?? true;
  const scrollAboutReveal = videoPlayer?.scroll_about_reveal ?? true;
  const clickToPause = videoPlayer?.click_to_pause ?? false;
  const middleClickMute = videoPlayer?.middle_click_mute ?? true;
  const middleClickMultiNook = videoPlayer?.middle_click_multinook ?? true;
  const [secondScreen, toggleSecondScreen] = useSecondScreen();
  const mediaKeys = videoPlayer?.media_keys ?? true;
  // Media keys is a browser switch Rust applies at launch, from the same file
  // this run first loaded: a value that differs from that one waits for a restart.
  const [launchedMediaKeys, setLaunchedMediaKeys] = useState<boolean | null>(null);
  const [restarting, setRestarting] = useState(false);
  useEffect(() => {
    let live = true;
    void settingsOnceLoaded().then((first) => {
      if (live && first) setLaunchedMediaKeys(first.video_player?.media_keys ?? true);
    });
    return () => {
      live = false;
    };
  }, []);
  const mediaKeysWaitForRestart = launchedMediaKeys !== null && launchedMediaKeys !== mediaKeys;
  const resumeVodPlayback = videoPlayer?.resume_vod_playback ?? true;
  const syncVodProgress = videoPlayer?.sync_vod_progress ?? true;
  const continueWatchingLive = videoPlayer?.continue_watching_live ?? false;
  const targetLatencyLabel =
    videoPlayer?.ll_target_latency == null ? t('settings-opt-auto') : `${videoPlayer.ll_target_latency.toFixed(1)}s`;
  const wheelVolumeStep = videoPlayer?.wheel_volume_step ?? 0.05;
  // Both gestures want the wheel, so with both on the reveal moves to Shift.
  // The row description says so rather than leaving it to be discovered.
  const revealNeedsShift = aboutRevealNeedsShift(videoPlayer);

  // Persisted values merge over the shared defaults so a partial object still renders;
  // the whole object is written back (it persists as one nested field).
  const audioBoost = { ...DEFAULT_AUDIO_BOOST, ...(videoPlayer?.audio_boost ?? {}) };
  const setAudioBoost = (patch: Partial<typeof audioBoost>) => {
    updateSettings({
      ...settings,
      video_player: { ...videoPlayer, audio_boost: { ...audioBoost, ...patch } },
    });
  };
  const boostFaders = audioBoostFaderDefs(audioBoost, t);

  // Written back whole, like audio boost.
  const songId = { ...DEFAULT_SONG_ID, ...(videoPlayer?.song_id ?? {}) };
  const setSongId = (patch: Partial<typeof songId>) => {
    updateSettings({
      ...settings,
      video_player: { ...videoPlayer, song_id: { ...songId, ...patch } },
    });
  };

  const setAutoSwitch = (patch: Partial<NonNullable<typeof autoSwitch>>) => {
    updateSettings({
      ...settings,
      auto_switch: {
        enabled: autoSwitchEnabled,
        mode: autoSwitchMode,
        show_notification: autoSwitchNotification,
        auto_redirect_on_raid: autoSwitchRaid,
        stay_in_offline_chat: autoSwitchOfflineChat,
        priority_channels: autoSwitchPriority,
        ...patch,
      },
    });
  };

  const setStreamQueue = (patch: Partial<NonNullable<typeof streamQueue>>) => {
    updateSettings({
      ...settings,
      stream_queue: {
        items: streamQueue?.items ?? [],
        advance_on_offline: queueAdvanceOnOffline,
        advance_on_category_change: queueAdvanceOnCategory,
        skip_offline: queueSkipOffline,
        ...patch,
      },
    });
  };

  const addPriorityChannel = (raw: string) => {
    const clean = raw.trim().replace(/^@/, '').toLowerCase();
    if (!clean) return;
    if (autoSwitchPriority.some((c) => c.toLowerCase() === clean)) {
      setPriorityDraft('');
      return;
    }
    setAutoSwitch({ priority_channels: [...autoSwitchPriority, clean] });
    setPriorityDraft('');
  };

  const movePriorityChannel = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= autoSwitchPriority.length) return;
    const next = [...autoSwitchPriority];
    const [moved] = next.splice(index, 1);
    next.splice(nextIdx, 0, moved);
    setAutoSwitch({ priority_channels: next });
  };

  const removePriorityChannel = (index: number) => {
    setAutoSwitch({ priority_channels: autoSwitchPriority.filter((_, i) => i !== index) });
  };

  // Undefined = all buttons shown (default). Toggling one switches to an explicit
  // set; rendering order in the overlay is fixed by VideoPlayer, so set membership
  // is all that's stored.
  const isOverlayButtonOn = (id: string) =>
    !settings.player_overlay_buttons || settings.player_overlay_buttons.includes(id);
  const toggleOverlayButton = (id: string) => {
    const current = settings.player_overlay_buttons ?? OVERLAY_BUTTONS.map((b) => b.id);
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    updateSettings({ ...settings, player_overlay_buttons: next });
  };

  return (
    // The phones share one section gap; the desktop keeps its wider one.
    <div className={IS_MOBILE ? 'space-y-6' : 'space-y-8'}>
      <p className="text-sm text-textSecondary px-1">
        {t.or(
          'settings-player-controls-hint',
          'Most player controls (volume, quality, playback speed) are available directly in the video player. These settings control advanced streaming behavior.',
        )}
      </p>

      {/* Desktop only. These toggle buttons in VideoPlayer's overlay, which the
          phone never renders: MobilePlayer has its own control set, and several
          of these (MultiNook, popout) are desktop-only features regardless. */}
      {!IS_MOBILE && (
      <SettingsSection
        label="Player Buttons"
        description="Choose which action buttons appear in the top-right of the video player. Each still only shows when it applies (Clip when clippable, MultiNook and Refresh on live streams, and so on)."
      >
        {OVERLAY_BUTTONS.map((b) => (
          <SettingsRow
            key={b.id}
            title={b.label}
            description={b.description}
            onReset={isOverlayButtonOn(b.id) ? undefined : () => toggleOverlayButton(b.id)}
            control={
              <Toggle enabled={isOverlayButtonOn(b.id)} onChange={() => toggleOverlayButton(b.id)} />
            }
          />
        ))}
      </SettingsSection>
      )}

      <SettingsSection
        id="settings-section-auto-switch"
        label="Auto-Switch"
        description="What happens when the stream you are watching ends, and where StreamNook takes you next."
      >
        <SettingsRow
          title="Stream switching"
          onReset={resetFor(['auto_switch.enabled', true])}
          description="When the channel you are watching goes offline, StreamNook picks a new live stream and starts it for you."
          help="Destination: Same Category picks the most-watched live stream in the same game or category; Followed Streams picks one of your followed channels that is live. Notice shows a toast naming the new channel each time it switches."
          control={
            <Toggle
              enabled={autoSwitchEnabled}
              onChange={() => setAutoSwitch({ enabled: !autoSwitchEnabled })}
            />
          }
        >
          {autoSwitchEnabled && (
            <SubControls>
              <SubControl
                title="Destination"
                onReset={resetFor(['auto_switch.mode', 'same_category'])}
                control={
                  <SegmentedSelect
                    value={autoSwitchMode}
                    onChange={(mode) => setAutoSwitch({ mode })}
                    options={[
                      { value: 'same_category', label: 'Same Category' },
                      { value: 'followed_streams', label: 'Followed Streams' },
                    ]}
                  />
                }
              />
              <SubControl
                title="Notice"
                onReset={resetFor(['auto_switch.show_notification', true])}
                control={
                  <Toggle
                    enabled={autoSwitchNotification}
                    onChange={() => setAutoSwitch({ show_notification: !autoSwitchNotification })}
                  />
                }
              />
              {autoSwitchMode === 'followed_streams' && (
                <div className="pt-2 border-t border-borderSubtle space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-textPrimary">{t('player-settings-priority-order')}</div>
                      <div className="text-[11px] text-textMuted">
                        {t('player-settings-priority-order-hint')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={priorityDraft}
                      onChange={(e) => setPriorityDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addPriorityChannel(priorityDraft);
                        }
                      }}
                      placeholder={t('player-settings-priority-placeholder')}
                      aria-label={t('player-settings-priority-add-aria')}
                      className="flex-1 min-w-0 rounded-lg border border-borderSubtle bg-glass/60 px-2.5 py-1.5 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addPriorityChannel(priorityDraft)}
                      disabled={!priorityDraft.trim()}
                      className="inline-flex items-center gap-1 rounded-lg border border-borderSubtle bg-glass px-2.5 py-1.5 text-xs font-medium text-textPrimary hover:bg-glass-hover disabled:opacity-40 transition-colors"
                    >
                      <Plus size={12} />
                      {t('common-add')}
                    </button>
                  </div>
                  {followedStreams.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {followedStreams
                        .filter((s) => !autoSwitchPriority.some((c) => c.toLowerCase() === s.user_login.toLowerCase()))
                        .slice(0, 6)
                        .map((s) => (
                          <button
                            key={s.user_login}
                            type="button"
                            onClick={() => addPriorityChannel(s.user_login)}
                            className="inline-flex items-center gap-1 rounded-full border border-borderSubtle bg-glass/40 px-2 py-0.5 text-[11px] text-textSecondary hover:bg-glass hover:text-textPrimary transition-colors"
                          >
                            <Plus size={10} />
                            {s.user_name || s.user_login}
                          </button>
                        ))}
                    </div>
                  )}
                  {autoSwitchPriority.length > 0 && (
                    <ol className="space-y-1">
                      {autoSwitchPriority.map((ch, i) => (
                        <li
                          key={ch}
                          className="flex items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-glass/40 px-2.5 py-1.5 text-xs"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="w-4 text-center text-[10px] font-semibold tabular-nums text-textMuted">
                              {i + 1}
                            </span>
                            <span className="truncate font-medium text-textPrimary">{ch}</span>
                          </span>
                          <span className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => movePriorityChannel(i, -1)}
                              disabled={i === 0}
                              aria-label={t('player-settings-priority-move-up', { name: ch })}
                              className="p-1 rounded text-textMuted hover:bg-glass hover:text-textPrimary disabled:opacity-30 transition-colors"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePriorityChannel(i, 1)}
                              disabled={i === autoSwitchPriority.length - 1}
                              aria-label={t('player-settings-priority-move-down', { name: ch })}
                              className="p-1 rounded text-textMuted hover:bg-glass hover:text-textPrimary disabled:opacity-30 transition-colors"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePriorityChannel(i)}
                              aria-label={t('player-settings-priority-remove', { name: ch })}
                              className="p-1 rounded text-textMuted hover:bg-glass hover:text-red-400 transition-colors"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Follow raids"
          onReset={resetFor(['auto_switch.auto_redirect_on_raid', true])}
          description="When the streamer raids another channel, StreamNook jumps there with them (you need to be signed in)."
          control={
            <Toggle
              enabled={autoSwitchRaid}
              onChange={() => setAutoSwitch({ auto_redirect_on_raid: !autoSwitchRaid })}
            />
          }
        />

        <SettingsRow
          title="Advance queue when stream ends"
          onReset={resetFor(['stream_queue.advance_on_offline', true])}
          description="Automatically load the next channel in your Stream Queue when the current stream goes offline."
          control={
            <Toggle
              enabled={queueAdvanceOnOffline}
              onChange={() => setStreamQueue({ advance_on_offline: !queueAdvanceOnOffline })}
            />
          }
        />

        <SettingsRow
          title="Switch queue if category changes"
          onReset={resetFor(['stream_queue.advance_on_category_change', false])}
          description="Automatically advance to the next channel in your Stream Queue if the streamer switches to a different game or category."
          control={
            <Toggle
              enabled={queueAdvanceOnCategory}
              onChange={() => setStreamQueue({ advance_on_category_change: !queueAdvanceOnCategory })}
            />
          }
        />

        <SettingsRow
          title="Skip offline queued streams"
          onReset={resetFor(['stream_queue.skip_offline', true])}
          description="Pass over offline channels in your Stream Queue until a live stream is found, leaving offline entries in place."
          control={
            <Toggle
              enabled={queueSkipOffline}
              onChange={() => setStreamQueue({ skip_offline: !queueSkipOffline })}
            />
          }
        />

      </SettingsSection>

      <SettingsSection
        id="settings-section-offline-chat"
        label="Offline Chat"
        description="A channel's chat while it is not streaming: its offline screen, its latest broadcast, and the stream itself when it starts."
      >
        <SettingsRow
          title="Stay in chat"
          onReset={resetFor(['auto_switch.stay_in_offline_chat', false])}
          description="When the stream you are watching ends, you stay in the channel's chat instead of being switched away."
          control={
            <Toggle
              enabled={autoSwitchOfflineChat}
              onChange={() => setAutoSwitch({ stay_in_offline_chat: !autoSwitchOfflineChat })}
            />
          }
        />
      </SettingsSection>

      {IS_MOBILE && (
        <SettingsSection
          id="settings-section-second-screen"
          label="Second screen"
          description="For devices with two screens, such as dual screen handhelds."
        >
          <SettingsRow
            title="Use second screen"
            description="On a device with two screens, MultiNook streams, chat and controls go on the second one."
            help="Turn this off if a monitor or another display is connected and you do not want it used."
            control={<Toggle enabled={secondScreen} onChange={toggleSecondScreen} />}
          />
        </SettingsSection>
      )}

      <SettingsSection
        id="settings-section-streaming"
        label="Connection & Codecs"
        description="How StreamNook fetches the stream from Twitch, and how patient it is when a channel is slow to start."
      >
        <SettingsRow
          title="Video codecs"
          onReset={thenRun(resetFor(['streamlink.enhanced_codecs', true]), (n) =>
            reportCodecPreference(n.streamlink?.enhanced_codecs ?? true),
          )}
          description={
            IS_MOBILE
              ? 'Asks Twitch for AV1 and h265 (HEVC) versions of a stream alongside h264.'
              : 'Asks Twitch for AV1 and h265 (HEVC) versions of the stream alongside h264, which some channels offer at better quality for the same bandwidth.'
          }
          help={
            IS_MOBILE
              ? 'Some channels offer them at better quality for the same bandwidth. Turn this off if you see decode errors or a black picture on older hardware. The change applies the next time a stream loads, no restart needed.'
              : 'Turn this off if you see decode errors or a black picture on older hardware. The change applies the next time a stream loads, no restart needed.'
          }
          control={
            <Toggle
              enabled={streamlink.enhanced_codecs ?? true}
              onChange={() => {
                const next = !(streamlink.enhanced_codecs ?? true);
                updateSettings({
                  ...settings,
                  streamlink: { ...streamlink, enhanced_codecs: next },
                });
                // Re-probe + report so the change takes effect on the next resolve
                // without waiting for an app restart.
                reportCodecPreference(next);
              }}
            />
          }
        />

        <SettingsRow
          title={`Start timeout: ${streamlink.stream_timeout}s`}          onReset={resetFor(['streamlink.stream_timeout', 60])}
          description="How long StreamNook keeps trying to open a stream before giving up, which helps when a channel has only just gone live."
        >
          <input
            type="range"
            min="30"
            max="120"
            step="5"
            value={streamlink.stream_timeout}
            onChange={(e) =>
              updateSettings({
                ...settings,
                streamlink: { ...streamlink, stream_timeout: parseInt(e.target.value) },
              })
            }
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title={`Retry delay: ${streamlink.retry_streams}s`}
          onReset={resetFor(['streamlink.retry_streams', 3])}
          description="How long to wait between attempts while a stream has not started yet (0 means a single attempt)."
        >
          <input
            type="range"
            min="0"
            max="5"
            step="1"
            value={streamlink.retry_streams}
            onChange={(e) =>
              updateSettings({
                ...settings,
                streamlink: { ...streamlink, retry_streams: parseInt(e.target.value) },
              })
            }
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>
      </SettingsSection>

      {/* Desktop only: a phone has no wheel and no middle button, so every
          row here was a setting for hardware the phone does not have. */}
      {!IS_MOBILE && (
      <SettingsSection
        id="settings-section-mouse-controls"
        label="Mouse Controls"
        description="Drive the player one-handed with the mouse. The player controls apply to the main player and to each MultiNook tile."
      >
        <SettingsRow
          title="Click to pause"
          onReset={resetFor(['video_player.click_to_pause', false])}
          description="Click the video to pause or play it. Off, a click only leaves the chat box, so Space, M and the other player keys work."
          help="Double-click still goes full screen. A paused stream stops downloading however you pause it."
          control={
            <Toggle
              enabled={clickToPause}
              onChange={() => setVideoPlayer({ click_to_pause: !clickToPause })}
            />
          }
        />

        <SettingsRow
          title="Scroll volume"
          onReset={resetFor(['video_player.scroll_volume', true])}
          description="Scroll the wheel over the player to turn the stream up and down."
          help="Step is how far one wheel notch moves the volume."
          control={
            <Toggle
              enabled={scrollVolume}
              onChange={() => setVideoPlayer({ scroll_volume: !scrollVolume })}
            />
          }
        >
          {scrollVolume && (
            <SubControls>
              <SubControl
                title="Step"
                onReset={resetFor(['video_player.wheel_volume_step', 0.05])}
                control={
                  <InlineSlider
                    value={Math.round(wheelVolumeStep * 100)}
                    min={1}
                    max={25}
                    label={t('player-settings-wheel-notch')}
                    format={(v) => `${v}%`}
                    onChange={(v) => setVideoPlayer({ wheel_volume_step: v / 100 })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Scroll for About"
          onReset={resetFor(['video_player.scroll_about_reveal', true])}
          description={
            revealNeedsShift
              ? "Hold Shift and scroll down over the player to slide the channel's About panel up over the stream."
              : "Scroll down over the player to slide the channel's About panel up over the stream."
          }
          help={
            revealNeedsShift
              ? "Shift is needed because the plain wheel is set to volume. Turn Scroll volume off and a plain scroll down opens it instead."
              : "The About pill that appears when you hover the player always opens it too."
          }
          control={
            <Toggle
              enabled={scrollAboutReveal}
              onChange={() => setVideoPlayer({ scroll_about_reveal: !scrollAboutReveal })}
            />
          }
        />

        <SettingsRow
          title="Middle-click mute"
          onReset={resetFor(['video_player.middle_click_mute', true])}
          description="Click the scroll wheel over the player to mute or unmute."
          control={
            <Toggle
              enabled={middleClickMute}
              onChange={() => setVideoPlayer({ middle_click_mute: !middleClickMute })}
            />
          }
        />

        <SettingsRow
          title="Middle-click opens MultiNook"
          onReset={resetFor(['video_player.middle_click_multinook', true])}
          description="Click the scroll wheel on a stream in Home or the sidebar to open it in MultiNook."
          help="A stream you are already watching moves into the grid beside it."
          control={
            <Toggle
              enabled={middleClickMultiNook}
              onChange={() => setVideoPlayer({ middle_click_multinook: !middleClickMultiNook })}
            />
          }
        />
      </SettingsSection>
      )}

      <SettingsSection
        id="settings-section-video-player"
        label="Playback"
        description="How every stream starts; you can still change most of this from the player itself."
      >
        <SettingsRow
          title="Autoplay"
          onReset={resetFor(['video_player.autoplay', true])}
          description="A stream starts playing as soon as it opens, with no need to press play."
          control={
            <Toggle
              enabled={videoPlayer?.autoplay ?? true}
              onChange={() =>
                updateSettings({
                  ...settings,
                  video_player: { ...videoPlayer, autoplay: !(videoPlayer?.autoplay ?? true) },
                })
              }
            />
          }
        />

        {/* SN-247 / SN-302: every platform, live streams only. */}
        <SettingsRow
          title="When you unpause"
          onReset={resetFor(['video_player.unpause_behavior', 'resume'])}
          description="Where a paused live stream starts again. Where you paused picks up there; Jump to live goes straight to the live edge."
          help="Where you paused: a stream paused for about 30 seconds or more has moved on, so it jumps to live anyway. Jump to live: even a short pause comes back live, a little behind where you stopped. VODs always pick up where you paused."
          control={
            <SegmentedSelect
              value={videoPlayer?.unpause_behavior === 'live' ? 'live' : 'resume'}
              onChange={(v) => setVideoPlayer({ unpause_behavior: v })}
              options={[
                { value: 'resume', label: 'Where you paused' },
                { value: 'live', label: 'Jump to live' },
              ]}
            />
          }
        />

        {/* Windows only: Rust reads it at launch and turns off the webview's
            media key handling, which is what puts the player in Windows' media
            controls. */}
        {!IS_MOBILE && !IS_MAC && !IS_LINUX && (
          <SettingsRow
            title="Media keys"
            onReset={resetFor(['video_player.media_keys', true])}
            description="Your keyboard's play/pause key pauses and plays the stream. Turn it off to keep the media keys for your music player. A change applies after StreamNook restarts."
            help="Off, StreamNook also leaves the Windows media panel. Windows reads this when StreamNook starts, so closing to the tray does not apply it: restart from here, or quit from the tray and open StreamNook again."
            control={
              <Toggle
                enabled={mediaKeys}
                onChange={() => setVideoPlayer({ media_keys: !mediaKeys })}
              />
            }
          >
            {mediaKeysWaitForRestart && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-textSecondary">{t('player-settings-media-keys-pending')}</span>
                <button
                  type="button"
                  disabled={restarting}
                  onClick={() => {
                    setRestarting(true);
                    void restartApp('Media keys changed').catch(() => setRestarting(false));
                  }}
                  className={`${GLAZE_PILL} h-8 px-3.5 text-[12.5px] flex-shrink-0 disabled:opacity-60`}
                >
                  {restarting ? t('player-settings-restarting') : t('player-settings-restart-now')}
                </button>
              </div>
            )}
          </SettingsRow>
        )}

        {/* Phone-only: a desktop has nothing to leave the app INTO, and no
            picture-in-picture window to choose against. */}
        {IS_MOBILE && (
          <SettingsRow
            title="Picture-in-picture"
            onReset={resetFor(['video_player.pip_on_leave', true])}
            description="Leaving the app while a stream plays floats the video in a small window."
            help="Off, the stream goes straight to Background play, or pauses when that is off."
            control={
              <Toggle
                enabled={videoPlayer?.pip_on_leave !== false}
                onChange={() =>
                  updateSettings({
                    ...settings,
                    video_player: { ...videoPlayer, pip_on_leave: videoPlayer?.pip_on_leave === false },
                  })
                }
              />
            }
          />
        )}

        {IS_MOBILE && (
          <SettingsRow
            title="Background play"
            onReset={resetFor(['video_player.background_mode', 'audio'])}
            description={
              videoPlayer?.pip_on_leave === false
                ? (videoPlayer?.background_mode ?? 'pip') === 'audio'
                  ? 'Leave the app or lock the phone and the audio keeps going behind a media notification.'
                  : 'Leaving the app or locking the phone pauses the stream.'
                : (videoPlayer?.background_mode ?? 'pip') === 'audio'
                  ? 'Leaving the app floats the video in picture-in-picture. Close the window or lock the phone and the audio keeps going behind a media notification.'
                  : 'Leaving the app floats the video in picture-in-picture. Closing the window ends the stream; locking the phone pauses it.'
            }
            control={
              <Toggle
                // On = the audio outlives the floating window. Picture-in-picture
                // still comes first either way; this is only what happens after
                // it, or when the video cannot float at all.
                enabled={(videoPlayer?.background_mode ?? 'pip') === 'audio'}
                onChange={() =>
                  updateSettings({
                    ...settings,
                    video_player: {
                      ...videoPlayer,
                      background_mode:
                        (videoPlayer?.background_mode ?? 'pip') === 'audio' ? 'pip' : 'audio',
                    },
                  })
                }
              />
            }
          />
        )}

        {/* Phone-only: the landscape picture fills a long screen. A pinch on the
            video sets the same thing (zoomToFill.ts is its one writer). */}
        {IS_MOBILE && (
          <SettingsRow
            title="Zoom to fill"
            onReset={zoomToFill ? () => void writeZoomToFill(false) : undefined}
            description="On its side, the stream fills a long screen by trimming a little off the top and bottom. A pinch on the video switches it too."
            control={<Toggle enabled={zoomToFill} onChange={() => void writeZoomToFill(!zoomToFill)} />}
          >
            <FillPreview on={zoomToFill} />
          </SettingsRow>
        )}

        {/* Phone-only (SN-269): the landscape brightness and volume swipes. */}
        {IS_MOBILE && (
          <SettingsRow
            title="Brightness and volume swipes"
            onReset={resetFor(['video_player.swipe_dials', true])}
            description="On its side, swipe up or down on the left of the video for brightness, on the right for volume. Off keeps a swipe across the screen from changing either."
            control={
              <Toggle
                enabled={videoPlayer?.swipe_dials ?? true}
                onChange={() => setVideoPlayer({ swipe_dials: !(videoPlayer?.swipe_dials ?? true) })}
              />
            }
          />
        )}

        <SettingsRow
          title="Flip video horizontally"
          onReset={resetFor(['video_player.flip_video_horizontal', false])}
          description="Mirrors the stream picture left to right without flipping controls or overlays."
          control={
            <Toggle
              enabled={videoPlayer?.flip_video_horizontal ?? false}
              onChange={() =>
                setVideoPlayer({ flip_video_horizontal: !(videoPlayer?.flip_video_horizontal ?? false) })
              }
            />
          }
        />

        <SettingsRow
          title="Start quality"
          onReset={resetFor('quality')}
          description="Every stream opens at this quality, and you can change it anytime from the player controls. Auto steps down when your connection struggles, so the stream keeps playing, and back up when it recovers."
        >
          <Dropdown
            value={settings.quality}
            onChange={(v) => updateSettings({ ...settings, quality: v })}
            className="w-full"
            ariaLabel={t('player-settings-quality-aria')}
            options={[
              // The desktop offers Auto beside the fixed source; on the phones
              // "best" has always been their Auto.
              ...(IS_MOBILE
                ? [{ value: 'best', label: t('settings-opt-auto') }]
                : [
                    { value: 'auto', label: t('settings-opt-auto') },
                    { value: 'best', label: t('settings-opt-source') },
                  ]),
              { value: '1440p60', label: '1440p60' },
              { value: '1080p60', label: '1080p60' },
              { value: '720p60', label: '720p60' },
              { value: '480p30', label: '480p30' },
              { value: '360p30', label: '360p30' },
              { value: '160p30', label: '160p30' },
              { value: 'audio_only', label: t('settings-opt-audio-only') },
            ]}
          />
        </SettingsRow>

        <SettingsRow
          title="Start muted"
          onReset={resetFor(['video_player.muted', false])}
          description="Every stream opens silent until you unmute it."
          control={
            <Toggle
              enabled={videoPlayer?.muted ?? false}
              onChange={() =>
                updateSettings({
                  ...settings,
                  video_player: { ...videoPlayer, muted: !(videoPlayer?.muted ?? false) },
                })
              }
            />
          }
        />

        <SettingsRow
          title={`Start volume: ${Math.round((videoPlayer?.volume ?? 1.0) * 100)}%`}
          onReset={resetFor(['video_player.volume', 1])}
          description="The volume every stream opens at before you adjust it."
        >
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={videoPlayer?.volume ?? 1.0}
            onChange={(e) =>
              updateSettings({
                ...settings,
                video_player: { ...videoPlayer, volume: parseFloat(e.target.value) },
              })
            }
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title="Resume VODs"
          onReset={thenRun(resetFor(['video_player.resume_vod_playback', true]), refreshContinueWatching)}
          // The phones have no Continue Watching row, so their words leave it out.
          description={
            IS_MOBILE
              ? 'Reopening a past broadcast picks up where you left off.'
              : 'Reopening a past broadcast picks up where you left off, and Home keeps a Continue Watching row.'
          }
          help={
            IS_MOBILE
              ? "Off starts every VOD from the beginning. Only past broadcasts you open yourself are remembered, never a live stream you were watching. Device sync keeps your place in each VOD the same on every StreamNook you sign in to, and saves it to your Twitch account for Twitch's own apps."
              : "Off starts every VOD from the beginning and hides the Continue Watching row; positions are still remembered for the video cards. Live streams adds the streams you left partway through to the row, each opening its recording where you left; a stream you watched to the end or only flipped past for a couple of minutes stays off. Device sync keeps your Continue Watching row and your place in each VOD the same on every StreamNook you sign in to, and saves your place to your Twitch account for Twitch's own apps."
          }
          control={
            <Toggle
              enabled={resumeVodPlayback}
              onChange={() => {
                setVideoPlayer({ resume_vod_playback: !resumeVodPlayback });
                // The row is gated on this setting, and Home is mounted behind
                // this dialog, so ask Rust to rebuild it rather than waiting
                // for a remount.
                refreshContinueWatching();
              }}
            />
          }
        >
          {resumeVodPlayback && (
            <SubControls>
              <SubControl
                title="Device sync"
                onReset={thenRun(resetFor(['video_player.sync_vod_progress', true]), refreshContinueWatching)}
                control={
                  <Toggle
                    enabled={syncVodProgress}
                    onChange={() => {
                      setVideoPlayer({ sync_vod_progress: !syncVodProgress });
                      // Turning it on pulls the positions saved elsewhere into
                      // the row behind this dialog straight away.
                      refreshContinueWatching();
                    }}
                  />
                }
              />
              {/* Desktop only: the phones draw no Continue Watching row. */}
              {!IS_MOBILE && (
                <SubControl
                  title="Live streams"
                  onReset={
                    continueWatchingLive
                      ? thenRun(resetFor(['video_player.continue_watching_live', false]), refreshContinueWatching)
                      : undefined
                  }
                  control={
                    <Toggle
                      enabled={continueWatchingLive}
                      onChange={() => {
                        setVideoPlayer({ continue_watching_live: !continueWatchingLive });
                        refreshContinueWatching();
                      }}
                    />
                  }
                />
              )}
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        id="settings-section-latency"
        label="Latency & Buffering"
        description="How close to live the player rides, and how much it keeps loaded ahead."
      >
        <SettingsRow
          // The phone carries the value in the title, as the iPhone does.
          title={IS_MOBILE ? `Target latency: ${targetLatencyLabel}` : 'Target latency'}
          onReset={resetFor('video_player.ll_target_latency')}
          description={
            IS_MOBILE
              ? 'How far behind the live edge the player rides; lower is closer to live. Auto picks a gap per channel.'
              : 'How close to live the player stays: how far behind the live edge it rides; lower is closer to live. Auto picks a gap that suits each channel (reopen the stream to apply).'
          }
          help={t(IS_MOBILE ? 'player-settings-latency-help-mobile' : 'player-settings-latency-help', {
            ll: AUTO_GAP.ll.toFixed(1),
            promotion: AUTO_GAP.promotion.toFixed(1),
            plain: AUTO_GAP.plain.toFixed(1),
          })}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              min="1"
              max="10"
              step="0.1"
              value={videoPlayer?.ll_target_latency ?? AUTO_GAP.ll}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  video_player: { ...videoPlayer, ll_target_latency: parseFloat(e.target.value) },
                })
              }
              className="w-full accent-accent cursor-pointer"
            />
            {!IS_MOBILE && (
              <span className="text-[12px] font-medium text-textPrimary tabular-nums flex-shrink-0">
                {targetLatencyLabel}
              </span>
            )}
          </div>
        </SettingsRow>

        <SettingsRow
          title="Low latency"
          onReset={resetFor(['video_player.experimental_low_latency', true])}
          description="Rides as close to live as the Twitch site on channels that support it. On by default."
          help="Off falls back to the wider whole-segment path. If a stream stutters or refuses to play, turn this off first."
          control={
            <Toggle
              enabled={videoPlayer?.experimental_low_latency ?? true}
              onChange={() => {
                const next = !(videoPlayer?.experimental_low_latency ?? true);
                updateSettings({
                  ...settings,
                  video_player: { ...videoPlayer, experimental_low_latency: next },
                });
              }}
            />
          }
        />

        {!IS_MOBILE && (
          <SettingsRow
            title="Stream-bar latency pill"
            onReset={resetFor(['video_player.show_stream_bar_latency', true])}
            description="Shows live latency right next to the LIVE button on the player bar. Click to jump live, or Shift+click / right-click to toggle stats."
            control={
              <Toggle
                enabled={videoPlayer?.show_stream_bar_latency ?? true}
                onChange={() => {
                  const next = !(videoPlayer?.show_stream_bar_latency ?? true);
                  updateSettings({
                    ...settings,
                    video_player: { ...videoPlayer, show_stream_bar_latency: next },
                  });
                }}
              />
            }
          />
        )}

        <SettingsRow
          title={`Buffer: ${videoPlayer?.max_buffer_length ?? 120}s`}
          onReset={resetFor(['video_player.max_buffer_length', 120])}
          description="How much video the player keeps loaded ahead of playback; more is steadier on a shaky connection but adds delay."
        >
          <input
            type="range"
            min="3"
            max="300"
            step="1"
            value={videoPlayer?.max_buffer_length ?? 120}
            onChange={(e) =>
              updateSettings({
                ...settings,
                video_player: {
                  ...videoPlayer,
                  max_buffer_length: parseInt(e.target.value),
                },
              })
            }
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>
      </SettingsSection>

      {/* Desktop only: every row here shapes the desktop window or the
          desktop player's picture. */}
      {!IS_MOBILE && (
      <SettingsSection
        label="Picture"
        description="The window shape and what surrounds the video."
      >
        {/* Desktop only: it constrains WINDOW RESIZE, and there is no resizable
            window here. The phone's player band is a fixed 16:9 already. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="16:9 window"
            onReset={resetFor(['video_player.lock_aspect_ratio', true])}
            description="Keeps the window at 16:9: resizing snaps to the video's shape, so you never see black bars around the picture."
            control={
              <Toggle
                enabled={videoPlayer?.lock_aspect_ratio ?? true}
                onChange={() =>
                  updateSettings({
                    ...settings,
                    video_player: { ...videoPlayer, lock_aspect_ratio: !(videoPlayer?.lock_aspect_ratio ?? true) },
                  })
                }
              />
            }
          />
        )}

        {/* Desktop only: `cinema_mode` is read solely by VideoPlayer.tsx, which
            the phone shell never renders, so the toggle did nothing here. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Cinema mode"
            onReset={resetFor(['video_player.cinema_mode', false])}
            description="Use solid black letterbox bars. When off, the bars match your theme color so the video appears to float."
            control={
              <Toggle
                enabled={videoPlayer?.cinema_mode ?? false}
                onChange={() =>
                  updateSettings({
                    ...settings,
                    video_player: { ...videoPlayer, cinema_mode: !(videoPlayer?.cinema_mode ?? false) },
                  })
                }
              />
            }
          />
        )}

        {/* Desktop only: the phone has no title bar to hide. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Title bar auto-hide"
            onReset={resetFor(['video_player.hide_title_bar_while_watching', false])}
            description="Slides away while a stream plays, so the picture fills the window; move the mouse to the top edge to bring it back."
            control={
              <Toggle
                enabled={videoPlayer?.hide_title_bar_while_watching ?? false}
                onChange={() =>
                  updateSettings({
                    ...settings,
                    video_player: {
                      ...videoPlayer,
                      hide_title_bar_while_watching: !(videoPlayer?.hide_title_bar_while_watching ?? false),
                    },
                  })
                }
              />
            }
          >
            <TitleBarTuckPreview />
          </SettingsRow>
        )}

        {/* Desktop only (SN-901): keep stream info and bottom player bar visible without hovering. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Always show stream info"
            onReset={resetFor(['video_player.always_show_stream_info', false])}
            description="Keeps the stream title, tags, action buttons, and bottom player bar visible without hovering the video."
            control={
              <Toggle
                enabled={videoPlayer?.always_show_stream_info ?? false}
                onChange={() =>
                  setVideoPlayer({
                    always_show_stream_info: !(videoPlayer?.always_show_stream_info ?? false),
                  })
                }
              />
            }
          />
        )}

        {/* The phone's player does not sample the picture (per-frame readback
            is the one cost a compositing-bound phone cannot afford), so the
            switch would change nothing there. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Ambient glow"
            onReset={resetFor(['media_glow', true])}
            description="The player glows with the stream, picking up the color of whatever is on screen, so a neon game and a talk show don't look the same."
            control={
              <Toggle
                enabled={settings.media_glow !== false}
                onChange={() => updateSettings({ ...settings, media_glow: settings.media_glow === false })}
              />
            }
          />
        )}
      </SettingsSection>
      )}

      {!IS_MOBILE && AUDIO_GRAPH_SUPPORTED && (
      <SettingsSection
        id="settings-section-audio-boost"
        label="Audio Boost"
        description={t('player-settings-audio-boost-desc')}
      >
        <SettingsRow
          title="Volume leveling"
          onReset={resetFor(['video_player.audio_boost.enabled', DEFAULT_AUDIO_BOOST.enabled])}
          description="Evens out the stream's loudness and lifts it, on top of the normal volume slider."
          help="The audio runs through a compressor and then a boost stage. Boost is how much louder the stream gets after compression; 100% is no extra boost. Compressor shapes exactly how it responds; hover a label for what each control does. The defaults give a clean, balanced lift."
          control={
            <Toggle
              enabled={audioBoost.enabled}
              onChange={() => setAudioBoost({ enabled: !audioBoost.enabled })}
            />
          }
        >
          {audioBoost.enabled && (
            <SubControls>
              <SubControl
                title="Boost"
                onReset={resetFor(['video_player.audio_boost.gain', DEFAULT_AUDIO_BOOST.gain])}
                stacked
                control={
                  <div className="flex justify-center pt-1">
                    <Fader
                      label={boostFaders[0].label}
                      display={boostFaders[0].display}
                      value={boostFaders[0].value}
                      min={boostFaders[0].min}
                      max={boostFaders[0].max}
                      step={boostFaders[0].step}
                      onChange={(v) => setAudioBoost(boostFaders[0].apply(v))}
                    />
                  </div>
                }
              />
              <SubControl
                title="Compressor"
                onReset={resetFor(
                  ...(['threshold', 'knee', 'ratio', 'attack', 'release'] as const).map(
                    (k) => [`video_player.audio_boost.${k}`, DEFAULT_AUDIO_BOOST[k]] as const,
                  ),
                )}
                stacked
                control={
                  <details className="group">
                    <summary className="cursor-pointer text-sm font-medium text-textSecondary hover:text-textPrimary transition-colors flex items-center gap-2">
                      <span className="transform transition-transform group-open:rotate-90">▶</span>
                      {t('player-settings-show-advanced')}
                    </summary>
                    <div className="mt-5 flex flex-wrap items-end justify-center gap-x-6 gap-y-6">
                      {boostFaders.slice(1).map((d) => (
                        <Fader
                          key={d.key}
                          label={d.label}
                          display={d.display}
                          value={d.value}
                          min={d.min}
                          max={d.max}
                          step={d.step}
                          hint={d.hint}
                          onChange={(v) => setAudioBoost(d.apply(v))}
                        />
                      ))}
                    </div>
                  </details>
                }
              />
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>
      )}

      {AUDIO_GRAPH_SUPPORTED && (
      <SettingsSection
        id="settings-section-song-id"
        label="Song Identification"
        description={t('player-settings-song-id-desc')}
      >
        <SettingsRow
          title="Your songs"
          description="Every song you identified, newest first, with its links and where you heard it."
          control={
            <button type="button" onClick={() => openSongs()} className={`${GLAZE_PILL} h-8 px-3.5 text-[12.5px]`}>
              {t('common-open')}
            </button>
          }
        />

        <SettingsRow
          title={`Listen time: ${songId.capture_seconds}s`}
          onReset={resetFor(['video_player.song_id.capture_seconds', DEFAULT_SONG_ID.capture_seconds])}
          description="How many seconds of audio to fingerprint; longer matches more reliably over talking or noise, but the result takes a little longer to appear."
        >
          <input
            type="range"
            min="3"
            max="20"
            step="1"
            value={songId.capture_seconds}
            onChange={(e) => setSongId({ capture_seconds: parseInt(e.target.value, 10) })}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title={`Retries: ${songId.retries}`}
          onReset={resetFor(['video_player.song_id.retries', DEFAULT_SONG_ID.retries])}
          description="If the first listen matches nothing, StreamNook listens again this many times."
          help="Each retry listens to a fresh window, so an ad break or quiet moment gets another shot."
        >
          <input
            type="range"
            min="0"
            max="3"
            step="1"
            value={songId.retries}
            onChange={(e) => setSongId({ retries: parseInt(e.target.value, 10) })}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>
      </SettingsSection>
      )}

      {/* Phone-only: the phones have no Interface page, so the one Languages
          setting the desktop draws under Interface > Discover lives here. */}
      {IS_MOBILE && (
        <SettingsSection label="Discover" description="What Discover and Kick browse show you.">
          <SettingsRow
            title="Languages"
            description="Streams in Discover and Kick browse. Your device language until you pick some."
            onReset={resetFor(['discovery_languages', []])}
            control={
              <GlassMultiSelect
                values={settings.discovery_languages ?? []}
                onChange={(picked) => {
                  const current = useAppStore.getState().settings;
                  const next = nextDiscoveryLanguages(current.discovery_languages ?? [], picked);
                  void updateSettings({ ...current, discovery_languages: next }).then(() =>
                    useAppStore.getState().loadRecommendedStreams(),
                  );
                }}
                options={discoveryLanguageOptions(t)}
                emptyLabel={t(DEVICE_LANGUAGE_LABEL_KEY)}
              />
            }
          />
        </SettingsSection>
      )}
    </div>
  );
};

export default PlayerSettings;
