// The channel wallet: everything the viewer can spend in this channel, in one
// place beside the message box. It grew out of the channel points button and
// keeps everything that button showed (the channel's points icon, the balance
// on the button or on hover, the bonus chest, the "+N"), and now holds bits
// too. Rust owns every number (channel_state: points, the bits face and the
// last gain in each); this only draws them.
//
// `WalletFace` sits in the composer row. `WalletMenu` opens above the whole
// composer, like the insert menu: Points (the rewards menu) and Bits (the
// cheer picker), with the switcher at the bottom when the channel has both.
// `WalletSheet` is the same two tabs inside the phone's bottom sheet, its
// switcher on top.
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { usePerformanceQuiet } from '../../utils/lowPower';
import { AnimatePresence, motion } from 'framer-motion';
import ChannelPointsMenu from '../ChannelPointsMenu';
import { ChannelPointsIcon } from '../ChannelPointsIcon';
import { Tooltip } from '../ui/Tooltip';
import { BitsPane } from './BitsPane';
import { MenuSwitcher, type MenuSwitcherTab } from './MenuSwitcher';
import { SegmentedControl, type Segment } from '../../mobile/ui/SegmentedControl';
import { SplitWalletGlyph, WalletChestGlyph } from './SplitWalletGlyph';
import { useFitAbove } from '../../hooks/useFitAbove';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useAppStore } from '../../stores/AppStore';
import { getBitsState, type BitsState } from '../../services/bitsService';
import { formatShortCount } from '../../utils/streamStats';
import type { ChannelBitsFace, WalletGain } from '../../types';
import { bitsOn } from '../../utils/wallet';
import { useT, type TranslateFn } from '../../i18n';
import { useFormat } from '../../i18n/format';

/** The channel's points as the wallet shows them; null = points off here. */
export interface WalletPoints {
  balance: number | null;
  name: string | null;
  iconUrl: string | null;
  loading: boolean;
  lastGain: WalletGain | null;
}

/** `always`: balances on the button. `hover`: on hover only. */
export type WalletBalanceMode = 'always' | 'hover';
/** Which gains get a "+N". */
export type WalletGains = 'all' | 'chest';

const glow = 'transition-all duration-200 group-hover:drop-shadow-[0_0_6px_color-mix(in_srgb,var(--color-accent-neon)_85%,transparent)]';

function PointsGlyph({ iconUrl, name, size, className = '' }: { iconUrl: string | null; name: string | null; size: number; className?: string }) {
  const t = useT();
  return iconUrl ? (
    <img src={iconUrl} alt={name || t('channel-wallet-channel-points')} style={{ width: size, height: size }} className={`flex-shrink-0 ${className}`} />
  ) : (
    <ChannelPointsIcon size={size} className={`flex-shrink-0 ${className}`} />
  );
}

function Gem({ url, size, className = '' }: { url: string | null; size: number; className?: string }) {
  return url ? <img src={url} alt="" style={{ width: size, height: size }} className={`flex-shrink-0 object-contain ${className}`} /> : null;
}

interface Pop {
  key: string;
  amount: number;
  kind: 'points' | 'bits';
  /** A bonus chest: the pill says so. */
  chest: boolean;
}

/** The seq last seen for one currency: null until its first answer arrived.
 *  The first answer is a baseline, so a gain recorded before this face
 *  existed (an earlier window, a remount) never plays. */
type Seen = { points: number | null; bits: number | null };

