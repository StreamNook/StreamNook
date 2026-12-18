// Shareable streaks above the composer: a watch-streak milestone, and a resub
// notification with its optional sub-streak.
//
// The desktop banners (WatchStreakBanner / ResubNotificationBanner) are reused
// for their DATA contract but not their chrome — both lean on `group-hover`,
// which does nothing under a thumb, and both are laid out for a wide dock. So
// the same four backend calls drive a compact touch strip instead.
import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCircle, Star, X } from 'phosphor-react';
import { WatchStreakFlame } from '../../components/icons/WatchStreakFlame';
import { ACCENT_BUTTON, ACCENT_FILL, BANNER_STYLE, GLAZE_BANNER } from '../../components/ui/glazeButtons';
import { invoke } from '@tauri-apps/api/core';
import { useT } from '../../i18n';
import { Logger } from '../../utils/logger';
import { onOwnSubSettled } from '../../utils/ownSubWatch';
import { closeOffer, resubOffer, streakOffer, useOfferClosed } from '../../utils/closedOffers';

interface WatchStreakMilestone {
  milestone_id: string;
  streak_count?: number;
  [k: string]: unknown;
}

interface ResubNotification {
  id: string;
  cumulative_tenure_months: number;
  streak_tenure_months: number;
  months: number;
  is_gift_subscription: boolean;
  gifter_display_name: string | null;
}

/** The armed share, which the composer calls on send with what is typed;
 *  answers whether Twitch took it. */
export type ArmedShare = (text: string) => Promise<boolean>;

interface Props {
  channel: string | null;
  channelId: string | null;
  /** Set while a share is armed, for the composer's send. */
  armedRef: React.MutableRefObject<ArmedShare | null>;
  /** Which share is armed, if any: the composer says so and can send with
   *  nothing typed. */
  onArmedChange: (armed: 'watch' | 'resub' | null) => void;
  focusComposer: () => void;
}

type What = 'watch' | 'resub';

/** Where a share stands, for the room and banner it belongs to. */
interface Step {
  room: string;
  what: What;
  kind: 'armed' | 'sending' | 'shared' | 'failed';
}

/** How long "shared" shows before the banner folds away. */
const SHARED_HOLD_MS = 2500;

/** In and out: height and opacity together, on the app's glide curve. */
const FOLD = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] },
} as const;

/** What one room's fetch found, stamped with the room it describes. */
interface Found {
  room: string;
  streak: WatchStreakMilestone | null;
  resub: ResubNotification | null;
}

