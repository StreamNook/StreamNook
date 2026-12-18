// The results of an Emote Chest opening: the new emotes as cards (identical
// pulls grouped, rarest first as Rust sends them), duplicates as chips, the
// bonus progress, Rust's late line, Share into the channel's chat and Done.
// A reel can stand above it (`reel`, ChestReel); the results wait for the
// `results` phase, or show at once when there is no reel, and a click while it
// spins jumps there. A Divine card catches one foil sweep (`.sn-legendary-foil`).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ChatCircle, Check, CircleNotch, ShareNetwork, WarningCircle } from 'phosphor-react';
import { useT } from '../../i18n';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { EmoteChestGlyph } from '../icons/EmoteChestGlyph';
import { useThemeDark } from '../../mobile/chat/overVideo';
import { useStillChat } from '../../utils/lowPower';
import { IMG_DECODING } from '../../utils/platform';
import { twitchEmoteImageUrl } from '../../utils/legendaryName';
import { mayTakeFocus, type ChestResults, type ResultPull } from '../../services/legendaryChests';
import { LegendaryName, LegendaryTierWord } from './LegendaryName';
import type { ChestPhase } from './useChestOpenFlow';

export interface ChestRevealProps {
  results: ChestResults | null;
  phase: Exclude<ChestPhase, 'idle'>;
  reel?: ReactNode;
  shareAllowed: boolean;
  onSkip: () => void;
  onDone: () => void;
  onChanged: () => void;
  onInsert?: (token: string) => void;
}

type ShareStep = { state: 'idle' | 'sending' | 'shared'; error: string | null };

function PullCard({
  pull,
  still,
  dark,
  onUse,
}: {
  pull: ResultPull;
  still: boolean;
  dark: boolean;
  onUse?: (token: string) => void;
}) {
  const t = useT();
  const baseClass = `sn-legendary-ring flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-2 pb-2.5 pt-3${pull.tier === 'divine' ? ' sn-legendary-foil' : ''}`;
  const body = (
    <>
      <img
        src={twitchEmoteImageUrl(pull.id, { still, dark, tier: '3x' })}
        alt=""
        draggable={false}
        decoding={IMG_DECODING}
        referrerPolicy="no-referrer"
        className="h-14 w-14 object-contain"
      />
      <span className="flex max-w-full items-baseline gap-1 text-[12.5px] font-semibold text-textPrimary">
        <span className="min-w-0 truncate">
          <LegendaryName name={pull.token} legendary={{ tier: pull.tier, family: pull.family }} />
        </span>
        {pull.count > 1 && (
          <span className="shrink-0 tabular-nums text-textSecondary" data-legendary-count="">
            {`×${pull.count}`}
          </span>
        )}
      </span>
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase leading-none tracking-wider">
        <LegendaryTierWord tier={pull.tier} />
        {pull.new && (
          <span className="text-textSecondary" data-legendary-new="">
            {t('legendary-new')}
          </span>
        )}
      </span>
    </>
  );

  if (onUse) {
    return (
      <button
        type="button"
        onClick={() => onUse(pull.token)}
        aria-label={`${pull.token}, ${t('legendary-reel-use-in-chat')}`}
        data-legendary-pull={pull.id}
        data-tier={pull.tier}
        className={`${baseClass} cursor-pointer transition-transform hover:scale-[1.02] focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/70`}
      >
        {body}
      </button>
    );
  }

  return (
    <div data-legendary-pull={pull.id} data-tier={pull.tier} className={baseClass}>
      {body}
    </div>
  );
}

function DuplicateChip({ pull, still, dark }: { pull: ResultPull; still: boolean; dark: boolean }) {
  const t = useT();
  return (
    <span
      data-legendary-duplicate={pull.id}
      className="inline-flex items-center gap-1.5 rounded-full bg-glass-raised/60 py-1 pl-1 pr-2.5"
    >
      <img
        src={twitchEmoteImageUrl(pull.id, { still, dark, tier: '2x' })}
        alt={pull.token}
        draggable={false}
        decoding={IMG_DECODING}
        referrerPolicy="no-referrer"
        className="h-6 w-6 object-contain"
      />
      <span className="text-[12px] font-medium text-textSecondary">{t('legendary-duplicate')}</span>
      {pull.count > 1 && <span className="text-[12px] tabular-nums text-textSecondary">{`×${pull.count}`}</span>}
    </span>
  );
}