/** The "+N" queue: every new gain Rust reports joins it, one plays at a time. */
function useGainPops(
  pointsGain: WalletGain | null,
  pointsReady: boolean,
  bitsGain: WalletGain | null,
  bitsReady: boolean,
  gains: WalletGains,
  hideBitsBalance: boolean,
) {
  const [seen, setSeen] = useState<Seen>({ points: null, bits: null });
  const [queue, setQueue] = useState<Pop[]>([]);
  const [recent, setRecent] = useState<WalletGain | null>(null);
  const [prevHideBits, setPrevHideBits] = useState(hideBitsBalance);
  if (hideBitsBalance !== prevHideBits) {
    setPrevHideBits(hideBitsBalance);
    if (hideBitsBalance) {
      setQueue((q) => (q.some((p) => p.kind === 'bits') ? q.filter((p) => p.kind !== 'bits') : q));
    }
  }
  const next: Seen = {
    points: pointsReady ? pointsGain?.seq ?? 0 : seen.points,
    bits: bitsReady ? bitsGain?.seq ?? 0 : seen.bits,
  };
  if (next.points !== seen.points || next.bits !== seen.bits) {
    setSeen(next);
    const fresh: Pop[] = [];
    if (pointsGain && seen.points !== null && next.points !== null && next.points > seen.points) {
      if (gains === 'all' || pointsGain.chest)
        fresh.push({ key: `p${next.points}`, amount: pointsGain.amount, kind: 'points', chest: pointsGain.chest });
      if (pointsGain.reason) setRecent(pointsGain);
    }
    if (!hideBitsBalance && bitsGain && gains === 'all' && seen.bits !== null && next.bits !== null && next.bits > seen.bits) {
      fresh.push({ key: `b${next.bits}`, amount: bitsGain.amount, kind: 'bits', chest: false });
    }
    if (fresh.length) setQueue((q) => [...q, ...fresh]);
  }
  const head = (hideBitsBalance ? queue.find((p) => p.kind !== 'bits') : queue[0]) ?? null;
  const headKey = head?.key;
  useEffect(() => {
    if (!headKey) return;
    // Long enough to read without hunting for it.
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), 2800);
    return () => window.clearTimeout(t);
  }, [headKey]);
  // The reason stays on the hover card for five minutes after the gain.
  const recentSeq = recent?.seq;
  useEffect(() => {
    if (!recentSeq) return;
    const t = window.setTimeout(() => setRecent((r) => (r?.seq === recentSeq ? null : r)), 5 * 60_000);
    return () => window.clearTimeout(t);
  }, [recentSeq]);
  return { pop: head, recent };
}

function HoverCard({ points, bits, recent }: { points: WalletPoints | null; bits: ChannelBitsFace | null; recent: WalletGain | null }) {
  const t = useT();
  const fmt = useFormat();
  return (
    <div className="flex flex-col gap-1">
      {points && (
        <div className="flex items-center gap-1.5">
          <PointsGlyph iconUrl={points.iconUrl} name={points.name} size={14} className={points.iconUrl ? '' : 'text-accent-neon'} />
          {points.loading ? (
            <span className="text-sm text-textSecondary">{t('common-loading')}</span>
          ) : points.balance !== null ? (
            <span className="text-sm font-bold tabular-nums text-accent-neon">{fmt.number(points.balance)}</span>
          ) : (
            <span className="text-sm text-textSecondary">--</span>
          )}
          {points.name && points.balance !== null && <span className="text-xs text-textSecondary">{points.name}</span>}
        </div>
      )}
      {points && recent && (
        <span className="pl-5 text-[11.5px] leading-tight text-textSecondary">
          +{fmt.number(recent.amount)} {recent.reason}
        </span>
      )}
      {bits && (
        <div className="flex items-center gap-1.5">
          <Gem url={bits.gem_url} size={14} />
          {bits.balance !== null ? (
            <span className="text-sm font-bold tabular-nums text-textPrimary">{fmt.number(bits.balance)}</span>
          ) : (
            <span className="text-sm text-textSecondary">--</span>
          )}
          <span className="text-xs text-textSecondary">{t('channel-wallet-bits-unit')}</span>
        </div>
      )}
    </div>
  );
}

