// How you read in a chat line: the badges you wear drawn by chat's own badge
// renderer (its order, its +N fold at your limit), your painted name, and the
// look being hovered in Customize (or the one you wear). It reads the hovered
// look from its own small store, so the pointer crossing the picker rows
// repaints this line alone.
import { useMemo, useState, type ReactNode } from 'react';
import { useFreshIds } from '../../../hooks/useFreshIds';
import { ExternalLink, Pencil, RotateCcw } from 'lucide-react';
import { AtmosphereBackground } from '../../AtmosphereBackground';
import { ChatBadgeIcons, type ResolvedTwitchBadge, type SevenTvBadgeLike } from '../../chat/ChatBadgeIcons';
import { useBadgeOrder } from '../../../hooks/useBadgeOrder';
import { Tooltip } from '../../ui/Tooltip';
import { computePaintStyle } from '../../../services/seventvService';
import { paintSwapStyle } from '../../../services/paintStyle';
import { getAtmosphere, type Atmosphere } from '../../../services/atmospheres';
import type { ThirdPartyBadge } from '../../../services/badgeService';
import { previewEmoteUrl, rollPreviewChat, tokenizePreviewText, type PreviewEmote } from '../../../utils/previewChat';
import { badgeFoldLimit } from '../../../utils/badgeFold';
import { useAppStore } from '../../../stores/AppStore';
import { features } from '../../../features';
import type { SevenTVPaint } from '../../../types';
import type { ChatIdentityBadge } from '../../../types/profileView';
import { useHoveredTheme } from './profilePreview';
import { useT } from '../../../i18n';

interface Props {
  profileTheme: string;
  chatAtmosphere: boolean;
  canPaint: boolean;
  atmUnlocked: (a: Atmosphere) => boolean;
  onGetSupport: (tier: 'supporter' | 'subscriber') => void;
  /** Your user id while you are a StreamNook member (draws your badge). */
  memberId: string | null;
  /** The StreamNook badge design you wear, so changing it plays the swap. */
  memberBadge: string | null | undefined;
  /** The Twitch global badge you wear. */
  twitchBadge: ChatIdentityBadge | undefined;
  seventvBadge: SevenTvBadgeLike | null | undefined;
  /** The chat-client badges you show. */
  thirdParty: readonly ThirdPartyBadge[];
  displayName: string;
  paint: SevenTVPaint | null;
  chatColor?: string | null;
  emotes: PreviewEmote[];
}

const CUSTOM_PREVIEW_KEY = 'streamnook_profile_chat_preview_text';

function loadCustomPreviewText(): string {
  try {
    return localStorage.getItem(CUSTOM_PREVIEW_KEY) ?? '';
  } catch {
    return '';
  }
}