export const StreakBanners: React.FC<Props> = ({ channel, channelId, armedRef, onArmedChange, focusComposer }) => {
  const t = useT();
  // Streaks are per room, and only Twitch rooms have them (a Kick room has no
  // Twitch id). The answer is stamped with its room and compared on read, so
  // switching rooms, landing in a Kick room or a failed fetch can never leave
  // one room's Share chip above another room's chat.
  const room = channel && channelId ? `${channel}:${channelId}` : null;
  const [found, setFound] = useState<Found | null>(null);
  const mine = room && found?.room === room ? found : null;
  const streak = mine?.streak ?? null;
  const resub = mine?.resub ?? null;
  const watchDismissed = useOfferClosed(streak && streakOffer(streak));
  const resubDismissed = useOfferClosed(resub && resubOffer(resub));
  const [includeStreak, setIncludeStreak] = useState(true);
  const [step, setStep] = useState<Step | null>(null);
  const stepFor = (what: What) => (step && step.room === room && step.what === what ? step : null);

  useEffect(() => {
    if (!room || !channelId) return;
    let cancelled = false;
    // Each half lands on its own, and a failure clears that half rather than
    // leaving whatever was there.
    const take = (patch: Partial<Pick<Found, 'streak' | 'resub'>>) => {
      if (cancelled) return;
      setFound((prev) => ({
        ...(prev?.room === room ? prev : { room, streak: null, resub: null }),
        ...patch,
      }));
    };
    (async () => {
      try {
        const m = await invoke<WatchStreakMilestone | null>('get_watch_streak', { channelId });
        take({ streak: m ?? null });
      } catch (err) {
        Logger.debug('[Streaks] watch streak unavailable:', err);
        take({ streak: null });
      }
      await readResub();
    })();
    async function readResub() {
      try {
        const r = await invoke<ResubNotification | null>('get_resub_notification', { channelLogin: channel });
        take({ resub: r ?? null });
      } catch (err) {
        Logger.debug('[Streaks] resub unavailable:', err);
        take({ resub: null });
      }
    }
    // Your sub here may have just changed (Twitch confirmed it while the
    // subscribe page was open): a resub only reaches chat once shared.
    const stopSettled = onOwnSubSettled(channel, () => void readResub());
    return () => {
      cancelled = true;
      stopSettled();
    };
  }, [room, channel, channelId]);

  const dismiss = (offer: string) => {
    closeOffer(offer);
    setStep(null);
  };

  // A share consumes the token, so its banner goes; only for the room it was
  // shared from, in case the viewer switched rooms while it was in flight.
  const clear = (sharedRoom: string, what: What) =>
    setFound((prev) => (prev?.room === sharedRoom ? { ...prev, [what === 'watch' ? 'streak' : 'resub']: null } : prev));

  const arm = (what: What) => {
    if (!room) return;
    setStep({ room, what, kind: 'armed' });
    focusComposer();
  };

  // Quietly re-check an unclaimed watch streak every 2 minutes so a milestone
  // that expires or rolls over after a watch tick disappears on its own.
  const streakMilestoneId = streak?.milestone_id ?? null;
  useEffect(() => {
    if (!room || !channelId || !streakMilestoneId || watchDismissed) return;
    let cancelled = false;
    const watchRoom = room;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void invoke<WatchStreakMilestone | null>('get_watch_streak', { channelId })
        .then((fresh) => {
          if (cancelled) return;
          setFound((prev) => (prev?.room === watchRoom ? { ...prev, streak: fresh ?? null } : prev));
          if (!fresh) {
            setStep((now) => (now?.room === watchRoom && now.what === 'watch' ? null : now));
          }
        })
        .catch(() => {});
    }, 2 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [room, channelId, streakMilestoneId, watchDismissed]);

  /** Sends the armed share with the composer's text; answers whether Twitch took it. */
  const send = useCallback(
    async (what: What, text: string): Promise<boolean> => {
      if (!room || !channel || !channelId) return false;
      const sharedRoom = room;
      setStep({ room: sharedRoom, what, kind: 'sending' });
      let ok = false;
      try {
        ok =
          what === 'watch'
            ? !!streak &&
              (await invoke<boolean>('share_watch_streak', {
                channelId,
                milestoneId: streak.milestone_id,
                message: text || null,
              }))
            : !!resub &&
              (await invoke<boolean>('use_resub_token', {
                channelLogin: channel,
                message: text || null,
                includeStreak,
                tokenId: resub.id,
              }));
      } catch (err) {
        Logger.warn('[Streaks] share did not go through:', err);
        ok = false;
      }
      if (ok) {
        setStep({ room: sharedRoom, what, kind: 'shared' });
        setTimeout(() => {
          clear(sharedRoom, what);
          setStep((now) => (now?.room === sharedRoom && now.what === what ? null : now));
        }, SHARED_HOLD_MS);
      } else if (what === 'watch') {
        // Re-check Twitch: if the milestone rolled over or expired, fold the
        // stale banner away instead of leaving a dead Share button visible.
        const fresh = await invoke<WatchStreakMilestone | null>('get_watch_streak', { channelId }).catch(() => streak);
        if (!fresh) {
          clear(sharedRoom, 'watch');
          setStep((now) => (now?.room === sharedRoom && now.what === 'watch' ? null : now));
        } else {
          setFound((prev) => (prev?.room === sharedRoom ? { ...prev, streak: fresh } : prev));
          setStep({ room: sharedRoom, what, kind: 'failed' });
        }
      } else {
        setStep({ room: sharedRoom, what, kind: 'failed' });
      }
      return ok;
    },
    [room, channel, channelId, streak, resub, includeStreak],
  );

  // The composer sends through the armed share until it answers.
  const armed = step && step.room === room && step.kind === 'armed' ? step.what : null;
  useEffect(() => {
    armedRef.current = armed ? (text: string) => send(armed, text) : null;
    onArmedChange(armed);
    return () => {
      armedRef.current = null;
    };
  }, [armed, send, armedRef, onArmedChange]);

  const showStreak = !!streak && !watchDismissed;
  const showResub = !!resub && !resubDismissed;

  /** Armed or sending: what happens next, and a way out until it is sent. */
  const sharingRow = (icon: React.ReactNode, title: string, s: Step) => (
    <div className={surface} style={BANNER_STYLE} role="status">
      {icon}
      <span className="min-w-0 flex-1 flex flex-col py-0.5">
        <span className="truncate text-[12px] font-semibold text-textPrimary">{title}</span>
        <span className="truncate text-[11px] text-textMuted">
          {s.kind === 'sending' ? t('m-streak-banners-sending') : t('m-streak-banners-sends-next')}
        </span>
      </span>
      <button
        onClick={() => setStep(null)}
        disabled={s.kind === 'sending'}
        className={`${close} disabled:opacity-40`}
        aria-label={t('m-streak-banners-cancel-share')}
      >
        <X size={11} />
      </button>
    </div>
  );

  /** Twitch took it: said once, then the banner folds away. */
  const sharedRow = (title: string) => (
    <div className={`${surface} pr-2.5`} style={BANNER_STYLE} role="status">
      <CheckCircle size={14} weight="fill" className="shrink-0 text-success" />
      <span className="min-w-0 flex-1 truncate py-1 text-[12px] font-semibold text-textPrimary">{title}</span>
    </div>
  );

  /** Twitch did not take it: one line, under the banner's own words. */
  const failedLine = (what: What) =>
    stepFor(what)?.kind === 'failed' ? (
      <span role="alert" className="block truncate text-[11px] font-medium text-error">
        {t('m-streak-banners-failed')}
      </span>
    ) : null;

  // One action, in the theme's accent; the dismiss is a step quieter.
  const share = `${ACCENT_BUTTON} shrink-0 h-7 px-3.5 !text-[12px]`;
  const close =
    'shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-textMuted active:text-textSecondary';
  const surface = `${GLAZE_BANNER} flex items-center gap-2 pl-2.5 pr-1 py-1`;

  return (
    // They rise out of the composer's edge and fold back into it, so the chat
    // above moves once, smoothly, instead of jumping.
    <AnimatePresence initial={false}>
      {/* Resub sits above the watch streak: it is the rarer event and expires,
          so it should be the one you see first. */}
      {showResub && resub && (
        <motion.div key="resub" {...FOLD} className="overflow-hidden">
          <div className="px-2.5 pt-1.5">
            {(() => {
              const s = stepFor('resub');
              if (s?.kind === 'shared')
                return sharedRow(resub.is_gift_subscription ? t('m-streak-banners-gift-shared') : t('m-streak-banners-resub-shared'));
              if (s && (s.kind === 'armed' || s.kind === 'sending'))
                return sharingRow(
                  <Star size={12} weight="fill" className="text-accent shrink-0" />,
                  resub.is_gift_subscription ? t('m-streak-banners-sharing-gift') : t('m-streak-banners-sharing-resub'),
                  s,
                );
              return (
            <div className={surface} style={BANNER_STYLE}>
              <Star size={12} weight="fill" className="text-accent shrink-0" />
              <div className="min-w-0 flex-1 py-0.5">
                <div className="text-[12px] truncate">
                  <span className="font-semibold text-textPrimary">
                    {resub.is_gift_subscription ? t('m-streak-banners-gift-sub') : t('m-streak-banners-resub')}
                  </span>
                  <span className="text-textSecondary">
                    {' · '}
                    {resub.is_gift_subscription && resub.gifter_display_name
                      ? t('m-streak-banners-from-gifter', { name: resub.gifter_display_name })
                      : t('m-streak-banners-months', { count: resub.cumulative_tenure_months })}
                  </span>
                </div>
                {resub.streak_tenure_months > 1 && (
                  <button
                    onClick={() => setIncludeStreak((v) => !v)}
                    aria-pressed={includeStreak}
                    className="mt-0.5 flex items-center gap-1 text-[11px] text-textMuted active:opacity-70"
                  >
                    <span
                      className={`w-3 h-3 rounded-[3px] border flex items-center justify-center ${
                        includeStreak ? 'bg-accent border-accent' : 'border-textMuted'
                      }`}
                    >
                      {includeStreak && <Check size={8} weight="bold" className="text-background" />}
                    </span>
                    {t('m-streak-banners-include-streak', { months: resub.streak_tenure_months })}
                  </button>
                )}
                {failedLine('resub')}
              </div>
              <button onClick={() => arm('resub')} className={share} style={ACCENT_FILL}>
                {t('common-share')}
              </button>
              <button onClick={() => dismiss(resubOffer(resub))} className={close} aria-label={t('m-streak-banners-dismiss-resub')}>
                <X size={11} />
              </button>
            </div>
              );
            })()}
          </div>
        </motion.div>
      )}

      {showStreak && streak && (
        <motion.div key="watch" {...FOLD} className="overflow-hidden">
          <div className="px-2.5 pt-1.5">
            {(() => {
              const s = stepFor('watch');
              // Twitch's streak flame, in the color the chat's streak rows use.
              const flame = <WatchStreakFlame size={14} className="shrink-0 text-highlight-orange" />;
              if (s?.kind === 'shared') return sharedRow(t('m-streak-banners-watch-shared'));
              if (s && (s.kind === 'armed' || s.kind === 'sending'))
                return sharingRow(flame, t('m-streak-banners-sharing-watch'), s);
              return (
                <div className={surface} style={BANNER_STYLE}>
                  {flame}
                  <span className="min-w-0 flex-1 flex flex-col py-1">
                    <span className="truncate text-[12px]">
                      <span className="font-semibold text-textPrimary">{t('m-streak-banners-watch-streak')}</span>
                      {!!streak.streak_count && (
                        <span className="text-textSecondary">
                          {' · '}
                          {t('m-streak-banners-streams', { count: streak.streak_count })}
                        </span>
                      )}
                    </span>
                    {failedLine('watch')}
                  </span>
                  <button onClick={() => arm('watch')} className={share} style={ACCENT_FILL}>
                    {t('common-share')}
                  </button>
                  <button onClick={() => dismiss(streakOffer(streak))} className={close} aria-label={t('m-streak-banners-dismiss-watch')}>
                    <X size={11} />
                  </button>
                </div>
              );
            })()}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
