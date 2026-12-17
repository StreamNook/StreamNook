// The bar over the message box while a reply is being written, the same on
// every surface (main chat, MultiNook, combined chat, Mod Room, phones): a
// thread-line elbow rising from the box, who you are replying to drawn the way
// their chat row draws them (badges, then the name in its 7TV paint or color,
// through the pinned message's chatter look), and one line of what they said,
// emotes included. When the reply starts, the answered words glide from their
// row into that line (chat/replyThread); Motion Off and Performance mode show
// the bar at once.
import { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { usePerformanceQuiet } from '../../utils/lowPower';
import type { BackendChatMessage, MessageSegment } from '../../services/twitchChat';
import type { ProviderId } from '../../types/providers';
import { useT } from '../../i18n';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { ProviderMark } from '../ProviderLogo';
import { Tooltip } from '../ui/Tooltip';
import { PinnedChatter } from './PinnedChatter';
import { glideIntoReplyBar, quoteInk, themeBackground } from './replyThread';

export interface ReplyContextProps {
  username: string;
  /** The message being answered, when chat still holds it. */
  row: BackendChatMessage | null;
  /** The answered words when there is no row to draw them from (Mod Room). */
  quote?: string;
  /** The answered author's chat color when there is no row to draw them from. */
  color?: string;
  /** Set when the reply goes to another platform's room or another channel. */
  source?: { provider: ProviderId; channelName: string };
  onCancel: () => void;
  /** The phone's composer: roomier type and touch-sized cancel. */
  phone?: boolean;
}

// A "/me" line arrives wrapped as SOH "ACTION " ... SOH; quote just its words.
const SOH = String.fromCharCode(1);
export const actionText = (content: string) =>
  content.startsWith(`${SOH}ACTION `) && content.endsWith(SOH) ? content.slice(8, -1) : content;

/** The quoted message on one line: words as text, emotes and emoji as small
 *  pictures, everything else by its text. */
function Quote({ segments, content }: { segments?: MessageSegment[]; content: string }) {
  const blurUnlisted = useAppStore((s) => s.settings.chat_design?.blur_unlisted_7tv_emotes ?? false);
  if (!segments || segments.length === 0) return <>{content}</>;
  return (
    <>
      {segments.map((s, i) => {
        if (s.type === 'emote' || s.type === 'emoji') {
          const isBlurred = blurUnlisted && s.type === 'emote' && Boolean(s.is_unlisted);
          if (isBlurred) {
            return (
              <span
                key={i}
                data-unlisted-blurred="true"
                className="mx-px inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15 align-middle"
              >
                <img
                  src={s.local_path || s.emote_url}
                  alt={s.content}
                  draggable={false}
                  className="inline-block h-[1.25em] w-auto align-middle"
                  style={{ filter: 'blur(5px)', transform: 'scale(1.08)' }}
                />
              </span>
            );
          }
          return (
            <img
              key={i}
              src={s.type === 'emote' ? s.local_path || s.emote_url : s.emoji_url}
              alt={s.content}
              draggable={false}
              className="mx-px inline-block h-[1.25em] w-auto align-middle"
              style={{ marginTop: '-0.15em' }}
            />
          );
        }
        return <span key={i}>{s.content}</span>;
      })}
    </>
  );
}

export function ReplyContextCard({ username, row, quote: quoteText, color, source, onCancel, phone = false }: ReplyContextProps) {
  const t = useT();
  const motionOff = useAppStore((s) => s.settings.motion_mode) === 'off';
  const performanceQuiet = usePerformanceQuiet();
  const adjustNameColor = useNameColorAdjust();
  const instant = motionOff || performanceQuiet;
  const [enter] = useState(() => !instant);
  const provider: ProviderId = row?.provider ?? 'twitch';
  const userId = row ? row.tags?.['user-id'] || row.user_id || '' : '';
  const channelId = row?.tags?.['source-room-id'] || row?.tags?.['room-id'];
  const badges = row?.badges.map((b) => ({ set_id: b.name, version: b.version }));
  const quote = row ? actionText(row.content).trim() : (quoteText ?? '').trim();
  const quoteRef = useRef<HTMLDivElement>(null);
  const rowId = row?.id ?? '';
  const rowContent = row ? actionText(row.content) : '';

  useLayoutEffect(() => {
    const el = quoteRef.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth) el.setAttribute('data-fits', '');
    else el.removeAttribute('data-fits');
  }, [quote]);

  useLayoutEffect(() => {
    if (!enter || !rowId || !quoteRef.current) return;
    glideIntoReplyBar(rowId, rowContent, quoteRef.current);
  }, [enter, rowId, rowContent]);

  const nameColor = adjustNameColor(row?.color || row?.tags?.color || color);
  const nameInk = (nameColor && quoteInk(nameColor, themeBackground())) ?? 'var(--color-text-primary)';
  return (
    <div
      data-reply-card=""
      data-enter={enter ? '' : undefined}
      data-phone={phone ? '' : undefined}
      className={`sn-reply-bar relative flex items-center gap-2 ${phone ? 'px-3.5 pt-2' : 'mb-1.5 pl-2'}`}
    >
      <span aria-hidden className="relative block shrink-0 self-stretch" style={{ width: 14 }}>
        <span className="sn-elbow" />
      </span>
      <div className="min-w-0 flex-1" style={{ fontSize: phone ? 13.5 : 12.5, lineHeight: 1.45 }}>
        <div data-bar-head="" className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
          <span className="shrink-0 text-textSecondary">{t('chat-reply-replying-to')}</span>
          {row ? (
            <PinnedChatter
              provider={provider}
              userId={userId}
              name={row.display_name || row.username}
              login={row.username}
              shownName={row.metadata?.shown_name}
              color={row.color || row.tags?.color}
              badges={badges}
              channelId={channelId}
              variant="line"
              nameClassName="min-w-0 truncate font-bold"
            />
          ) : (
            <span className="min-w-0 truncate font-bold" style={{ color: nameInk }}>
              {username.replace(/^@+/, '')}
            </span>
          )}
          {/* Where it goes, the moment the reply is aimed somewhere other
              than the channel on screen, rather than a surprise after sending. */}
          {source && (
            <span className="inline-flex min-w-0 shrink items-center gap-1 text-textSecondary">
              {t('chat-reply-on')}
              <ProviderMark provider={source.provider} size={12} />
              <span className="truncate text-textPrimary">{source.channelName}</span>
            </span>
          )}
        </div>
        {quote && (
          <div
            ref={quoteRef}
            data-bar-quote=""
            className="sn-reply-bar-quote overflow-hidden whitespace-nowrap text-textSecondary"
            style={{ fontSize: phone ? 13 : 12 }}
          >
            {row ? <Quote segments={row.segments} content={quote} /> : quote}
          </div>
        )}
      </div>
      <span data-bar-cancel="" className={phone ? 'mr-px' : 'mr-[5px]'}>
        <Tooltip content={t('chat-reply-cancel')} side="top" disabled={phone}>
          <button
            type="button"
            aria-label={t('chat-reply-cancel')}
            onClick={onCancel}
            className="flex shrink-0 items-center justify-center rounded-full text-textSecondary transition-colors hover:bg-white/[0.08] hover:text-textPrimary active:text-textPrimary"
            style={{ width: phone ? 34 : 28, height: phone ? 34 : 28 }}
          >
            <X size={phone ? 15 : 13} weight="bold" />
          </button>
        </Tooltip>
      </span>
    </div>
  );
}
