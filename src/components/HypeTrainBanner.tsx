import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowSquareOut, CaretDown, Check, CheckCircle, Coins, CrownSimple, Gift, LockSimple, Trophy } from 'phosphor-react';
import type { HypeTrainData, PromoLevelReward, PromoTrainDetails } from '../types';
import ConfettiBurst from './ConfettiBurst';
import { Logger } from '../utils/logger';
import { formatShortCount } from '../utils/streamStats';
import { fitHeaderDensity } from './chat/fitHeaderDensity';
import { MARKS_ROOM } from './chat/StackMarks';
import { GLAZE_BANNER } from './ui/glazeButtons';
import { Tooltip } from './ui/Tooltip';
import { openExternal } from '../utils/openExternal';
import { useAppStore } from '../stores/AppStore';
import { useEffectiveChatSettings } from './chat/chatProfileContextStore';
import { usePerformanceQuiet } from '../utils/lowPower';
import { useT } from '../i18n';
import { Rich } from '../i18n/Rich';
import { parseBadges } from '../services/twitchBadges';
import { confettiColors, justStarted, lookName, namesTrain, paletteStyle, trainPalette } from '../utils/hypeTrainLook';

// The decorated Twitch Hype Train bar, shared by every chat surface (player chat,
// MultiChat panes, blended feed). Owns its own countdown, level-up celebration
// and confetti, which is portalled into `confettiTarget` to rain over the whole
// chat/feed instead of just the bar's height.

/** How far past its end a train may stand before its owner takes it down itself. */
const OVERDUE_MS = 10_000;

const HYPE_MESSAGE_KEYS = [
  'hype-train-banner-message-1',
  'hype-train-banner-message-2',
  'hype-train-banner-message-3',
  'hype-train-banner-message-4',
  'hype-train-banner-message-5',
  'hype-train-banner-message-6',
  'hype-train-banner-message-7',
  'hype-train-banner-message-8',
  'hype-train-banner-message-9',
  'hype-train-banner-message-10',
  'hype-train-banner-message-11',
  'hype-train-banner-message-12',
  'hype-train-banner-message-13',
  'hype-train-banner-message-14',
  'hype-train-banner-message-15',
  'hype-train-banner-message-16',
  'hype-train-banner-message-17',
  'hype-train-banner-message-18',
  'hype-train-banner-message-19',
  'hype-train-banner-message-20',
  'hype-train-banner-message-21',
  'hype-train-banner-message-22',
  'hype-train-banner-message-23',
  'hype-train-banner-message-24',
  'hype-train-banner-message-25',
  'hype-train-banner-message-26',
  'hype-train-banner-message-27',
  'hype-train-banner-message-28',
  'hype-train-banner-message-29',
  'hype-train-banner-message-30',
  'hype-train-banner-message-31',
  'hype-train-banner-message-32',
  'hype-train-banner-message-33',
  'hype-train-banner-message-34',
  'hype-train-banner-message-35',
  'hype-train-banner-message-36',
  'hype-train-banner-message-37',
  'hype-train-banner-message-38',
  'hype-train-banner-message-39',
  'hype-train-banner-message-40',
];

interface HypeTrainBannerProps {
  train: HypeTrainData;
  /** The element the level-up confetti renders into (so it covers the whole
   *  chat/feed, not just the bar). Pass the scroll/chat container element. When
   *  omitted, the bar + flash still play but no full-area confetti rains. */
  confettiTarget?: HTMLElement | null;
  /** When set, the owner throws the level-up confetti itself (so what lands
   *  on its composer outlives the bar), and `confettiTarget` is not used.
   *  `colors` is the train kind's palette for the confetti (empty: rainbow). */
  onLevelUp?: (golden: boolean, colors: string[]) => void;
  /** Rust ends the train the moment Twitch does (services/hype_train_watch.rs); this is
   *  the owner's backstop for a train left standing OVERDUE_MS past its end. */
  onExpire?: () => void;
  /** The card floats over moving chat rows (the chat header), so it wears
   *  the full glaze with its blur. Unset, it sits on an opaque strip and the
   *  flat glaze (no blur to buy) is right. */
  floating?: boolean;
  /** The phone's chat: the same two rows, packed tighter (a 16 px top row, a
   *  track row no taller than the track, no margin above), so the card is
   *  42 px instead of 52 and starts 8 px higher. Every number keeps its slot. */
  compact?: boolean;
  /** The card is a card of the top-of-chat stack, which spaces its cards
   *  itself: no margin above. */
  inStack?: boolean;
  /** The stack's other cards as icons, at the end of the card; its rows end before them. */
  marks?: ReactNode;
}