export function ProfileChatPreview({
  profileTheme,
  chatAtmosphere,
  canPaint,
  atmUnlocked,
  onGetSupport,
  memberId,
  memberBadge,
  twitchBadge,
  seventvBadge,
  thirdParty,
  displayName,
  paint,
  chatColor,
  emotes,
}: Props) {
  const t = useT();
  const hovered = useHoveredTheme();
  // What you wear, one id per cosmetic, so the piece you just picked plays its
  // swap and the rest hold still. The ids match ChatBadgeIcons' slot ids, with
  // the StreamNook slot carrying its design.
  const snId = memberId ? `sn-${memberBadge ?? ''}` : null;
  const paintId = `paint-${paint?.id ?? 'none'}`;
  const fresh = useFreshIds([
    twitchBadge ? `tw-${twitchBadge.id}/${twitchBadge.version}` : '',
    seventvBadge ? `7tv-${seventvBadge.id}` : '',
    ...thirdParty.map((b) => `tp-${b.provider}-${b.id}`),
    snId ?? '',
    paintId,
  ].filter(Boolean));
  const wrapSlot = (id: string, node: ReactNode) => {
    const key = id === 'sn' ? (snId ?? id) : id;
    return (
      <span key={key} className={fresh.has(key) ? 'sn-cosmetic-swap' : 'inline-flex'}>
        {node}
      </span>
    );
  };
  // Your fold limit from Chat settings, so the line folds like your chat does.
  const foldLimit = badgeFoldLimit(useAppStore((s) => s.settings?.chat_design?.badge_fold_limit));
  // Your badge order (SN-296), so the line orders badges as your chat does.
  const badgeRank = useBadgeOrder();
  // Your paint shadow setting, so the name glows as it does in your chat.
  const shadowMode = useAppStore((s) => s.settings?.cosmetics?.paint_shadows) ?? 'all';
  // The worn Twitch badge in the shape chat rows carry; the key is the one the
  // badge art cache uses, so the line draws the disk copy chat would.
  const twitchBadges = useMemo<ResolvedTwitchBadge[]>(
    () =>
      twitchBadge
        ? [
            {
              key: `${twitchBadge.id}/${twitchBadge.version}`,
              info: {
                id: twitchBadge.version,
                title: twitchBadge.title,
                image_url_1x: twitchBadge.image_url,
                image_url_4x: twitchBadge.image_url,
              },
            },
          ]
        : [],
    [twitchBadge],
  );
  const activeId = hovered ?? profileTheme;
  const atm = getAtmosphere(activeId);
  // The preview shows what chat will show, so it drops the wash when the
  // member keeps their atmosphere out of chat. Busy washes (Midnight) get the
  // frosted readability block real chat uses.
  const chatAtm = chatAtmosphere ? atm : null;
  const frost = !!chatAtm?.chatFrost;
  const locked = atm ? !atmUnlocked(atm) : activeId === 'paint' ? !canPaint : false;
  // An Atmosphere needs Subscriber; a 7TV paint background only Supporter.
  const lockTier: 'supporter' | 'subscriber' = atm ? 'subscriber' : 'supporter';
  // A fresh sample line each time the previewed look changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const line = useMemo(() => rollPreviewChat(emotes, t), [activeId, emotes, t]);
  const [customText, setCustomText] = useState<string>(loadCustomPreviewText);
  const [editing, setEditing] = useState(false);
  const customTrimmed = customText.trim();
  const customTokens = useMemo(
    () => (customTrimmed ? tokenizePreviewText(customTrimmed, emotes) : []),
    [customTrimmed, emotes],
  );

  const updateCustomText = (next: string) => {
    setCustomText(next);
    try {
      if (next.trim()) localStorage.setItem(CUSTOM_PREVIEW_KEY, next);
      else localStorage.removeItem(CUSTOM_PREVIEW_KEY);
    } catch {
      // Ignore storage quota or private-mode failures.
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 max-w-[402px] px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-textMuted">{t('profile-chat-preview-title')}</span>
          {locked && (
            <button
              type="button"
              onClick={() => onGetSupport(lockTier)}
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-200/90 transition-colors hover:bg-amber-400/25"
            >
              {lockTier === 'supporter' ? t('profile-chat-preview-get-supporter') : t('profile-chat-preview-get-subscriber')}
              <ExternalLink size={9} className="opacity-70" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1">
          {customTrimmed && (
            <Tooltip content={t('profile-chat-preview-reset-tooltip')} side="top">
              <button
                type="button"
                onClick={() => {
                  updateCustomText('');
                  setEditing(false);
                }}
                aria-label={t('profile-chat-preview-reset-aria')}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-textMuted hover:bg-glass hover:text-textPrimary transition-colors"
              >
                <RotateCcw size={10} />
                {t('common-reset')}
              </button>
            </Tooltip>
          )}
          <Tooltip content={editing ? t('profile-chat-preview-hide-custom') : t('profile-chat-preview-customize')} side="top">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editing}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                editing || customTrimmed
                  ? 'bg-accent/15 text-accent'
                  : 'text-textMuted hover:bg-glass hover:text-textPrimary'
              }`}
            >
              <Pencil size={10} />
              {t('common-custom')}
            </button>
          </Tooltip>
        </div>
      </div>

      {editing && (
        <div className="max-w-[402px]">
          <input
            type="text"
            value={customText}
            onChange={(e) => updateCustomText(e.target.value)}
            maxLength={240}
            placeholder={t('profile-chat-preview-input-placeholder')}
            aria-label={t('profile-chat-preview-input-aria')}
            className="w-full rounded-lg border border-borderSubtle bg-glass/60 px-2.5 py-1.5 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
          />
        </div>
      )}

      {/* Real chat sizes, capped at a real chat column (~402px). Inline flow so
          a long message wraps to the left edge like a real row; the min height
          gives an atmosphere two lines to read in. */}
      <div
        className="relative isolate w-full max-w-[402px] overflow-hidden rounded-lg border border-borderSubtle"
        style={{ paddingLeft: 18, paddingRight: 18, paddingTop: 7, paddingBottom: 7, minHeight: 60 }}
      >
        {chatAtm && <AtmosphereBackground atm={chatAtm} variant="chat" />}
        <div
          className={`relative text-sm leading-relaxed ${
            frost
              ? `inline-block max-w-[calc(100%+0.75rem)] rounded-md px-1.5 -mx-1.5 py-0.5 ${features.richAtmospheres ? 'atm-frost' : 'atm-frost atm-frost--flat'}`
              : ''
          }`}
        >
          <span className={`mr-1.5 align-middle text-[11px] ${chatAtm ? 'text-white/55' : 'text-textMuted'}`}>3:45</span>
          <span className="sn-badge-strip mr-1.5">
            <ChatBadgeIcons
              twitchBadges={twitchBadges}
              seventvBadge={seventvBadge}
              thirdPartyBadges={thirdParty}
              streamNookMemberId={memberId}
              foldLimit={foldLimit}
              keyPrefix="profile-preview"
              rank={badgeRank}
              wrapSlot={wrapSlot}
            />
          </span>
          <span
            key={paintId}
            className={`align-middle font-semibold ${fresh.has(paintId) ? 'sn-cosmetic-swap sn-cosmetic-swap--name' : ''}`}
            style={
              paint
                ? paintSwapStyle(computePaintStyle(paint as never, chatColor || '#9146FF', shadowMode))
                : chatColor
                  ? { color: chatColor }
                  : undefined
            }
          >
            {displayName}
          </span>
          <span className={`align-middle ${chatAtm ? 'text-white/90' : 'text-textSecondary'}`}>
            {' '}
            {customTrimmed
              ? customTokens.map((tok, i) =>
                  tok.kind === 'text' ? (
                    <span key={i}>{tok.value}</span>
                  ) : (
                    <Tooltip key={`${tok.emote.id}-${i}`} content={tok.emote.name}>
                      <img
                        src={previewEmoteUrl(tok.emote.id)}
                        alt={tok.emote.name}
                        className="mx-0.5 inline-block h-6 w-auto align-middle object-contain"
                        onError={(ev) => {
                          (ev.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </Tooltip>
                  ),
                )
              : (
                <>
                  {line.text}
                  {line.emotes.map((e, i) => (
                    <Tooltip key={`${e.id}-${i}`} content={e.name}>
                      <img
                        src={previewEmoteUrl(e.id)}
                        alt={e.name}
                        className="mx-0.5 inline-block h-6 w-auto align-middle object-contain"
                        onError={(ev) => {
                          (ev.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </Tooltip>
                  ))}
                </>
              )}
          </span>
        </div>
      </div>
    </div>
  );
}
