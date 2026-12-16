import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { DownloadCloud, Check, Loader2, Square, RefreshCw } from 'lucide-react';
import { SettingsSection, SettingsRow } from './_primitives';
import { inlineEmoteTier } from '../../services/emoteService';
import { useT } from '../../i18n';
import { Logger } from '../../utils/logger';
import { IS_MOBILE } from '../../utils/platform';

// Mirrors the Rust PrefetchProgress (serde serializes the snake_case fields as-is).
interface PrefetchProgress {
  phase: 'idle' | 'scanning' | 'planned' | 'downloading' | 'complete' | 'cancelled';
  channels_total: number;
  channels_done: number;
  current_channel: string | null;
  total_emotes: number;
  already_cached: number;
  to_download: number;
  downloaded: number;
  failed: number;
  estimated_bytes: number;
  seventv_unavailable: boolean;
  warning: string | null;
}

function formatSize(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb < 1 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb.toFixed(1)} MB`;
}

const EmotePrefetchSection = () => {
  const t = useT();
  const [progress, setProgress] = useState<PrefetchProgress | null>(null);

  // Re-sync to any running job + listen for live updates while this tab is open.
  useEffect(() => {
    let mounted = true;
    let unlistenProgress: (() => void) | undefined;
    let unlistenComplete: (() => void) | undefined;
    (async () => {
      try {
        const status = await invoke<PrefetchProgress>('emote_prefetch_status');
        if (mounted) setProgress(status);
      } catch (e) {
        Logger.warn('[EmotePrefetch] status failed:', e);
      }
      const uProgress = await listen<PrefetchProgress>('emote-prefetch-progress', (e) => {
        if (mounted) setProgress(e.payload);
      });
      if (!mounted) {
        uProgress();
        return;
      }
      unlistenProgress = uProgress;
      const uComplete = await listen<PrefetchProgress>('emote-prefetch-complete', (e) => {
        if (mounted) setProgress(e.payload);
      });
      if (!mounted) {
        uComplete();
        return;
      }
      unlistenComplete = uComplete;
    })();
    return () => {
      mounted = false;
      if (unlistenProgress) unlistenProgress();
      if (unlistenComplete) unlistenComplete();
    };
  }, []);

  const scan = async () => {
    try { await invoke('emote_prefetch_plan', { tier: inlineEmoteTier() }); } catch (e) { Logger.warn('[EmotePrefetch] scan failed:', e); }
  };
  const startDownload = async () => {
    try { await invoke('emote_prefetch_start'); } catch (e) { Logger.warn('[EmotePrefetch] start failed:', e); }
  };
  const stop = async () => {
    try { await invoke('emote_prefetch_stop'); } catch (e) { Logger.warn('[EmotePrefetch] stop failed:', e); }
  };

  const phase = progress?.phase ?? 'idle';
  const scanPct = progress && progress.channels_total > 0
    ? Math.round((progress.channels_done / progress.channels_total) * 100)
    : 0;
  const dlPct = progress && progress.to_download > 0
    ? Math.min(100, Math.round(((progress.downloaded + progress.failed) / progress.to_download) * 100))
    : 0;
  const finishedWithErrors =
    phase === 'complete' && !!progress && progress.failed > 0 && (progress.downloaded === 0 || progress.failed > progress.downloaded);

  // The phone's action buttons run the row's width.
  const primaryBtn = `px-4 py-2 rounded-lg bg-accent/15 text-accent text-sm font-semibold hover:bg-accent/25 transition-all flex items-center justify-center gap-2${IS_MOBILE ? ' w-full' : ''}`;
  const ghostBtn = 'px-3 py-2 rounded-lg glass-button text-textSecondary hover:text-textPrimary text-sm transition-all flex items-center justify-center gap-2';

  return (
    <SettingsSection
      label="Preload Emotes"
      description="Download every emote from the channels you follow ahead of time, so the emote menu opens instantly in any of their chats."
    >
      <SettingsRow
        title="Followed channels"
        description="Scan your follows to see how many emotes are missing and how much space they need, then download them in the background while you do something else."
        help="1. Scan follows. 2. Check the count and size. 3. Download. Shared emotes are stored once and anything already cached is skipped, so a rerun only fetches what is new. Best started when you are away from your desk."
      >
        {progress?.warning && (
          <div className="mb-3 flex items-start gap-2 text-[12px] text-amber-400/90 bg-amber-400/10 rounded-lg px-3 py-2">
            <span aria-hidden>⚠</span>
            <span>{progress.warning}</span>
          </div>
        )}
        {phase === 'idle' && (
          <button onClick={scan} className={primaryBtn}>
            <RefreshCw size={15} /> {t('emote-prefetch-scan')}
          </button>
        )}

        {phase === 'scanning' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[13px] text-textPrimary">
              <Loader2 size={14} className="animate-spin text-accent" /> {t('emote-prefetch-scanning')}
            </div>
            <div className="h-1.5 bg-surface rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${scanPct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-textSecondary tabular-nums">
              <span>{t('emote-prefetch-channels-progress', { done: progress?.channels_done ?? 0, total: progress?.channels_total ?? 0 })}</span>
              <span>{t('emote-prefetch-emotes-found', { count: progress?.total_emotes ?? 0 })}</span>
            </div>
          </div>
        )}

        {phase === 'planned' && progress && (
          <div className="flex flex-col gap-3">
            {progress.to_download === 0 ? (
              <div className="flex items-center gap-2 text-[13px] text-textPrimary">
                <Check size={15} className="text-emerald-400" />
                {t('emote-prefetch-all-cached', { emotes: progress.total_emotes, channels: progress.channels_total })}
              </div>
            ) : (
              <p className="text-[12px] text-textSecondary leading-relaxed">
                {t('emote-prefetch-plan', {
                  count: progress.to_download,
                  size: formatSize(progress.estimated_bytes),
                  channels: progress.channels_total,
                  cached: progress.already_cached,
                })}
              </p>
            )}
            <div className="flex gap-2">
              {progress.to_download > 0 && (
                <button onClick={startDownload} className={primaryBtn}>
                  <DownloadCloud size={15} /> {t('emote-prefetch-download', { count: progress.to_download })}
                </button>
              )}
              <button onClick={scan} className={ghostBtn}><RefreshCw size={14} /> {t('emote-prefetch-rescan')}</button>
            </div>
          </div>
        )}

        {phase === 'downloading' && progress && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[13px] text-textPrimary">
              <Loader2 size={14} className="animate-spin text-accent" /> {t('emote-prefetch-downloading')}
            </div>
            <div className="h-1.5 bg-surface rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${dlPct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-textSecondary tabular-nums">
              <span>{progress.downloaded} / {progress.to_download}</span>
              <span>{progress.failed > 0 ? `${t('emote-prefetch-failed', { count: progress.failed })} · ` : ''}{dlPct}%</span>
            </div>
            <button onClick={stop} className={`${ghostBtn} mt-1 self-start`}><Square size={13} /> {t('emote-prefetch-stop')}</button>
          </div>
        )}

        {(phase === 'complete' || phase === 'cancelled') && progress && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[13px] text-textPrimary">
              {phase === 'complete'
                ? finishedWithErrors
                  ? <span aria-hidden className="text-amber-400">⚠</span>
                  : <Check size={15} className="text-emerald-400" />
                : <Square size={14} className="text-textSecondary" />}
              {phase === 'complete'
                ? (finishedWithErrors ? t('emote-prefetch-finished-errors') : t('emote-prefetch-complete'))
                : t('emote-prefetch-stopped')}
              {' '}{[
                t('emote-prefetch-result-downloaded', { count: progress.downloaded }),
                progress.already_cached > 0 ? t('emote-prefetch-result-cached', { count: progress.already_cached }) : null,
                progress.failed > 0 ? t('emote-prefetch-failed', { count: progress.failed }) : null,
              ].filter(Boolean).join(' · ')}
            </div>
            <button onClick={scan} className={`${ghostBtn} self-start`}><RefreshCw size={14} /> {t('emote-prefetch-scan-again')}</button>
          </div>
        )}
      </SettingsRow>
    </SettingsSection>
  );
};

export default EmotePrefetchSection;
