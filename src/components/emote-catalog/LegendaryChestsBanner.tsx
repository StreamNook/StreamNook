import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CaretRight, Sparkle } from 'phosphor-react';
import { useT } from '../../i18n';
import { chestTotal } from '../../services/legendaryChests';
import {
  refreshLegendaryStatus,
  useLegendaryStore,
  watchedTwitchChannelId,
} from '../../stores/legendaryStore';
import { EmoteChestGlyph } from '../icons/EmoteChestGlyph';
import { LegendaryCollection } from '../chat/LegendaryCollection';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';

export interface LegendaryChestsBannerProps {
  seasonTitle?: string | null;
  progressLine?: string | null;
  signedIn: boolean;
  onOpenModal: () => void;
}

export function LegendaryChestsBanner({
  seasonTitle,
  progressLine,
  signedIn,
  onOpenModal,
}: LegendaryChestsBannerProps) {
  const t = useT();
  const status = useLegendaryStore((s) => s.status);

  useEffect(() => {
    if (!signedIn || status !== null) return;
    void refreshLegendaryStatus();
  }, [signedIn, status]);

  if (!signedIn || !status?.can_show_entry) return null;

  const totalChests = chestTotal(status.chests);
  const freeTotal = status.chests.free + status.chests.ftue;
  const paidTotal = status.chests.paid;
  const resultsWaiting = status.results_waiting;
  const hasActionable = resultsWaiting || totalChests > 0;

  const heading = seasonTitle || t('emote-catalog-group-legendary');
  const subtitle = resultsWaiting
    ? t('legendary-entry-results')
    : totalChests > 0
      ? t('legendary-chests-line', { count: totalChests })
      : t('emote-catalog-how-legendary');

  const ctaLabel = resultsWaiting
    ? t('emote-catalog-view-results')
    : totalChests === 1
      ? t('emote-catalog-open-chest')
      : totalChests > 1
        ? t('emote-catalog-open-chests')
        : t('emote-catalog-view-collection');

  const showBreakdown = !resultsWaiting && freeTotal > 0 && paidTotal > 0;

  return (
    <section
      data-legendary-chests-banner=""
      data-has-chests={hasActionable ? 'true' : 'false'}
      className={`relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl border px-4 py-3.5 transition-colors ${
        hasActionable
          ? 'border-warning/35 bg-glass-raised/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
          : 'border-borderSubtle bg-glass-raised/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
      }`}
    >
      {hasActionable && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-85"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(127,231,255,0.45) 26%, rgba(255,255,255,0.85) 50%, rgba(255,196,107,0.5) 74%, transparent 100%)',
          }}
        />
      )}
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span
          className={`relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border ${
            hasActionable
              ? 'border-warning/35 bg-glass-raised/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_14px_rgba(0,0,0,0.22)]'
              : 'border-borderSubtle bg-glass-raised/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
          }`}
        >
          <EmoteChestGlyph
            variant="artwork"
            chestKind={paidTotal > 0 ? 'paid' : 'free'}
            open={resultsWaiting}
            active={hasActionable}
            size={38}
          />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[13.5px] font-semibold leading-tight text-textPrimary">
              {heading}
            </h3>
            {progressLine && (
              <span
                data-legendary-banner-progress=""
                className="rounded-full border border-borderSubtle bg-glass-raised/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums leading-none text-textSecondary"
              >
                {progressLine}
              </span>
            )}
            {status.chests.ftue > 0 && !resultsWaiting && (
              <span
                data-legendary-banner-intro=""
                className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10.5px] font-semibold leading-none text-warning"
              >
                {t('legendary-intro-chest')}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12.5px] leading-snug text-textSecondary">
            <span data-legendary-banner-subtitle="" className={hasActionable ? 'font-medium text-textPrimary/90' : ''}>
              {subtitle}
            </span>
            {showBreakdown && (
              <span data-legendary-banner-breakdown="" className="text-[11.5px] tabular-nums text-textMuted">
                {t('emote-catalog-legendary-chests-breakdown', { free: freeTotal, paid: paidTotal })}
              </span>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenModal}
        data-legendary-banner-cta=""
        className={
          hasActionable
            ? `${ACCENT_BUTTON} inline-flex h-8 shrink-0 items-center gap-1.5 px-4 !text-[12.5px]`
            : `${GLAZE_PILL} inline-flex h-8 shrink-0 items-center gap-1.5 px-3.5 text-[12.5px]`
        }
        style={hasActionable ? ACCENT_FILL : undefined}
      >
        {hasActionable && <Sparkle size={14} weight="fill" aria-hidden />}
        <span>{ctaLabel}</span>
        {!hasActionable && <CaretRight size={13} weight="bold" aria-hidden />}
      </button>
    </section>
  );
}

export function LegendaryCollectionModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  if (!open) return null;

  const channelId = watchedTwitchChannelId();

  return createPortal(
    <div
      data-legendary-modal-backdrop=""
      className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('legendary-collection-title')}
        data-legendary-modal=""
        className="flex max-h-[84vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-glass-ink [background-image:linear-gradient(var(--color-background-tertiary),var(--color-background-tertiary))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <LegendaryCollection
          open={open}
          channelId={channelId}
          chestActions
          allowOpenWithoutChannel
          headerMode="close"
          onBack={onClose}
        />
      </div>
    </div>,
    document.body,
  );
}