export default function HypeTrainBanner({ train, confettiTarget, onLevelUp, onExpire, floating = false, compact = false, inStack = false, marks }: HypeTrainBannerProps) {
  const t = useT();
  // The top row's height and line, in one place, so the chips, the level and
  // the words always share it.
  const rowH = compact ? 'h-4' : 'h-[18px]';
  const lead = compact ? 'leading-4' : 'leading-[18px]';
  const [timeRemaining, setTimeRemaining] = useState('');
  // The share of the level's window still left (the timer's outline), and
  // how warm the timer runs (heatFor) as the window closes.
  const [clockFrac, setClockFrac] = useState(1);
  const [clockHeat, setClockHeat] = useState(0);
  const expiresAtRef = useRef<string | null>(null);
  const [isLevelUpCelebration, setIsLevelUpCelebration] = useState(false);
  const previousLevelRef = useRef<number>(0);
  const [displayedLevel, setDisplayedLevel] = useState<number>(0);
  const [celebrationMessage, setCelebrationMessage] = useState<string>('');
  // Bumped on each level-up so the confetti burst remounts and replays.
  const [celebrationId, setCelebrationId] = useState(0);
  const [promoOpen, setPromoOpen] = useState(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const onLevelUpRef = useRef(onLevelUp);
  onLevelUpRef.current = onLevelUp;
  // The level side steps down in place while it overflows (CSS
  // `.hype-train-level[data-density]` says what each step drops).
  const [levelEl, setLevelEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => (levelEl ? fitHeaderDensity(levelEl, 5, 0) : undefined), [levelEl]);
  // The kind of train (Rust's look): its palette, name, marks and words.
  const trainLook = train.look ?? null;
  const palette = trainPalette(train);
  // "The Heist Is On!": a kind's kickoff words cross once as its train begins.
  const [kickoff, setKickoff] = useState<string | null>(null);
  const kickoffWords = trainLook?.kickoff ?? null;
  // The level the celebration announces, kept while its words cross.
  const [celebrationLevel, setCelebrationLevel] = useState(0);
  // Motion Off and Performance mode: the level number swaps instead of
  // rolling, and the words stand still (reduced motion too).
  const motionMode = useAppStore((s) => s.settings?.motion_mode);
  const perfQuiet = usePerformanceQuiet();
  const instant = motionMode === 'off' || perfQuiet;
  const stillWords = motionMode === 'off' || motionMode === 'reduced' || prefersReducedMotion();
  useEffect(() => {
    if (kickoffWords && train.level <= 1 && justStarted(train.started_at, Date.now())) setKickoff(kickoffWords);
    // Once per train, as it first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [train.id, kickoffWords]);
  useEffect(() => {
    if (!kickoff) return;
    const t = setTimeout(() => setKickoff(null), stillWords ? STILL_MS : WORDS_MAX_MS + 1500);
    return () => clearTimeout(t);
  }, [kickoff, stillWords]);

  // Smooth countdown, updated every second locally. At 0 it holds: whether the train
  // ended or a last gift kept it going is Twitch's to say, and Rust asks right then.
  // Taking the bar down here made it come back when the train had gone on.
  // The ring measures what is left against the window the level had when its
  // timer last moved (a contribution or a level-up resets it), since Twitch
  // sends only the end time.
  useEffect(() => {
    if (!train.expires_at) {
      setTimeRemaining('');
      setClockFrac(1);
      setClockHeat(0);
      expiresAtRef.current = null;
      return;
    }
    expiresAtRef.current = train.expires_at;
    const windowMs = Math.max(1000, new Date(train.expires_at).getTime() - Date.now());
    const tick = () => {
      if (!expiresAtRef.current) return;
      const leftMs = new Date(expiresAtRef.current).getTime() - Date.now();
      if (leftMs < -OVERDUE_MS) {
        onExpireRef.current?.();
        return;
      }
      const diffMs = Math.max(0, leftMs);
      const minutes = Math.floor(diffMs / 60000);
      const seconds = Math.floor((diffMs % 60000) / 1000);
      setTimeRemaining(`${minutes}:${seconds.toString().padStart(2, '0')}`);
      setClockFrac(Math.min(1, diffMs / windowMs));
      setClockHeat(heatFor(diffMs / 1000));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [train.expires_at]);

  // A level-up is the level going up, and nothing else. Rust reads it from the train
  // itself, so it moves with the goal and the timer; progress falling back to nothing
  // is also what an ending train looks like, and once counted as a level here.
  useEffect(() => {
    const prevLevel = previousLevelRef.current;
    const leveledUp = train.level > prevLevel && prevLevel > 0;
    previousLevelRef.current = train.level;
    if (!isLevelUpCelebration && leveledUp) {
      Logger.debug(`[HypeTrain] LEVEL UP (level ${prevLevel} -> ${train.level})`);
      setCelebrationMessage(HYPE_MESSAGE_KEYS[Math.floor(Math.random() * HYPE_MESSAGE_KEYS.length)]);
      setCelebrationLevel(train.level);
      setIsLevelUpCelebration(true);
      setCelebrationId((id) => id + 1);
      onLevelUpRef.current?.(train.look ? train.look.kind === 'golden_kappa' : !!train.is_golden_kappa, confettiColors(trainPalette(train)));
      setKickoff(null);
    } else if (!isLevelUpCelebration) {
      setDisplayedLevel(train.level);
    }
    // isLevelUpCelebration is read but intentionally omitted from deps: including
    // it would re-run this on celebration start/end and risk re-triggering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [train.level]);

  // The celebration ends when the moving words have left the strip
  // (`endCelebration` from LevelUpWords), so the row never sits empty while
  // it waits. Still words stand for STILL_MS. The timer is the backstop either
  // way, keyed on celebrationId so progress ticks during the celebration don't
  // reset it (only a fresh level-up, which bumps celebrationId, restarts it).
  const endCelebration = () => {
    setIsLevelUpCelebration(false);
    setDisplayedLevel(previousLevelRef.current);
  };
  useEffect(() => {
    if (celebrationId === 0) return;
    const t = setTimeout(() => {
      setIsLevelUpCelebration(false);
      setDisplayedLevel(previousLevelRef.current);
    }, stillWords ? STILL_MS : WORDS_MAX_MS + 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrationId]);

  // Guard against NaN when goal is 0 or undefined.
  const percentage = train.goal > 0
    ? Math.min(Math.round((train.progress / train.goal) * 100), 100)
    : 0;
  const remaining = Math.max(0, train.goal - train.progress);
  const bitsNeeded = remaining; // 1 bit = 1 point
  const subsNeeded = Math.ceil(remaining / 500); // 1 Tier1 sub = 500 points
  const isGolden = trainLook ? trainLook.kind === 'golden_kappa' : !!train.is_golden_kappa;
  const promo = train.promo ?? null;
  const named = namesTrain(trainLook);
  const bitsGem = useBitsGem(train.broadcaster_user_login, bitsNeeded);
  const shown = isLevelUpCelebration ? 100 : percentage;
  // The top row makes way for crossing words: a level-up's, or a kickoff's.
  const wordsUp = isLevelUpCelebration || !!kickoff;
  const { hypeConfettiEnabled } = useEffectiveChatSettings();
  const promoEligible = promo?.is_eligible_for_rewards === true;
  const promoLevel = promo ? promo.level : displayedLevel || train.level;

  return (
    <>
      {/* Level-up confetti. Bursts up from the bar and falls the full height of
          the host container. Portalled so it covers the whole chat/feed. */}
      {isLevelUpCelebration && hypeConfettiEnabled && confettiTarget && !onLevelUp &&
        createPortal(<ConfettiBurst key={celebrationId} golden={!!isGolden} colors={confettiColors(palette)} />, confettiTarget)}

      {/* The bar: a glaze card with two rows. The top row says where the
          train stands (level, what is still needed, time left); the bottom is
          an inset track with the percentage at its end. On a level-up the top
          row makes way for the words and the track fills to the brim. */}
      <div
        className={`hype-train-card ${GLAZE_BANNER} ${floating ? '' : 'chrome-glaze--flat'} relative ${compact || inStack ? '' : 'mt-2'} overflow-hidden ${promo ? 'pointer-events-auto' : 'pointer-events-none'}`}
        style={{ ...CARD_STYLE, ...paletteStyle(palette) }}
        data-look={lookName(trainLook)}
        data-themed={palette ? '' : undefined}
        data-promo={promo ? '' : undefined}
      >
        {palette && <div className="hype-train-tint absolute inset-0" aria-hidden />}
        {marks}
        <div
          className={`relative pl-2.5 ${compact ? 'pt-[5px] pb-2' : 'pt-[7px] pb-2'} ${promo ? 'cursor-pointer select-none' : ''}`}
          style={{ paddingRight: marks ? `calc(10px + ${MARKS_ROOM})` : 10 }}
          onClick={promo ? () => setPromoOpen((v) => !v) : undefined}
        >
          <div className={`relative ${rowH}`}>
            <div
              className={`absolute inset-0 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 transition-opacity duration-200 ${
                wordsUp ? 'opacity-0' : 'opacity-100'
              }`}
            >
              {/* The mark, the type and level, what is still needed and a
                  treasure train's discount. Too narrow for all of it, the
                  subs go first, then the words "to go", then the discount,
                  then the type words shorten ("Heist"), then they go. The
                  level and the amount still needed (the bits) never go. */}
              <div ref={setLevelEl} className="hype-train-level flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap">
                {/* The train's mark: Twitch's own art for the type (the heist
                    glitch logo, the gold coin, the Golden Kappa), our train
                    glyph for a plain train and while the art loads. An
                    all-time high adds the trophy beside it. */}
                {promo ? (
                  <Gift size={14} weight="fill" className="hype-train-mark shrink-0" aria-hidden />
                ) : (
                  <TrainMark icon={trainLook?.icon ?? null} themed={!!palette} />
                )}
                {trainLook?.all_time_high &&
                  (trainLook.trophy_icon ? (
                    <KindMark url={trainLook.trophy_icon} label={t('hype-train-banner-all-time-high')} />
                  ) : (
                    <Trophy size={12} weight="fill" className="hype-train-mark shrink-0" aria-label={t('hype-train-banner-all-time-high')} />
                  ))}
                {/* "Heist Train · Level 3": the type words in the type's
                    color, the level in the text color; a plain train says
                    just "Level 3". A tight row shortens the type words, then
                    drops them; the level always stays. */}
                <span className={`text-[12.5px] font-semibold ${lead} text-textPrimary`} aria-label={named ? t('hype-train-banner-named-level-label', { name: trainLook?.name ?? '', level: displayedLevel || train.level }) : t('hype-train-banner-level-label', { level: displayedLevel || train.level })}>
                  {named && (
                    <span aria-hidden>
                      <span className="hype-train-type hype-train-name hype-train-name-long font-bold">{trainLook?.bar_name}</span>
                      <span className="hype-train-type hype-train-name hype-train-name-short font-bold">{trainLook?.bar_name_short}</span>
                      <span className="hype-train-name text-textSecondary"> · </span>
                    </span>
                  )}
                  <span aria-hidden>
                    <Rich
                      id="hype-train-banner-level"
                      tags={{ n: () => <LevelNumber level={displayedLevel || train.level} instant={instant} rowH={rowH} /> }}
                    />
                  </span>
                </span>
                {promo ? (
                  promoLevel >= 1 && (
                    <span
                      data-bonus-status={promoEligible ? 'unlocked' : 'gift'}
                      className={`bonus-round-pill flex ${rowH} items-center gap-1 rounded-full px-[7px] text-[10.5px] font-semibold tabular-nums ${
                        promoEligible ? 'bonus-round-pill--unlocked' : 'bonus-round-pill--action'
                      }`}
                    >
                      {promoEligible ? (
                        <>
                          <Check size={11} weight="bold" className="shrink-0" aria-hidden />
                          <span>{t('bonus-round-pill-unlocked')}</span>
                        </>
                      ) : (
                        <>
                          <Gift size={11} weight="fill" className="shrink-0" aria-hidden />
                          <span>{t('bonus-round-pill-gift-to-unlock', { level: promoLevel })}</span>
                        </>
                      )}
                    </span>
                  )
                ) : remaining > 0 ? (
                  // What the next level still needs, as marks: the bits gem and
                  // the sub star, each with its count, in one quiet chip. A
                  // tight row drops the bits first; the subs stay as long as the
                  // level does.
                  <span
                    className="hype-train-left flex items-center gap-1.5"
                    aria-label={t('hype-train-banner-to-go-label', { bits: formatShortCount(bitsNeeded), subs: subsNeeded })}
                  >
                    <span className={`hype-train-need flex ${rowH} items-center gap-1.5 rounded-full px-[7px] text-[11px] font-semibold text-textPrimary tabular-nums`} aria-hidden>
                      <span className="hype-train-bits flex items-center gap-1.5">
                        <span className="flex items-center gap-1">
                          <BitsMark gem={bitsGem} />
                          {formatShortCount(bitsNeeded)}
                        </span>
                        <span className="hype-train-need-divider h-[9px] w-px" />
                      </span>
                      <span className="hype-train-subs flex items-center gap-1">
                        <SubMark />
                        {subsNeeded}
                      </span>
                    </span>
                    <span className={`hype-train-togo text-[11.5px] ${lead} text-textSecondary`} aria-hidden>{t('hype-train-banner-to-go')}</span>
                  </span>
                ) : (
                  <span className={`hype-train-left text-[11.5px] ${lead} text-textSecondary`}>{t('hype-train-banner-level-up-incoming')}</span>
                )}
                {!promo && trainLook?.treasure_short && (
                  <span
                    className={`hype-train-treasure hype-train-need flex ${rowH} items-center gap-1 rounded-full px-[7px] text-[11px] font-semibold text-textPrimary tabular-nums`}
                    aria-label={trainLook.treasure_words ?? trainLook.treasure_short}
                  >
                    {/* The kind's coin already leads the name; a drawn one
                        only when Twitch's mark is missing. */}
                    {!trainLook.icon && <Coins size={11} weight="fill" className="hype-train-mark shrink-0" aria-hidden />}
                    <span aria-hidden>{trainLook.treasure_short}</span>
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {timeRemaining && (
                  // Time left, in the same recess as the need chip: a ring that
                  // empties with the level's window, turning to the warning
                  // color for the last stretch along with the digits.
                  <DrainClock time={timeRemaining} frac={clockFrac} heat={clockHeat} rowH={rowH} />
                )}
                {promo && (
                  <button
                    type="button"
                    aria-expanded={promoOpen}
                    aria-label={promoOpen ? t('bonus-round-toggle-collapse') : t('bonus-round-toggle-expand')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPromoOpen((v) => !v);
                    }}
                    className="bonus-round-toggle grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-textSecondary transition-colors hover:text-textPrimary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                  >
                    <CaretDown
                      size={12}
                      weight="bold"
                      className={`transition-transform duration-200 ${promoOpen ? 'rotate-180' : ''}`}
                      aria-hidden
                    />
                  </button>
                )}
              </div>
            </div>
            {isLevelUpCelebration && (
              <LevelUpWords
                key={celebrationId}
                level={celebrationLevel || train.level}
                message={celebrationMessage ? t(celebrationMessage) : ''}
                still={stillWords}
                lead={lead}
                onDone={endCelebration}
              />
            )}
            {kickoff && !isLevelUpCelebration && (
              <LevelUpWords
                key={`kickoff-${train.id}`}
                level={train.level}
                message=""
                headline={kickoff}
                still={stillWords}
                lead={lead}
                onDone={() => setKickoff(null)}
              />
            )}
          </div>
          {/* Compact, the row is the track's own 6 px and the percentage
              centers on it, overhanging the gaps above and below. */}
          <div className={`${compact ? 'h-1.5' : ''} mt-[7px] flex items-center gap-3`}>
            <HypeTrack shown={shown} themed={!!palette} sheenId={isLevelUpCelebration ? celebrationId : null} />
            {/* Sized for "100%", so the track never shifts as it counts. */}
            <span className="w-[34px] shrink-0 text-right text-[11.5px] font-bold leading-none text-textPrimary tabular-nums">
              {shown}%
            </span>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {promo && promoOpen && (
            <motion.div
              key="bonus-round-drawer"
              initial={instant ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={instant ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={instant ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <BonusRoundDrawer
                promo={promo}
                channelLogin={train.broadcaster_user_login}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

const BONUS_ROUND_RULES_URL = 'https://legal.twitch.com/en/legal/bonus-round/';

function BonusRoundDrawer({
  promo,
  channelLogin,
}: {
  promo: PromoTrainDetails;
  channelLogin: string;
}) {
  const t = useT();
  const eligible = promo.is_eligible_for_rewards === true;
  const subsUrl = `https://www.twitch.tv/subs/${encodeURIComponent(channelLogin)}`;

  return (
    <div
      data-bonus-round-drawer=""
      className="bonus-round-drawer relative flex flex-col gap-2.5 border-t border-borderSubtle px-2.5 pb-2.5 pt-2.5"
    >
      <div className="flex items-start gap-2">
        {eligible ? (
          <CheckCircle size={15} weight="fill" className="bonus-round-icon-unlocked mt-0.5 shrink-0" aria-hidden />
        ) : (
          <Gift size={15} weight="fill" className="hype-train-mark mt-0.5 shrink-0" aria-hidden />
        )}
        <p className="min-w-0 flex-1 text-[11.5px] leading-[1.4] text-textPrimary">
          {eligible ? t('bonus-round-rule-eligible') : t('bonus-round-rule-gift')}
        </p>
      </div>

      {(promo.discount_percent || (promo.gifts_to_next !== null && promo.gifts_to_next > 0)) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {promo.discount_percent !== null && promo.discount_percent > 0 && (
            <span className="bonus-round-meta-chip inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums">
              {t('bonus-round-discount', { percent: promo.discount_percent })}
            </span>
          )}
          {promo.gifts_to_next !== null && promo.gifts_to_next > 0 && (
            <span className="text-[11px] font-medium text-textSecondary tabular-nums">
              {t('bonus-round-gifts-to-next', { count: promo.gifts_to_next, next: promo.level + 1 })}
            </span>
          )}
        </div>
      )}

      {promo.rewards.length > 0 && (
        <div
          role="list"
          className="bonus-round-track flex gap-1.5 overflow-x-auto pb-1 custom-scrollbar"
        >
          {promo.rewards.map((reward) => (
            <PromoMilestoneCard key={reward.level} reward={reward} />
          ))}
        </div>
      )}

      {promo.top_gifters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-medium text-textSecondary">
            <CrownSimple size={12} weight="fill" className="hype-train-mark shrink-0" aria-hidden />
            {t('bonus-round-top-gifters')}
          </span>
          {promo.top_gifters.slice(0, 5).map((gifter) => (
            <span
              key={`${gifter.rank}-${gifter.login}`}
              className="bonus-round-gifter inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium text-textPrimary tabular-nums"
            >
              <span className="text-textSecondary">#{gifter.rank}</span>
              <span className="max-w-[96px] truncate">{gifter.display_name}</span>
              <span className="font-semibold text-textSecondary">{gifter.score}</span>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => void openExternal(subsUrl)}
          className="bonus-round-cta inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
        >
          <Gift size={13} weight="fill" aria-hidden />
          <span>{t('bonus-round-gift-cta')}</span>
          <ArrowSquareOut size={12} weight="bold" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => void openExternal(BONUS_ROUND_RULES_URL)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-textSecondary transition-colors hover:text-textPrimary focus-visible:outline-none focus-visible:underline"
        >
          <span>{t('bonus-round-rules-link')}</span>
          <ArrowSquareOut size={11} aria-hidden />
        </button>
      </div>
    </div>
  );
}

function PromoMilestoneCard({ reward }: { reward: PromoLevelReward }) {
  const t = useT();
  const state = reward.claimed ? 'claimed' : reward.unlocked ? 'reached' : 'locked';
  const hasBadge = reward.badges.length > 0;
  const rewardNames = [
    ...reward.badges.map((b) => b.title).filter(Boolean),
    ...reward.emotes.map((e) => e.token).filter(Boolean),
  ];
  const stateText = reward.claimed
    ? t('bonus-round-pill-unlocked')
    : reward.unlocked
      ? t('bonus-round-pill-gift-one')
      : t('bonus-round-status-locked', { level: reward.level });
  const tip = rewardNames.length > 0 ? `${rewardNames.join(' · ')} (${stateText})` : stateText;

  return (
    <Tooltip content={tip} side="top" delay={200}>
      <div
        role="listitem"
        data-promo-level={reward.level}
        data-promo-state={state}
        data-promo-badge={hasBadge ? '' : undefined}
        className={`bonus-round-tile bonus-round-tile--${state} flex min-w-[68px] shrink-0 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-center`}
      >
        <div className="flex w-full items-center justify-between gap-1 text-[10px] font-bold leading-none tabular-nums">
          <span className="bonus-round-tile-lvl">{t('bonus-round-level-short', { level: reward.level })}</span>
          {reward.claimed ? (
            <Check size={11} weight="bold" className="bonus-round-icon-unlocked shrink-0" aria-hidden />
          ) : reward.unlocked ? (
            <Gift size={11} weight="fill" className="hype-train-mark shrink-0" aria-hidden />
          ) : (
            <LockSimple size={10} weight="bold" className="text-textMuted shrink-0" aria-hidden />
          )}
        </div>
        <div className="flex h-7 items-center justify-center gap-1">
          {reward.badges.map((badge) => (
            <img
              key={`b-${badge.set_id}-${badge.id}`}
              src={badge.image_url}
              alt={badge.title}
              className={`h-7 w-7 object-contain ${reward.unlocked ? '' : 'opacity-50 grayscale-[35%]'}`}
              referrerPolicy="no-referrer"
              draggable={false}
            />
          ))}
          {reward.emotes.map((emote) => (
            <img
              key={`e-${emote.id}`}
              src={emote.image_url}
              alt={emote.token}
              className={`h-6 w-6 object-contain ${reward.unlocked ? '' : 'opacity-50 grayscale-[35%]'}`}
              referrerPolicy="no-referrer"
              draggable={false}
            />
          ))}
        </div>
        <span className="w-full max-w-[64px] truncate text-[10px] font-medium leading-tight text-textSecondary">
          {reward.badges[0]?.title || reward.emotes[0]?.token || stateText}
        </span>
      </div>
    </Tooltip>
  );
}

/** The inset track: a recess with the fill revealed along it (its colors stay
 *  put, so they say how far along it is), a soft glow under it, a light that
 *  runs along it now and then, and the train riding its leading edge like a
 *  comet. `sheenId` set: a level-up's one light sweeps the brimming track. */
function HypeTrack({ shown, themed, sheenId }: { shown: number; themed: boolean; sheenId: number | null }) {
  return (
    <div className="relative h-1.5 min-w-0 flex-1">
      {/* A soft glow under the fill, revealed with it. Its gradient is
          still (the blur is drawn once; only the clip moves). */}
      <div
        className="hype-train-meter-glow absolute inset-0 rounded-full"
        // Overhang wide enough for the whole blur to fade out inside it,
        // so the clip never shows as an edge; its rounded end stops
        // under the train's body, never ahead of the train.
        style={{ clipPath: `inset(-14px calc(${100 - shown}% + 8px) -14px -14px round 999px)` }}
        aria-hidden
      />
      <div className="hype-train-meter absolute inset-0 overflow-hidden rounded-full">
        <div
          className={`hype-train-meter-fill absolute inset-0 ${themed ? 'hype-train-progress-themed' : 'hype-train-progress-rainbow'}`}
          style={{ clipPath: `inset(0 ${100 - shown}% 0 0 round 999px)` }}
        >
          <span className="hype-train-shimmer" aria-hidden />
        </div>
        {sheenId !== null && <span key={sheenId} className="hype-train-sheen" aria-hidden />}
      </div>
      {/* The train rides the fill's leading edge like a comet: a flash at its
          nose, a tapering trail and a few sparks behind it. All of it is
          carried by a full-width rail moved on a transform; the trail is no
          longer than the fill. */}
      {shown > 0 && (
        <div
          className="hype-train-tip-rail pointer-events-none absolute inset-0"
          style={{ transform: `translateX(${shown - 100}%)` }}
          aria-hidden
        >
          <span className="hype-train-comet" style={{ maxWidth: `${shown}%` }} />
          <span className="hype-train-sparks" style={{ maxWidth: `${shown}%` }}>
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="hype-train-flash" />
          <RiderTrain />
        </div>
      )}
    </div>
  );
}

/** The card's corner and frost (the glaze rounds to a pill on its own). */
const CARD_STYLE = { borderRadius: 12, '--glaze-frost': '24%' } as CSSProperties;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** How warm the timer runs as a level's window closes, from the seconds
 *  left: 0 (calm) above HEAT_WARM_S, rising to 1 (the warning amber) at
 *  HEAT_HOT_S, then to 2 (red) at HEAT_RED_S. It moves a little every second,
 *  and each step is blended over that second, so the color never jumps. */
const HEAT_WARM_S = 60;
const HEAT_HOT_S = 20;
const HEAT_RED_S = 5;
function heatFor(secondsLeft: number): number {
  if (secondsLeft >= HEAT_WARM_S) return 0;
  if (secondsLeft >= HEAT_HOT_S) return (HEAT_WARM_S - secondsLeft) / (HEAT_WARM_S - HEAT_HOT_S);
  if (secondsLeft >= HEAT_RED_S) return 1 + (HEAT_HOT_S - secondsLeft) / (HEAT_HOT_S - HEAT_RED_S);
  return 2;
}
/** The color at `heat` from a calm `base`: mixed in oklab, so blue to amber
 *  to red passes through clean hues instead of muddy ones. */
function heatColor(heat: number, base: string): string {
  if (heat <= 0) return base;
  if (heat <= 1) return `color-mix(in oklab, var(--color-warning) ${(heat * 100).toFixed(1)}%, ${base})`;
  return `color-mix(in oklab, var(--color-error) ${((heat - 1) * 100).toFixed(1)}%, var(--color-warning))`;
}

/** Time left: the chip's own outline is the countdown, a lit line that
 *  starts full at the top center and drains back to it, clockwise, as time
 *  runs out, warming from the bar's blue through amber to red. The outline is
 *  a path traced around the chip's measured box. */
function DrainClock({ time, frac, heat, rowH }: { time: string; frac: number; heat: number; rowH: string }) {
  const t = useT();
  const label = t('hype-train-banner-time-left', { time });
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox((b) => (b && b.w === el.offsetWidth && b.h === el.offsetHeight ? b : { w: el.offsetWidth, h: el.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  let d = '';
  if (box) {
    const i = 0.75;
    const x0 = i;
    const y0 = i;
    const x1 = box.w - i;
    const y1 = box.h - i;
    const r = (y1 - y0) / 2;
    const cx = box.w / 2;
    d = `M${cx} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}H${x0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z`;
  }
  return (
    <span
      ref={ref}
      className={`hype-train-need hype-train-clock relative flex ${rowH} shrink-0 items-center rounded-full px-[9px] text-[11px] font-semibold tabular-nums`}
      style={{ color: heatColor(heat, 'var(--color-text-primary)') }}
      aria-label={label}
    >
      {box && (
        <svg
          className="hype-train-clock-line pointer-events-none absolute inset-0 overflow-visible"
          width={box.w}
          height={box.h}
          style={{ color: heatColor(heat, 'var(--hype-clock-base)') }}
          aria-hidden
        >
          <path d={d} fill="none" strokeWidth="1.5" className="hype-train-clock-track" />
          <path
            d={d}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 * (1 - frac)}
            className="hype-train-clock-left"
          />
        </svg>
      )}
      <span className="relative" aria-hidden>
        {time}
      </span>
    </span>
  );
}

interface MarkArt {
  url: string | null;
  /** The ask has answered (with art or without). */
  settled: boolean;
}

/** The train's mark at the head of the label: Twitch's own art for the type
 *  (Rust's look `icon`, from Twitch's CDN, never bundled), shown once it has
 *  loaded; our train glyph for a plain train, while the art loads, and if it
 *  fails. A 14 px slot either way, so nothing shifts when the art arrives. */
function TrainMark({ icon, themed }: { icon: string | null; themed: boolean }) {
  const [state, setState] = useState<{ url: string | null; loaded: boolean; failed: boolean }>({ url: icon, loaded: false, failed: false });
  const current = state.url === icon ? state : { url: icon, loaded: false, failed: false };
  const showArt = !!icon && current.loaded && !current.failed;
  return (
    <span className="hype-train-mark-slot relative flex h-3.5 w-3.5 shrink-0 items-center justify-center" aria-hidden>
      {!showArt && (
        <svg className={`h-[11px] w-[13px] ${themed ? 'hype-train-type' : 'text-textSecondary'}`} viewBox="0 0 15 13" fill="none">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M4.10001 0.549988H2.40001V4.79999H0.700012V10.75H1.55001C1.55001 11.6889 2.31113 12.45 3.25001 12.45C4.1889 12.45 4.95001 11.6889 4.95001 10.75H5.80001C5.80001 11.6889 6.56113 12.45 7.50001 12.45C8.4389 12.45 9.20001 11.6889 9.20001 10.75H10.05C10.05 11.6889 10.8111 12.45 11.75 12.45C12.6889 12.45 13.45 11.6889 13.45 10.75H14.3V0.549988H6.65001V2.24999H7.50001V4.79999H4.10001V0.549988ZM12.6 9.04999V6.49999H2.40001V9.04999H12.6ZM9.20001 4.79999H12.6V2.24999H9.20001V4.79999Z"
            fill="currentColor"
          />
        </svg>
      )}
      {icon && !current.failed && (
        <img
          key={icon}
          src={icon}
          alt=""
          className={`absolute inset-0 h-3.5 w-3.5 object-contain ${showArt ? '' : 'opacity-0'}`}
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={() => setState({ url: icon, loaded: true, failed: false })}
          onError={() => setState({ url: icon, loaded: false, failed: true })}
        />
      )}
    </span>
  );
}

/** A train kind's mark (Twitch's own art from its CDN, Rust's look). It keeps
 *  its 14 px slot whether or not the art has loaded, so the row never shifts,
 *  and a failed load leaves the slot empty rather than a broken image. */
function KindMark({ url, label, className = '' }: { url: string; label?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`hype-train-kind-mark flex h-3.5 w-3.5 shrink-0 items-center justify-center ${className}`}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {!failed && (
        <img src={url} alt="" className="h-3.5 w-3.5 object-contain" referrerPolicy="no-referrer" draggable={false} onError={() => setFailed(true)} />
      )}
    </span>
  );
}

/** The subs mark in the need chip: Twitch's gift sub art (the Sub Gifter
 *  badge), the same art chat's gift notices wear (ChatMessage's
 *  SubGiftIcon), from the global badge cache every chat connection fills.
 *  A drawn gift stands in only until that cache has loaded; the banner
 *  re-renders each second with its countdown, so the art arrives on its own. */
function SubMark() {
  const art = parseBadges('sub-gifter/1')[0]?.info?.image_url_2x as string | undefined;
  return art ? (
    <img src={art} alt="" className="h-3 w-3 shrink-0 object-contain" draggable={false} />
  ) : (
    <Gift size={11} weight="fill" className="hype-train-sub-gift shrink-0" />
  );
}

/** Twitch's still Cheer gem for `amount` bits in the channel's cheer set,
 *  the gem the wallet wears (grey, purple, green, blue or red by tier), from
 *  Rust (`bits_gem`, an in-memory lookup). Between amounts the last gem stays
 *  up, so a new count never blinks it. */
function useBitsGem(login: string | undefined, amount: number): MarkArt {
  const key = login ? `${login.toLowerCase()}:${amount}` : '';
  const [held, setHeld] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!key || !login || amount <= 0) return;
    let cancelled = false;
    void invoke<string | null>('bits_gem', { channelLogin: login, amount })
      .then((url) => {
        if (!cancelled) setHeld({ key, url: url || null });
      })
      .catch((err) => {
        Logger.warn('[HypeTrain] bits gem:', err);
        if (!cancelled) setHeld({ key, url: null });
      });
    return () => {
      cancelled = true;
    };
  }, [key, login, amount]);
  return held ? { url: held.url, settled: true } : { url: null, settled: false };
}

/** The bits mark in the need chip: Twitch's gem for the amount; a blank while
 *  it is asked for; the drawn standard gem only when the channel's cheer set
 *  is not known. */
function BitsMark({ gem }: { gem: MarkArt }) {
  if (gem.url) {
    return <img src={gem.url} alt="" className="h-3 w-3 shrink-0 object-contain" referrerPolicy="no-referrer" draggable={false} />;
  }
  if (!gem.settled) return <span className="h-3 w-3 shrink-0" />;
  return <BitsGem />;
}

/** A drawn standard purple bits gem, for a channel whose cheer set is not
 *  known yet. */
function BitsGem() {
  return (
    <svg className="h-[11px] w-[11px] shrink-0" viewBox="0 0 16 16" aria-hidden>
      <path d="M8 1 14.5 6.6 8 15 1.5 6.6Z" fill="#9147ff" />
      <path d="M8 1 11.2 6.6H4.8Z" fill="#c9a8ff" />
      <path d="M4.8 6.6H11.2L8 15Z" fill="#7a2ff0" />
    </svg>
  );
}

/** The hype train glyph riding the bar, mirrored so its smokestack leads
 *  the way it travels (left to right). Its wheels sit on the track. */
function RiderTrain() {
  return (
    <svg className="hype-train-rider" viewBox="0 0 15 13" fill="none">
      <path fillRule="evenodd" clipRule="evenodd" d="M4.10001 0.549988H2.40001V4.79999H0.700012V10.75H1.55001C1.55001 11.6889 2.31113 12.45 3.25001 12.45C4.1889 12.45 4.95001 11.6889 4.95001 10.75H5.80001C5.80001 11.6889 6.56113 12.45 7.50001 12.45C8.4389 12.45 9.20001 11.6889 9.20001 10.75H10.05C10.05 11.6889 10.8111 12.45 11.75 12.45C12.6889 12.45 13.45 11.6889 13.45 10.75H14.3V0.549988H6.65001V2.24999H7.50001V4.79999H4.10001V0.549988ZM12.6 9.04999V6.49999H2.40001V9.04999H12.6ZM9.20001 4.79999H12.6V2.24999H9.20001V4.79999Z" fill="currentColor" />
    </svg>
  );
}

/** The level number, rolling up inside its own line when it changes. */
function LevelNumber({ level, instant, rowH }: { level: number; instant: boolean; rowH: string }) {
  return (
    <span className={`relative inline-flex ${rowH} overflow-hidden align-top tabular-nums`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={level}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={instant ? { duration: 0 } : { duration: 0.34, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {level}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The words cross at a steady reading pace, whatever their length or the
 *  strip's width, within these bounds; the celebration ends as they leave. */
const WORDS_PX_PER_S = 95;
const WORDS_MIN_MS = 4500;
const WORDS_MAX_MS = 9500;
/** How long still words (motion off or reduced) stand. */
const STILL_MS = 5000;

/** The level-up words. They glide in from the right and leave on the left
 *  once, behind soft edge fades, and `onDone` fires as they leave, so they
 *  are never cut off. With motion off or reduced they stand still in the
 *  middle, ending in an ellipsis if they do not fit. */
function LevelUpWords({
  level,
  message,
  headline,
  still,
  lead,
  onDone,
}: {
  level: number;
  message: string;
  /** In place of "Level n!": a kind's kickoff ("The Heist Is On!"). */
  headline?: string;
  still: boolean;
  lead: string;
  onDone: () => void;
}) {
  const t = useT();
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [run, setRun] = useState<{ from: number; to: number; ms: number } | null>(null);
  useLayoutEffect(() => {
    if (still) return;
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    const from = box.clientWidth;
    const to = -text.scrollWidth;
    const ms = Math.min(WORDS_MAX_MS, Math.max(WORDS_MIN_MS, ((from - to) / WORDS_PX_PER_S) * 1000));
    setRun({ from, to, ms });
  }, [still, message, level, headline]);
  const words = headline ? (
    <span className="hype-train-words-lead">{headline}</span>
  ) : (
    <>
      <span className="hype-train-words-lead">{t('hype-train-banner-level-up-lead', { level })}</span> {message}
    </>
  );
  if (still) {
    // Centered when they fit; otherwise they start at the left and end in an
    // ellipsis, so "Level n!" is always whole.
    return (
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <span className={`min-w-0 max-w-full truncate text-[12.5px] font-extrabold ${lead} text-textPrimary`}>{words}</span>
      </div>
    );
  }
  return (
    <div ref={boxRef} className="hype-train-words absolute inset-0 overflow-hidden" aria-live="polite">
      <span
        ref={textRef}
        className={`absolute left-0 top-0 whitespace-nowrap text-[12.5px] font-extrabold ${lead} text-textPrimary ${
          run ? 'animate-hype-marquee' : 'invisible'
        }`}
        style={
          run
            ? ({
                '--hype-from': `${run.from}px`,
                '--hype-to': `${run.to}px`,
                '--hype-dur': `${run.ms}ms`,
              } as CSSProperties)
            : undefined
        }
        onAnimationEnd={(e) => {
          if (e.animationName === 'hype-marquee') onDone();
        }}
      >
        {words}
      </span>
    </div>
  );
}
