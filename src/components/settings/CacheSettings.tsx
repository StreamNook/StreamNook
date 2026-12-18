import { useState } from 'react';
import { useAppStore } from '../../stores/AppStore';
// Shared panel: both shells render it, so a platform branch here is legitimate.
import { IS_MOBILE } from '../../utils/platform';
import { SettingsSection, SettingsRow } from './_primitives';
import { Toggle } from '../ui/Toggle';
import EmotePrefetchSection from './EmotePrefetchSection';
import { useSettingReset } from './settingReset';

import { Logger } from '../../utils/logger';
import { useT } from '../../i18n';
import { Rich } from '../../i18n/Rich';
const CacheSettings = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const resetFor = useSettingReset();
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  return (
    <div className={IS_MOBILE ? 'space-y-6' : 'space-y-8'}>
      <SettingsSection
        label="Cache"
        description="Keeps emotes, badges, and channel details on disk so chat loads without fetching them again. Come here to check how much is stored or start fresh."
      >
        <SettingsRow
          title="Disk cache"
          onReset={resetFor(['cache.enabled', true])}
          description={
            IS_MOBILE
              ? 'Keeps emotes and badges on this phone so channels load near instantly.'
              : 'Loads emotes and badges from disk: a copy is stored on this device after the first download so later channel loads are near instant. Off means every launch fetches them again.'
          }
          help={
            IS_MOBILE
              ? 'A copy is stored after the first download; off fetches them again on every launch. Uses a little disk space in the app data folder and nothing else. Turning it off does not delete what is already stored; use Clear cache below for that.'
              : 'Uses a little disk space in the app data folder and nothing else. Turning it off does not delete what is already stored; use Clear cache below for that.'
          }
          control={
            <Toggle
              enabled={settings.cache?.enabled ?? true}
              onChange={() =>
                updateSettings({
                  ...settings,
                  cache: { ...settings.cache, enabled: !(settings.cache?.enabled ?? true) },
                })
              }
            />
          }
        />

        <SettingsRow
          title="Refresh after"
          shownTitle={t('cache-settings-refresh-after', { count: settings.cache?.expiry_days ?? 7 })}
          onReset={resetFor(['cache.expiry_days', 7])}
          description="Anything older than this is fetched again the next time it is needed, so new emotes and badge art show up on their own."
          help="1 to 30 days, 7 by default. A shorter window keeps you current at the cost of more downloads; a longer one saves bandwidth."
        >
          <input
            type="range"
            min="1"
            max="30"
            step="1"
            value={settings.cache?.expiry_days ?? 7}
            onChange={(e) =>
              updateSettings({
                ...settings,
                cache: { ...settings.cache, expiry_days: parseInt(e.target.value) },
              })
            }
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title="Storage"
          description={
            IS_MOBILE
              ? 'View cache info shows a count of what is on disk, and Clear cache deletes every stored emote and badge so they download fresh.'
              : 'View cache info shows a count of what is on disk, Open folder reveals the files, and Clear cache deletes every stored emote and badge so they download fresh.'
          }
          help="Clearing is safe and does not touch your settings or login. Chat will feel slower for the first visit to each channel while the cache refills."
        >
          <div className={IS_MOBILE ? 'flex flex-col gap-2' : 'flex gap-2'}>
            <button
              onClick={async () => {
                try {
                  const { invoke } = await import('@tauri-apps/api/core');
                  // The real cache (emotes/badges/cosmetics + the AFK prefetch) lives
                  // in the UNIVERSAL cache. The legacy get_cache_statistics only counts
                  // loose files in the cache root and misses cache/universal entirely.
                  const stats = (await invoke('get_universal_cache_statistics')) as {
                    total_entries: number;
                    entries_by_type: Record<string, number>;
                    cache_dir: string;
                  };
                  const parts = Object.entries(stats.entries_by_type || {})
                    .filter(([, n]) => n > 0)
                    .map(([kind, n]) => `${n} ${kind}`);
                  Logger.debug('[Cache] Universal cache dir:', stats.cache_dir);
                  // Inline, not a toast: ToastManager drops everything on mobile
                  // that is not an error or carrying an action.
                  setCacheInfo(parts.length ? parts.join(', ') : t('cache-settings-empty'));
                } catch (error) {
                  Logger.error('Failed to get cache stats:', error);
                  setCacheInfo(null);
                  useAppStore.getState().addToast(t('cache-settings-stats-failed', { error: String(error) }), 'error');
                }
              }}
              className={
                IS_MOBILE
                  ? 'glass-button sn-touch w-full text-[13.5px] font-semibold text-textPrimary'
                  : 'px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded transition-all'
              }
            >
              {t('cache-settings-view-info')}
            </button>
            {/* Desktop only: this hands the path to the OS file manager. The
                cache lives in app-private storage on Android, where there is
                nothing for the user to open it with. */}
            {!IS_MOBILE && (
              <button
                onClick={async () => {
                  try {
                    const { invoke } = await import('@tauri-apps/api/core');
                    await invoke('open_universal_cache_folder');
                  } catch (error) {
                    Logger.error('Failed to open cache folder:', error);
                    useAppStore.getState().addToast(t('cache-settings-open-failed', { error: String(error) }), 'error');
                  }
                }}
                className="px-4 py-2 bg-secondary hover:bg-surface-hover text-textPrimary text-sm font-medium rounded transition-all"
              >
                {t('cache-settings-open-folder')}
              </button>
            )}
            <button
              onClick={async () => {
                try {
                  const { invoke } = await import('@tauri-apps/api/core');
                  await invoke('clear_cache'); // legacy cache root
                  await invoke('clear_all_universal_cache'); // emotes/badges/cosmetics + prefetch

                  // Wiping the disk is only half of it. Every window keeps
                  // id -> local file maps for emotes, badges and cosmetics, and
                  // those entries outlive the files: a deleted path renders
                  // BROKEN until the app restarts. Rust announces the wipe
                  // (`asset-cache://cleared`) and every window drops its maps;
                  // this also drops Rust's in-memory emote sets.
                  const { clearEmoteCache } = await import('../../services/emoteService');
                  await clearEmoteCache();

                  setCacheInfo(t('cache-settings-empty'));
                  const { addToast } = useAppStore.getState();
                  addToast(t('cache-settings-cleared'), 'success');
                } catch (error) {
                  Logger.error('Failed to clear cache:', error);
                  const { addToast } = useAppStore.getState();
                  addToast(t('cache-settings-clear-failed', { error: String(error) }), 'error');
                }
              }}
              className={
                IS_MOBILE
                  ? 'glass-button sn-touch w-full text-[13.5px] font-semibold text-error'
                  : 'px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded transition-all'
              }
            >
              {t('cache-settings-clear')}
            </button>
          </div>
          {cacheInfo && (
            <div className="mt-2 text-[13px] text-textSecondary">
              <Rich
                id="cache-settings-currently-cached"
                args={{ info: cacheInfo }}
                tags={{ info: (c) => <span className="text-textPrimary">{c}</span> }}
              />
            </div>
          )}
        </SettingsRow>
      </SettingsSection>

      <EmotePrefetchSection />
    </div>
  );
};

export default CacheSettings;