// A bouncy rise: it overshoots a touch, so it reads as a reward landing.
const POP_IN = { type: 'spring', stiffness: 420, damping: 15, mass: 0.8 } as const;
// A contour in the theme's own ground so it reads over any chat or art on
// dark and light themes alike, and a glow of its own color so it catches the
// eye.
const GAIN_TEXT: CSSProperties = {
  textShadow:
    '0 1px 2px color-mix(in srgb, var(--color-background) 90%, transparent), 0 0 1px var(--color-background), 0 0 10px color-mix(in srgb, currentColor 45%, transparent), 0 0 22px color-mix(in srgb, currentColor 25%, transparent)',
};
// The pop rises over live chat, where a contour alone lost to busy rows (text
// and emotes right behind the digits). A soft plate in the theme's ground sits
// behind it, nearly opaque so nothing reads through, with a hairline of the
// gain's color. No blur: it moves the whole time it shows.
const GAIN_PLATE: CSSProperties = {
  background: 'color-mix(in srgb, var(--color-background) 96%, transparent)',
  boxShadow:
    '0 0 0 1px color-mix(in srgb, currentColor 28%, transparent), 0 4px 14px color-mix(in srgb, #000 35%, transparent)',
};
// The pill tucking back into the button: it gathers speed as it goes.
const TUCK = { duration: 0.3, ease: [0.5, 0, 0.75, 0] } as const;
// The ring goes out as the pill lands in the button.
const RING = { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: 0.2 } as const;
const ROLL_EASE = [0.2, 0.9, 0.25, 1] as const;
const SPIN = { duration: 0.6, delay: 0.08, ease: 'easeOut' } as const;
const NOW = { duration: 0 } as const;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** "+N" whose digits roll up to their value inside their own line, the way
 *  the paused chat's counter counts; each later digit lands a beat after the
 *  one before, separators stand still. Read aloud as the plain number. */
function RollingGain({ amount, instant }: { amount: number; instant: boolean }) {
  const fmt = useFormat();
  const text = fmt.number(amount);
  let order = 0;
  return (
    <>
      <span className="sr-only">+{text}</span>
      <span aria-hidden className="inline-flex">
        <span>+</span>
        {[...text].map((ch, i) => {
          if (!/\d/.test(ch)) return <span key={i}>{ch}</span>;
          const step = order++;
          return (
            <span key={i} className="inline-block h-[1em] overflow-hidden">
              <motion.span
                className="flex flex-col"
                initial={instant ? false : { y: '0em' }}
                animate={{
                  y: `${-Number(ch)}em`,
                  transition: instant ? NOW : { duration: 0.52 + step * 0.14, delay: 0.12, ease: ROLL_EASE },
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1em]">
                    {d}
                  </span>
                ))}
              </motion.span>
            </span>
          );
        })}
      </span>
    </>
  );
}

/** A gain springs up just over the wallet button, chat-sized and bright: the
 *  channel's own points icon (or the bits gem) turns once, "+N" rolls up to
 *  its value, "BONUS" for a chest; then the pill tucks back into the button
 *  and a soft ring goes out around it as it lands. Over everything at the
 *  message box's edge, the drops lip included. Motion Off and Performance
 *  mode show and hide it in place. */
