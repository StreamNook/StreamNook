// The channel's Twitch Charity fundraiser as a card of the top-of-chat stack
// (the `charity` kind of services/chat_top_stack.rs): one strip with the
// charity, what has been raised and Donate, or open with "Fundraising for" and
// the charity, the progress toward the goal and Donate. Rust reads the campaign
// and words every amount (services/charity.rs, channel_state's charity section)
// and lays the card out: it steps out while a hype train, poll, prediction,
// drop or mention card is up, comes back after, and never opens by itself.
// Donate opens Twitch's own page in the signed-in panel (`open_charity_window`);
// the amount, payment and checkout are all Twitch's.
//
// The desktop chat (ChatWidget) and both phone chats (mobile/chat/CharityStackCard)
// draw this one card; on the phones a tap outside the open card folds it.
import { useRef, type MouseEvent as ReactMouseEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ChevronDown } from 'lucide-react';
import type { CharityCampaign } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { Logger } from '../../utils/logger';
import { CharityHeading, CharityMark, CharityProgress } from '../charity/DonateButton';
import { BANNER_STYLE, GLAZE_BANNER, GLAZE_PILL } from '../ui/glazeButtons';
import { StackCard } from './ChatOverlayStack';
import { drawsCard, useCardNote, useCardPresence, type StackCardControl, type StackKind } from './chatTopStack';
import { MARKS_ROOM } from './StackMarks';
import { t as translate, useT } from '../../i18n';

/** The empty part of a progress bar on a chat card (the poll's ShareRow track):
 *  the theme's text tint, so it still reads on a light theme's glass. */
const CARD_TRACK = 'bg-textPrimary/[0.12]';

/** What the card reports to its stack: the campaign's id while Fundraiser card
 *  is on and the chat is the channel's own room (never a VOD's recorded chat),
 *  whether or not the channel is live; null otherwise. */
export function charityStackId(
  campaign: CharityCampaign | null,
  switchedOn: boolean,
  replay: boolean,
): string | null {
  return campaign && switchedOn && !replay ? campaign.id : null;
}

interface CharityStackCardProps {
  /** The chat's channel's campaign from Rust's channel state; null when it runs none. */
  campaign: CharityCampaign | null;
  /** That channel's Twitch login: Donate opens the page for it. */
  login: string | null;
  /** The chat shows a VOD's recorded chat, not the channel's room. */
  replay: boolean;
  stack: StackCardControl;
  measure?: (kind: StackKind, form: 'strip' | 'open' | 'line', height: number) => void;
  /** The phones: a tap outside the open card folds it, as the pinned message does. */
  foldOnOutsideTap?: boolean;
}

export function CharityStackCard({
  campaign,
  login,
  replay,
  stack,
  measure,
  foldOnOutsideTap = false,
}: CharityStackCardProps) {
  const t = useT();
  const switchedOn = useAppStore((s) => s.settings?.chat_design?.fundraiser_card ?? true);
  const id = login ? charityStackId(campaign, switchedOn, replay) : null;
  useCardPresence(stack, id);
  useCardNote(stack, campaign && id !== null ? `${campaign.charity_name} · ${campaign.raised_text}` : null);
  const open = stack.placed && stack.form === 'open';
  const rootRef = useRef<HTMLDivElement>(null);
  const markInside = useOutsidePress(foldOnOutsideTap && open && id !== null, [rootRef], stack.onToggle);

  // Nothing to show, no slot yet, or folded with the others: drawn nowhere. The
  // card stays mounted, so it keeps reporting and its slot comes back with Rust's
  // next answer.
  if (!campaign || !login || id === null || !stack.placed || !drawsCard(stack.form)) return null;

  // Donate never opens or folds the card under it.
  const donate = (e: ReactMouseEvent) => {
    e.stopPropagation();
    invoke<string>('open_charity_window', { channelLogin: login }).catch((err) => {
      Logger.error('[CharityStackCard] Opening the donate page failed:', err);
      useAppStore.getState().addToast(translate('charity-stack-card-open-failed'), 'error');
    });
  };
  const donateLabel = t('charity-stack-card-donate-to', { charity: campaign.charity_name });

  if (!open) {
    // One line, 36 px like every strip of the stack: the charity, how far it is, Donate.
    return (
      <StackCard kind="charity" control={stack} measure={measure}>
        <div
          ref={rootRef}
          onPointerDownCapture={markInside}
          className={`${GLAZE_BANNER} flex h-9 w-full items-center gap-2 overflow-hidden pl-2.5`}
          style={{ ...BANNER_STYLE, paddingRight: `calc(6px + ${MARKS_ROOM})` }}
          data-charity-card={campaign.id}
          data-stack-form="strip"
        >
          <button
            type="button"
            onClick={stack.onToggle}
            aria-expanded={false}
            className="flex h-full min-w-0 flex-1 items-center gap-2 text-left text-[12.5px]"
          >
            <CharityMark campaign={campaign} size={20} />
            <span className="min-w-0 flex-1 truncate font-semibold text-textPrimary">{campaign.charity_name}</span>
            {/* The goal's share as a short inset track, then the amount whole: a
                number never clips, the name gives way first. */}
            {campaign.percent != null && (
              <span className="block w-12 shrink-0">
                <CharityProgress campaign={campaign} trackClassName={CARD_TRACK} />
              </span>
            )}
            <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-textSecondary">
              {campaign.raised_text}
            </span>
            <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-textSecondary" />
          </button>
          <button
            type="button"
            onClick={donate}
            aria-label={donateLabel}
            className={`${GLAZE_PILL} h-6 shrink-0 px-2.5 text-[12px]`}
          >
            {t('charity-stack-card-donate')}
          </button>
        </div>
      </StackCard>
    );
  }

  // Open: the hover card's heading, the progress toward the goal, Donate.
  return (
    <StackCard kind="charity" control={stack} measure={measure} scrollOpen>
      <div
        ref={rootRef}
        onPointerDownCapture={markInside}
        className={`${GLAZE_BANNER} w-full overflow-hidden p-3`}
        style={BANNER_STYLE}
        data-charity-card={campaign.id}
        data-stack-form="open"
      >
        <div className="flex items-center gap-2" style={{ paddingRight: MARKS_ROOM }}>
          <div className="min-w-0 flex-1">
            <CharityHeading campaign={campaign} />
          </div>
          <button
            type="button"
            onClick={stack.onToggle}
            aria-label={t('charity-stack-card-fold')}
            aria-expanded
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-textSecondary hover:bg-white/10"
          >
            <ChevronDown aria-hidden className="h-4 w-4 rotate-180" />
          </button>
        </div>
        <div className="mt-2.5 flex flex-col gap-1.5">
          <CharityProgress campaign={campaign} trackClassName={CARD_TRACK} />
          <div className="flex items-center gap-2">
            {/* Wraps on a narrow column rather than clipping the amounts. */}
            <span className="min-w-0 flex-1 text-[12px] leading-tight tabular-nums text-textSecondary">
              {campaign.progress_text}
            </span>
            <button
              type="button"
              onClick={donate}
              aria-label={donateLabel}
              className={`${GLAZE_PILL} h-7 shrink-0 px-3 text-[12.5px]`}
            >
              {t('charity-stack-card-donate')}
            </button>
          </div>
        </div>
      </div>
    </StackCard>
  );
}

export default CharityStackCard;