export function ChestReveal({
  results,
  phase,
  reel,
  shareAllowed,
  onSkip,
  onDone,
  onChanged,
  onInsert,
}: ChestRevealProps) {
  const t = useT();
  const dark = useThemeDark();
  const still = useStillChat();
  const rootRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const [share, setShare] = useState<ShareStep>({ state: 'idle', error: null });
  const showResults = !reel || phase === 'results';
  const ready = showResults && !!results;

  useEffect(() => {
    if (!ready) return;
    const root = rootRef.current?.closest('[data-legendary-collection]') ?? rootRef.current;
    if (mayTakeFocus(root, document.activeElement)) doneRef.current?.focus({ preventScroll: true });
  }, [ready]);

  const sendShare = () => {
    if (share.state !== 'idle') return;
    setShare({ state: 'sending', error: null });
    invoke('share_legendary_pulls')
      .then(() => setShare({ state: 'shared', error: null }))
      .catch((err: unknown) => {
        setShare({ state: 'idle', error: typeof err === 'string' ? err : String(err) });
        onChanged();
      });
  };

  const shareLabel = shareAllowed ? (results?.share_label ?? null) : null;
  const featuredEmote = results?.pulls[0] ?? results?.duplicates[0] ?? null;
  const insertAndFinish = onInsert
    ? (token: string) => {
        onInsert(token);
        onDone();
      }
    : undefined;

  return (
    <div
      ref={rootRef}
      className="flex flex-col gap-4"
      data-legendary-reveal=""
      data-phase={phase}
      onClick={showResults ? undefined : onSkip}
      aria-busy={!ready || !!results?.provisional || undefined}
    >
      {reel && <div data-legendary-reel="">{reel}</div>}
      {showResults &&
        (results ? (
          <div className="flex flex-col gap-4" data-legendary-results="">
            <div className="flex items-center gap-2.5">
              <EmoteChestGlyph variant="artwork" open active size={28} className="shrink-0" />
              <h3 className="min-w-0 text-[14px] font-semibold leading-snug text-textPrimary">{results.summary}</h3>
            </div>
            {results.pulls.length > 0 && (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
                {results.pulls.map((pull) => (
                  <PullCard key={pull.id} pull={pull} still={still} dark={dark} onUse={insertAndFinish} />
                ))}
              </div>
            )}
            {results.duplicates.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {results.duplicates.map((pull) => (
                  <DuplicateChip key={pull.id} pull={pull} still={still} dark={dark} />
                ))}
              </div>
            )}
            {(results.bonus_line || results.late_line) && (
              <div className="flex flex-col gap-1.5 text-[12.5px] leading-snug text-textSecondary">
                {results.bonus_line && <p data-legendary-bonus="">{results.bonus_line}</p>}
                {results.late_line && <p data-legendary-late="">{results.late_line}</p>}
              </div>
            )}
            {share.error && (
              <p role="alert" className="flex items-start gap-1.5 text-[12px] leading-snug text-textSecondary">
                <WarningCircle size={14} weight="fill" className="mt-px shrink-0 text-warning" />
                {share.error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {insertAndFinish && featuredEmote && (
                <button
                  type="button"
                  onClick={() => insertAndFinish(featuredEmote.token)}
                  data-legendary-use-in-chat=""
                  className={`${GLAZE_PILL} inline-flex h-8 shrink-0 items-center gap-1.5 px-3 text-[13px]`}
                >
                  <ChatCircle size={14} weight="bold" aria-hidden />
                  <span>{t('legendary-reel-use-in-chat')}</span>
                </button>
              )}
              {shareLabel && (
                <button
                  type="button"
                  onClick={sendShare}
                  disabled={share.state !== 'idle'}
                  aria-busy={share.state === 'sending' || undefined}
                  data-legendary-share=""
                  className={`${GLAZE_PILL} inline-flex h-8 min-w-0 items-center gap-1.5 px-3.5 text-[13px]`}
                >
                  {share.state === 'shared' ? (
                    <Check size={14} weight="bold" aria-hidden />
                  ) : share.state === 'sending' ? (
                    <CircleNotch size={14} className="animate-spin" aria-hidden />
                  ) : (
                    <ShareNetwork size={14} aria-hidden />
                  )}
                  <span className="truncate">{shareLabel}</span>
                </button>
              )}
              <button
                ref={doneRef}
                type="button"
                onClick={onDone}
                data-legendary-done=""
                className={`${ACCENT_BUTTON} inline-flex h-8 shrink-0 items-center px-5 !text-[13px]`}
                style={ACCENT_FILL}
              >
                {t('legendary-done')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-12" role="status" data-legendary-waiting="">
            <EmoteChestGlyph variant="artwork" chestKind="paid" active size={64} className="animate-pulse" />
          </div>
        ))}
    </div>
  );
}