function GainPop({ pop, points, gemUrl }: { pop: Pop | null; points: WalletPoints | null; gemUrl: string | null }) {
  const t = useT();
  const motionOff = useAppStore((s) => s.settings.motion_mode) === 'off';
  const performanceQuiet = usePerformanceQuiet();
  const instant = motionOff || performanceQuiet;
  const isPoints = pop?.kind === 'points';
  return (
    <>
      <AnimatePresence>
        {pop && !instant && (
          <motion.span
            key={`${pop.key}-ring`}
            aria-hidden
            // Unseen while the pill shows; it plays as the pill tucks in.
            initial={{ opacity: 0 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: [0.75, 0], scale: [0.85, 1.55], transition: RING }}
            className={`pointer-events-none absolute inset-0 rounded-full border-2 ${isPoints ? 'border-accent-neon/70' : 'border-textPrimary/50'}`}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {pop && (
          <motion.span
            key={pop.key}
            // It rises a short hop over the button, staying beside the gain it
            // reports, and grows rightward from the button, which sits at the
            // column's left edge, so nothing is cut off. It leaves the way it
            // came: back down into the button.
            initial={{ opacity: 0, y: 10, scale: 0.6 }}
            animate={{ opacity: 1, y: -8, scale: 1, transition: instant ? NOW : POP_IN }}
            exit={{ opacity: 0, y: 14, scale: 0.35, transition: instant ? NOW : TUCK }}
            aria-live="polite"
            className="pointer-events-none absolute bottom-full left-0 z-[60] mb-1 origin-bottom-left select-none"
          >
            <span
              className={`flex items-center gap-1 whitespace-nowrap rounded-full py-[3px] pl-1 pr-2 leading-none ${isPoints ? 'text-accent-neon' : 'text-textPrimary'}`}
              style={GAIN_PLATE}
            >
              <motion.span
                className="flex"
                initial={instant ? false : { rotate: 0 }}
                animate={{ rotate: instant ? 0 : 360, transition: instant ? NOW : SPIN }}
              >
                {isPoints ? (
                  <PointsGlyph iconUrl={points?.iconUrl ?? null} name={points?.name ?? null} size={15} className={points?.iconUrl ? '' : 'text-accent-neon'} />
                ) : (
                  <Gem url={gemUrl} size={14} />
                )}
              </motion.span>
              <span
                className={`text-[14px] font-extrabold tabular-nums tracking-tight ${isPoints ? 'text-accent-neon' : 'text-textPrimary'}`}
                style={GAIN_TEXT}
              >
                <RollingGain amount={pop.amount} instant={instant} />
              </span>
              {pop.chest && (
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-textPrimary" style={GAIN_TEXT}>
                  {t('channel-wallet-bonus')}
                </span>
              )}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}

interface FaceProps {
  points: WalletPoints | null;
  bits: ChannelBitsFace | null | undefined;
  mode: WalletBalanceMode;
  gains: WalletGains;
  hideBitsBalance?: boolean;
  open: boolean;
  onToggle: () => void;
  /** A bonus chest waiting while auto-collect is off: the face becomes it. */
  chest: { onClaim: () => void; claiming: boolean } | null;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

/** The wallet button in the composer row. */
export function WalletFace({
  points,
  bits: bitsFace,
  mode,
  gains,
  hideBitsBalance = false,
  open,
  onToggle,
  chest,
  buttonRef,
}: FaceProps) {
  const t = useT();
  const fmt = useFormat();
  const bits = bitsOn(bitsFace);
  const visibleBits = hideBitsBalance ? null : bits;
  const { pop, recent } = useGainPops(
    points?.lastGain ?? null,
    !!points && !points.loading,
    bits?.last_gain ?? null,
    !!bits,
    gains,
    hideBitsBalance,
  );
  const always = mode === 'always';
  const pointsCount = always && points?.balance != null;
  const bitsCount = always && visibleBits?.balance != null;
  const known = points ? points.balance !== null : visibleBits?.balance != null;
  const label = fmt.list(
    [
      points && points.balance !== null
        ? t('channel-wallet-points-label', { amount: fmt.number(points.balance), name: points.name || t('channel-wallet-points-name') })
        : null,
      visibleBits && visibleBits.balance !== null ? t('channel-wallet-bits-label', { amount: fmt.number(visibleBits.balance) }) : null,
    ].filter((part): part is string => !!part),
    'unit',
  );

  return (
    <div className="relative flex-shrink-0 self-center flex items-center">
      {chest ? (
        <Tooltip content={t('channel-wallet-claim-bonus')} side="top">
          <button
            onClick={chest.onClaim}
            disabled={chest.claiming}
            aria-label={t('channel-wallet-claim-aria')}
            className="sn-composer-tool chest-attention flex items-center justify-center w-9 h-9 transition-opacity duration-200 disabled:opacity-50"
          >
            <WalletChestGlyph />
          </button>
        </Tooltip>
      ) : (
        <Tooltip
          content={points || visibleBits ? <HoverCard points={points} bits={visibleBits} recent={recent} /> : t('channel-wallet-wallet')}
          side="top"
          delay={0}
          disabled={open}
        >
          <button
            ref={buttonRef}
            type="button"
            onClick={onToggle}
            aria-label={label ? t('channel-wallet-wallet-with', { label }) : t('channel-wallet-wallet')}
            aria-expanded={open}
            className={`sn-composer-tool group flex items-center justify-center h-9 gap-1.5 transition-all duration-200 ${
              pointsCount || bitsCount ? 'px-1.5' : 'w-9'
            } ${open || known ? 'text-accent-neon' : 'text-textSecondary hover:text-accent-neon'}`}
          >
            {points && bits?.gem_url ? (
              // Bits live here too: points and the gem share one split glyph.
              <SplitWalletGlyph
                points={(size) => <PointsGlyph iconUrl={points.iconUrl} name={points.name} size={size} />}
                pointsIcon={points.iconUrl}
                gemUrl={bits.gem_url}
                className={glow}
              />
            ) : points ? (
              <PointsGlyph iconUrl={points.iconUrl} name={points.name} size={18} className={glow} />
            ) : (
              <Gem url={bits?.gem_url ?? null} size={18} className={glow} />
            )}
            {/* Short forms beside the icon; the hover card keeps the exact numbers. */}
            {pointsCount && (
              <span className="sn-composer-points-count text-[12px] font-semibold tabular-nums leading-none whitespace-nowrap">
                {formatShortCount(points!.balance!)}
              </span>
            )}
            {bitsCount && (
              <span className="sn-composer-points-count sn-wallet-bits flex items-center gap-1.5">
                {/* Points, then Bits, in the glyph's own order: the glyph is the key. */}
                {points && <span className="h-3.5 w-px bg-textSecondary/35" aria-hidden="true" />}
                <span className="text-[12px] font-semibold tabular-nums leading-none whitespace-nowrap text-textPrimary">
                  {formatShortCount(visibleBits!.balance!)}
                </span>
              </span>
            )}
          </button>
        </Tooltip>
      )}
      <GainPop pop={pop} points={points} gemUrl={bits?.gem_url ?? null} />
    </div>
  );
}

type Tab = 'points' | 'bits';

/** The Bits tab's picker for a channel, read when the tab first shows and
 *  kept with its channel. Rust keeps the balance current through the wallet's
 *  face, so that number wins over the copy from when it opened. */
function useBitsPicker(channelLogin: string, channelId: string, active: boolean, liveBalance: number | null | undefined) {
  const key = `${channelLogin}|${channelId}`;
  const [bitsFor, setBitsFor] = useState<{ key: string; state: BitsState } | null>(null);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    getBitsState(channelLogin, channelId)
      .then((state) => {
        if (!cancelled) setBitsFor({ key: `${channelLogin}|${channelId}`, state });
      })
      .catch(() => {
        if (!cancelled) setBitsFor(null);
      });
    return () => {
      cancelled = true;
    };
  }, [active, channelLogin, channelId]);
  const state = bitsFor?.key === key ? bitsFor.state : null;
  return state ? { ...state, balance: liveBalance ?? state.balance } : null;
}

const walletTabs = (points: WalletPoints | null, bits: ChannelBitsFace | null, t: TranslateFn): MenuSwitcherTab<Tab>[] => [
  ...(points
    ? [{
        key: 'points' as const,
        label: t('channel-wallet-points'),
        icon: <PointsGlyph iconUrl={points.iconUrl} name={points.name} size={15} />,
      }]
    : []),
  ...(bits ? [{ key: 'bits' as const, label: 'Bits', icon: <Gem url={bits.gem_url} size={15} /> }] : []),
];

/** The tab to show: the one picked, unless the channel no longer has it. */
const shownTab = (tab: Tab, points: WalletPoints | null, bits: ChannelBitsFace | null): Tab =>
  tab === 'bits' && !bits ? 'points' : tab === 'points' && !points ? 'bits' : tab;

function BitsLoading() {
  const t = useT();
  return (
    <div className="flex h-40 items-center justify-center" aria-busy="true" aria-label={t('channel-wallet-loading-bits')}>
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
    </div>
  );
}

interface MenuProps {
  channelLogin: string;
  channelId: string;
  points: WalletPoints | null;
  bits: ChannelBitsFace | null | undefined;
  onClose: () => void;
  /** The face's button: pressing it is its own toggle, not an outside click. */
  ignoreRef: RefObject<HTMLElement | null>;
  onPointsRefresh: () => void | Promise<void>;
  onEmotesChange?: () => void;
  /** Puts a cheermote word in the message box. */
  onInsert: (text: string) => void;
}

const MENU_MAX_PX = 440;

/** The wallet menu, full composer width above the box. Mount it only while open. */
export function WalletMenu({ channelLogin, channelId, points, bits: bitsFace, onClose, ignoreRef, onPointsRefresh, onEmotesChange, onInsert }: MenuProps) {
  const t = useT();
  const bits = bitsOn(bitsFace);
  const [tab, setTab] = useState<Tab>(points ? 'points' : 'bits');
  const shown = shownTab(tab, points, bits);
  const menuRef = useRef<HTMLDivElement>(null);
  const motionOff = useAppStore((s) => s.settings.motion_mode) === 'off';
  useFitAbove(menuRef, true, MENU_MAX_PX);
  const bitsState = useBitsPicker(channelLogin, channelId, shown === 'bits', bits?.balance);

  // A press outside closes it. The Points tab backs out of its own views on
  // Escape; the Bits tab has none, so Escape closes.
  const markInside = useOutsidePress(true, [menuRef, ignoreRef], onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && shown === 'bits') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, shown]);

  const tabs = walletTabs(points, bits, t);

  return (
    <motion.div
      ref={menuRef}
      onPointerDownCapture={markInside}
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98 }}
      transition={motionOff ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' }}
      // glass-flyout: this can open over live video, and its base stays
      // readable at every Glassiness.
      className="glass-flyout absolute bottom-full left-0 right-0 mb-2 flex flex-col overflow-hidden z-[60] origin-bottom-left !p-0"
      style={{ maxHeight: MENU_MAX_PX }}
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        {shown === 'points' && points ? (
          <ChannelPointsMenu
            variant="pane"
            channelLogin={channelLogin}
            channelId={channelId}
            currentBalance={points.balance}
            customPointsName={points.name}
            customPointsIconUrl={points.iconUrl}
            onClose={onClose}
            onBalanceUpdate={onPointsRefresh}
            onEmotesChange={onEmotesChange}
          />
        ) : bitsState ? (
          <BitsPane
            state={bitsState}
            onInsert={(text) => {
              onInsert(text);
              onClose();
            }}
          />
        ) : (
          <BitsLoading />
        )}
      </div>
      {tabs.length > 1 && <MenuSwitcher label={t('channel-wallet-wallet')} tabs={tabs} value={shown} onChange={setTab} />}
    </motion.div>
  );
}

interface SheetProps {
  channelLogin: string;
  channelId: string;
  points: WalletPoints | null;
  bits: ChannelBitsFace | null | undefined;
  onClose: () => void;
  onPointsRefresh: () => void | Promise<void>;
  onEmotesChange?: () => void;
  onInsert: (text: string) => void;
}

/** The phone's wallet: the same two tabs as the desktop menu, inside the
 *  host's bottom sheet, the switcher on top as the iPhone's wallet has it. It
 *  scrolls away with the content, so nothing ever scrolls under it. */
export function WalletSheet({ channelLogin, channelId, points, bits: bitsFace, onClose, onPointsRefresh, onEmotesChange, onInsert }: SheetProps) {
  const t = useT();
  const sheetTabs: Segment<Tab>[] = [
    { value: 'points', label: t('channel-wallet-points') },
    { value: 'bits', label: 'Bits' },
  ];
  const bits = bitsOn(bitsFace);
  const [tab, setTab] = useState<Tab>(points ? 'points' : 'bits');
  const shown = shownTab(tab, points, bits);
  const bitsState = useBitsPicker(channelLogin, channelId, shown === 'bits', bits?.balance);
  return (
    // pt-2: the sheet's grabber gets the same room below it as above it.
    <div className="flex flex-col pt-2">
      {points && bits && (
        <div className="mb-4">
          <SegmentedControl<Tab> label={t('channel-wallet-wallet')} segments={sheetTabs} value={shown} onChange={setTab} fill />
        </div>
      )}
      {shown === 'points' && points ? (
        <ChannelPointsMenu
          variant="sheet"
          channelLogin={channelLogin}
          channelId={channelId}
          currentBalance={points.balance}
          customPointsName={points.name}
          customPointsIconUrl={points.iconUrl}
          onClose={onClose}
          onBalanceUpdate={onPointsRefresh}
          onEmotesChange={onEmotesChange}
        />
      ) : bitsState ? (
        <BitsPane
          variant="sheet"
          state={bitsState}
          onInsert={(text) => {
            onInsert(text);
            onClose();
          }}
        />
      ) : (
        <BitsLoading />
      )}
    </div>
  );
}
