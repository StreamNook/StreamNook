/**
 * Mobile Stream Queue bottom sheet and compact header trigger button.
 * Mounted once at root in MobileApp and opened from Following/Browse headers or QualitySheet.
 */
import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowsClockwise,
  Play,
  Queue,
  Trash,
} from 'phosphor-react';
import type { QueuedStream } from '../../types';
import type { ProviderId } from '../../types/providers';
import {
  isMobilePlayableQueueProvider,
  queuedStreamKey,
  useStreamQueueStore,
} from '../../stores/streamQueueStore';
import { fitCount } from '../../utils/fitNumber';
import { ProviderLogo } from '../../components/ProviderLogo';
import { MobileSheet } from './MobileSheet';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

export const StreamQueueTitleButton: React.FC = () => {
  const t = useT();
  const count = useStreamQueueStore((s) => s.items.length);
  const setOpen = useStreamQueueStore((s) => s.setOpen);
  const lit = count > 0;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={lit ? t('stream-queue-sheet-button-queued', { count }) : t('stream-queue-sheet-title')}
      className={`chrome-glaze chrome-glaze--control flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 transition-[padding] duration-200 ${
        lit ? 'px-3.5 text-textPrimary' : 'text-textSecondary'
      } active:text-textPrimary`}
    >
      <Queue size={20} weight={lit ? 'fill' : 'regular'} />
      {lit && <span className="text-[15px] font-semibold leading-none tabular-nums">{fitCount(count)}</span>}
    </button>
  );
};

interface MobileToggleRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

const MobileToggleRow: React.FC<MobileToggleRowProps> = ({ label, checked, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className="sn-touch flex w-full items-center justify-between gap-3 px-2 text-left text-[14px] text-textPrimary active:opacity-70"
  >
    <span>{label}</span>
    <span
      aria-hidden="true"
      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-accent' : 'bg-textPrimary/25'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const StreamQueueSheet: React.FC = () => {
  const t = useT();
  const fmt = useFormat();
  const isOpen = useStreamQueueStore((s) => s.isOpen);
  const items = useStreamQueueStore((s) => s.items);
  const advanceOnOffline = useStreamQueueStore((s) => s.advance_on_offline);
  const advanceOnCategoryChange = useStreamQueueStore((s) => s.advance_on_category_change);
  const skipOffline = useStreamQueueStore((s) => s.skip_offline);
  const statusByKey = useStreamQueueStore((s) => s.statusByKey);
  const loadingStatus = useStreamQueueStore((s) => s.loadingStatus);
  const setOpen = useStreamQueueStore((s) => s.setOpen);
  const refreshStatus = useStreamQueueStore((s) => s.refreshStatus);
  const playNow = useStreamQueueStore((s) => s.playNow);
  const moveItem = useStreamQueueStore((s) => s.moveItem);
  const remove = useStreamQueueStore((s) => s.remove);
  const clear = useStreamQueueStore((s) => s.clear);
  const setOptions = useStreamQueueStore((s) => s.setOptions);

  const handlePlayNow = (item: QueuedStream) => {
    if (!isMobilePlayableQueueProvider(item.provider)) return;
    void playNow(item);
  };

  return (
    <MobileSheet
      open={isOpen}
      onClose={() => setOpen(false)}
      title={t('stream-queue-sheet-title')}
      maxHeightFraction={0.78}
      titleRight={
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void refreshStatus()}
            aria-label={t('stream-queue-sheet-refresh')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-textSecondary active:opacity-70"
          >
            <ArrowsClockwise size={18} className={loadingStatus ? 'animate-spin' : ''} />
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => void clear()}
              className="px-2 py-1 text-[13px] font-semibold sn-error-text active:opacity-70"
            >
              {t('common-clear')}
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <Queue size={30} className="mb-2 text-textMuted/70" />
            <p className="text-[15px] font-semibold text-textPrimary">{t('stream-queue-sheet-empty')}</p>
            <p className="mt-1 text-[13px] text-textMuted">{t('stream-queue-sheet-empty-hint')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {items.map((item, index) => {
              const key = queuedStreamKey(item);
              const status = statusByKey[key.toLowerCase()];
              const mobilePlayable = isMobilePlayableQueueProvider(item.provider);
              const displayName = status?.userName || item.userName || item.login;
              const avatar = status?.profileImageUrl || item.profileImageUrl;
              const isLive = mobilePlayable && status?.isLive === true;
              const knownOffline = mobilePlayable && status !== undefined && !status.isLive;
              const provider = (item.provider || 'twitch') as ProviderId;

              return (
                <div
                  key={key}
                  className="flex items-center gap-2.5 rounded-xl bg-textPrimary/[0.04] px-2.5 py-2"
                >
                  <div className="relative h-9 w-9 shrink-0">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={displayName}
                        className="h-9 w-9 rounded-full object-cover bg-textPrimary/[0.06]"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-textPrimary/[0.08] text-xs font-semibold text-textSecondary uppercase">
                        {displayName.slice(0, 1)}
                      </div>
                    )}
                    {mobilePlayable && (
                      <span
                        aria-hidden="true"
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-tertiary ${
                          isLive
                            ? 'bg-emerald-400'
                            : knownOffline
                              ? 'bg-zinc-500'
                              : 'bg-zinc-600/70'
                        }`}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {provider !== 'twitch' && (
                        <span className="inline-flex shrink-0 items-center">
                          <ProviderLogo provider={provider} size={12} />
                        </span>
                      )}
                      <span className="truncate text-[14px] font-semibold text-textPrimary">{displayName}</span>
                      {isLive && typeof status?.viewerCount === 'number' && (
                        <span className="shrink-0 text-[12px] text-textMuted tabular-nums">
                          {fmt.number(status.viewerCount)}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[12px] text-textMuted">
                      {!mobilePlayable
                        ? t('stream-queue-sheet-desktop-only')
                        : isLive
                          ? status?.gameName || t('stream-queue-sheet-live-now')
                          : knownOffline
                            ? t('stream-queue-sheet-offline')
                            : loadingStatus
                              ? t('stream-queue-sheet-checking')
                              : t('stream-queue-sheet-queued')}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      disabled={!mobilePlayable}
                      onClick={() => handlePlayNow(item)}
                      aria-label={
                        mobilePlayable
                          ? t('stream-queue-sheet-play-now', { name: displayName })
                          : t('stream-queue-sheet-name-desktop-only', { name: displayName })
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-accent disabled:opacity-30 disabled:pointer-events-none active:opacity-70"
                    >
                      <Play size={16} weight="fill" />
                    </button>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => void moveItem(index, -1)}
                      aria-label={t('stream-queue-sheet-move-up', { name: displayName })}
                      className="flex h-9 w-8 items-center justify-center rounded-lg text-textSecondary disabled:opacity-30 disabled:pointer-events-none active:opacity-70"
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={index === items.length - 1}
                      onClick={() => void moveItem(index, 1)}
                      aria-label={t('stream-queue-sheet-move-down', { name: displayName })}
                      className="flex h-9 w-8 items-center justify-center rounded-lg text-textSecondary disabled:opacity-30 disabled:pointer-events-none active:opacity-70"
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item.provider, item.login, item.userId)}
                      aria-label={t('stream-queue-sheet-remove', { name: displayName })}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-textMuted active:text-error"
                    >
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="border-t border-borderSubtle pt-2">
          <MobileToggleRow
            label={t('stream-queue-sheet-advance')}
            checked={advanceOnOffline}
            onToggle={() => void setOptions({ advance_on_offline: !advanceOnOffline })}
          />
          <MobileToggleRow
            label={t('stream-queue-sheet-switch-category')}
            checked={advanceOnCategoryChange}
            onToggle={() => void setOptions({ advance_on_category_change: !advanceOnCategoryChange })}
          />
          <MobileToggleRow
            label={t('stream-queue-sheet-skip-offline')}
            checked={skipOffline}
            onToggle={() => void setOptions({ skip_offline: !skipOffline })}
          />
        </div>
      </div>
    </MobileSheet>
  );
};
