import { useState, useEffect, useSyncExternalStore } from 'react';
import { isChatBackgroundFaint, subscribeTheme, themeVersion } from '../../themes';
import { CHAT_BACKGROUND_FAINT_TAG_KEY } from '../../themes/chatBackgroundStrength';
import { LiveChatPreview } from './LiveChatPreview';
import { useRequestSettingsWide } from './settingsWide';
import type { ChatSubpage } from './settingsTree';
import { invoke } from '@tauri-apps/api/core';
import { X } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { VOTE_CARD_WAITS, voteCardWaits } from '../../utils/voteCards';
import { useClientCapabilities } from '../../stores/clientCapabilitiesStore';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { useAccountRosterStore } from '../../stores/accountRosterStore';
// This panel is genuinely SHARED - both shells render it - so a platform branch
// here is legitimate, unlike in components that only ever run on one platform.
// It hides rows whose backing feature does not exist on Android, so the phone
// settings stop offering knobs that quietly do nothing.
import { IS_MOBILE } from '../../utils/platform';
import { setSettingsFields } from '../../utils/settingsFields';
import { readHoverPauseConfig, RESUME_DELAYS_MS } from '../../utils/hoverPause';
import { BATCH_DURATION_DESCRIPTION, batchDurationLabel } from '../../utils/batchDurationLabel';
import { drawnMessageGap, normalizePaddingStyle, type ChatPaddingStyle } from '../../utils/chatLayoutUtils';
import { CHAT_BACKGROUND_OPTIONS, normalizeChatBackground } from '../../utils/chatBackground';
import { useSettingsFieldDraft } from './useSettingsFieldDraft';
import PanelChannelList from '../plugins/PanelChannelList';
import { Tooltip } from '../ui/Tooltip';
import { Dropdown } from '../ui/Dropdown';
import HighlightPhrasesSettings from './HighlightPhrasesSettings';
import ChatProfilesSettings from './ChatProfilesSettings';
import ChatTranslationSettings from './ChatTranslationSettings';
import BuiltInHighlightsSettings from './BuiltInHighlightsSettings';
import UserHighlightsSettings from './UserHighlightsSettings';
import BadgeHighlightsSettings from './BadgeHighlightsSettings';
import HighlightAppearanceSettings from './HighlightAppearanceSettings';
import StreamNookHighlightsSettings from './StreamNookHighlightsSettings';
import UserOverridesSettings from './UserOverridesSettings';
import UserCommandsSettings from './UserCommandsSettings';
import ChatBurstSettings from './ChatBurstSettings';
import RemindersSettings from './RemindersSettings';
import { SettingsSection, SettingsRow, SegmentedSelect, SwitchList } from './_primitives';
import { useT, t as translate, type TranslateFn } from '../../i18n';
import { useSettingReset } from './settingReset';
import { Toggle } from '../ui/Toggle';
import { usePhonePrefs } from '../../mobile/phonePrefs';
import { sideChatMin } from '../../mobile/watch/sideChat';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { CURRENCY_OPTIONS } from '../../services/currencyService';
import { EVENT_TEMPLATE_EXAMPLES, EVENT_TEMPLATE_EXAMPLE_KEYS, PROVIDER_EVENT_CATEGORIES } from '../overlay/overlayConfig';
import { eventCategoryLabel } from './eventCategoryLabel';
import type {
  ChatBackgroundStyle,
  ChatEventCategory,
  ChatEventSettings,
  CommandFilter,
  DefaultEmoteTab,
  PauseOn,
} from '../../types';
import { MentionPinsBlock } from '../mentions/MentionPins';
import { SAMPLE_PINS } from './pinSamples';
import { Minus, Plus } from 'phosphor-react';
import SpellcheckDictionary from './SpellcheckDictionary';
import IgnoredPhrasesSettings from './IgnoredPhrasesSettings';
import CustomSoundsSettings from './CustomSoundsSettings';
import ImageUploadSettings from './ImageUploadSettings';
import SavedFiltersSettings from './SavedFiltersSettings';
import type {
  UserCardSettings,
  MessageRepeatSettings,
  RepeatDisplayMode,
  RepeatMatchMode,
  YouTubeChatView,
  ChatFilterSettings,
} from '../../types';
import { filterChannelKey } from '../../utils/chatFilters';
import { sevenTvEmoteUrl } from '../../utils/staticEmoteUrl';
import { Logger } from '../../utils/logger';
import { parseKey } from '../../utils/providerKey';
import { CHAT_PROVIDERS, PROVIDERS, type ProviderId } from '../../types/providers';
import { ProviderMark } from '../ProviderLogo';
import { ChatHeaderList, setChatHeaderHidden } from '../chat/ChatHeaderArrange';
import { chatHeaderHidden } from '../chat/chatHeaderLayout';
import EmoteProviderLogo from '../chat/EmoteProviderLogo';
import streamNookMark from '../../assets/streamnook-logo-128.webp';
import chatterinoLogo from '../../assets/chatterino-logo.svg';
import homiesLogo from '../../assets/homies-logo.png';
import moltorinoLogo from '../../assets/moltorino-logo.svg';
import chatsenLogo from '../../assets/chatsen-logo.png';
import chattyLogo from '../../assets/chatty-logo.png';
import dankchatLogo from '../../assets/dankchat-logo.png';
import limerinoLogo from '../../assets/limerino-logo.png';
import jilchatLogo from '../../assets/jilchat-logo.png';
import bchatLogo from '../../assets/bchat-logo.png';
import badgehqLogo from '../../assets/badgehq-logo.png';
import chatleeLogo from '../../assets/chatlee-logo.png';
import { badgeFoldLimit } from '../../utils/badgeFold';
import { BadgeOrderSettings } from './BadgeOrderSettings';
import { resetBadgeVisibility, useBadgeOrderResetArrow } from './badgeOrderEditor';
import { useSmileyStyle } from './useSmileyStyle';
import { SmileyStylePicker } from './SmileyStylePicker';

/** Platforms that can join a combined feed. Derived from the chat-capability
 *  flags rather than hand-listed, so a newly chat-enabled platform appears here
 *  without a second place to remember. Twitch is excluded only as a *companion*
 *  choice when Twitch is what you are watching; the filter is per-row, not here. */
const BLEND_PLATFORMS: ProviderId[] = CHAT_PROVIDERS;

// Muted grey, so the counter reads as chrome rather than competing with the
// message. Matches --color-text-secondary in the default theme.
const REPEAT_DEFAULT_COLOR = '#8b8b8b';

/** How long a pin counts down (SN-284), in minutes of using StreamNook. 0 is
 *  "Until I close them" (a pin with no clock), listed last. Rust keeps 1 to 60. */
const PIN_MINUTES = [1, 2, 5, 10, 15, 30, 60];
const PIN_UNTIL_CLOSED = 0;
/** Most at once (SN-284): Rust keeps 1 to 25; the oldest ends when a new one passes it. */
const PIN_MAX_MIN = 1;
const PIN_MAX_MAX = 25;
const PIN_MAX_DEFAULT = 10;
const PIN_MINUTES_DEFAULT = 1;

const pinMinutesLabel = (m: number, t: TranslateFn): string =>
  m === PIN_UNTIL_CLOSED ? t('chat-settings-pin-until-closed') : t('chat-settings-pin-minutes', { count: m });

/** The Most at once stepper: the number holds its own width, so 9 to 10 never
 *  moves the buttons. */
function PinMaxStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const t = useT();
  const btn =
    'rounded p-1 text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary disabled:cursor-not-allowed disabled:opacity-30';
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className={btn}
        disabled={value <= PIN_MAX_MIN}
        onClick={() => onChange(Math.max(PIN_MAX_MIN, value - 1))}
        aria-label={t('chat-settings-pins-fewer')}
      >
        <Minus size={13} />
      </button>
      <span className="min-w-[2ch] text-center text-[13px] font-medium tabular-nums text-textPrimary" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={btn}
        disabled={value >= PIN_MAX_MAX}
        onClick={() => onChange(Math.min(PIN_MAX_MAX, value + 1))}
        aria-label={t('chat-settings-pins-more')}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}

const noopPin = () => {};

// Rows the user card can show, in the order they appear on the card itself.
// Everything defaults to on; the toggle stores `false` to hide.
const USER_CARD_ROWS: { key: keyof UserCardSettings; title: string; description: string }[] = [
  { key: 'show_join_date', title: 'Join date', description: 'When their Twitch account was created.' },
  { key: 'show_followage', title: 'Following since', description: "When they followed this channel. Twitch shares this with a channel's moderators, and for your own account." },
  { key: 'show_follows_count', title: 'Follow count', description: 'How many channels this person follows.' },
  { key: 'show_chatter_count', title: 'Viewer count', description: "How many people are in this person's own chat right now." },
  { key: 'show_past_subscriber', title: 'Past subscriber', description: 'Total months subscribed, for people who are not subscribed now.' },
  { key: 'show_last_live', title: 'Last live', description: 'When they last streamed, if they ever have.' },
  { key: 'show_relative_time', title: 'Relative dates', description: 'Adds a plain-English age next to dates, so "Mar 3, 2019" also reads "(6y ago)".' },
  { key: 'show_seventv_link', title: '7TV profile link', description: 'A 7TV chip next to their name that opens their 7TV profile in your browser.' },
  { key: 'show_pronouns', title: 'Pronouns', description: 'Their pronouns from pronouns.alejo.io, where chatters set them once for every chat client. One small request per person, cached for six hours. Off by default because it is a third-party lookup.' },
  { key: 'show_notes', title: 'Private notes', description: 'A note only you can see, kept with the user across renames. Handy for moderators.' },
];
import { useChatUserStore } from '../../stores/chatUserStore';
import { getUserCosmetics, computePaintStyle } from '../../services/seventvService';
import { StyledChatName, type NameSeparator, type NameStyle } from '../chat/StyledChatName';
import type { DeletedMessageStyle } from '../chat/deletedMessage';
import type { EmoteWordsLook } from '../chat/emoteWords';
import { BadgeFoldPreview, DeletedMessagePreview, EmoteWordsPreview, EventRowPreview, InboxButtonPreview, MentionPreview, MentionRowPreview, MessageLayoutPreview, RedemptionRowPreview, RoomModesPreview, SettingPreview } from './ChatPreview';
import { DropsChatBarView, previewLine as dropsPreviewLine } from '../chat/DropsChatBar';
import { ProfilePicturePreview } from './ProfilePicturePreview';
import {
  DEFAULT_PROFILE_PICTURE_ANIMATION,
  DEFAULT_PROFILE_PICTURE_SOURCE,
  profilePictureSource,
  type ProfilePictureAnimation,
  type ProfilePictureSource,
} from '../../services/sevenTvPictures';
import { SoundVolume } from './SoundControls';
import { InlineSlider, SubControl, SubControls } from '../plugins/settingsPageKit';
import { CONFETTI_CLEAR_DEFAULT_S, CONFETTI_CLEAR_MAX_S, CONFETTI_CLEAR_MIN_S } from '../../utils/confettiClear';
import { useSoundOptions } from '../../hooks/useSoundOptions';
import { mentionLook, type MentionItalic, type MentionLook, type MentionShape, type MentionWeight } from '../chat/mentionStyle';

// Native color swatch matching the mod-log Log Highlights control: clicking it
// opens the OS picker (always on top, unlike an in-app popover that can render
// behind later settings rows). Its row's reset arrow restores the default.
const ColorSwatch = ({
  value,
  onChange,
  tooltip,
}: {
  value: string;
  onChange: (color: string) => void;
  tooltip: string;
}) => (
  <Tooltip content={tooltip}>
    <input
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-7 w-10 rounded cursor-pointer bg-transparent border border-borderSubtle"
    />
  </Tooltip>
);

// Live preview of how the current user's own name will look in chat with the
// chosen separator + name style, including their selected 7TV paint. Shares
// StyledChatName with the real chat row so the preview can never drift from it.
type PreviewPaint = Awaited<ReturnType<typeof getUserCosmetics>>['data']['paints'][number];

const NamePrefixPreview = ({
  separator,
  nameStyle,
  accentSource,
}: {
  separator: NameSeparator;
  nameStyle: NameStyle;
  accentSource: 'user' | 'theme';
}) => {
  const t = useT();
  const currentUser = useAppStore((s) => s.currentUser);
  const paintShadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const adjustPreviewColor = useNameColorAdjust();
  const fontSize = useAppStore((s) => s.settings.chat_design?.font_size) ?? 14;
  const userId = currentUser?.user_id;
  const storeEntry = useChatUserStore((s) => (userId ? s.users.get(userId) : undefined));
  const [fetchedPaint, setFetchedPaint] = useState<PreviewPaint | null>(null);

  // If chat hasn't already resolved this user's cosmetics (their paint stays
  // undefined in the store until addUser runs), fetch them once so the preview
  // still shows the real paint while sitting in settings.
  useEffect(() => {
    if (!userId || storeEntry?.paint !== undefined) return;
    let cancelled = false;
    getUserCosmetics(userId)
      .then(({ data }) => {
        if (cancelled) return;
        setFetchedPaint(data?.paints?.find((p: { selected?: boolean }) => p.selected) ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, storeEntry?.paint]);

  const name = currentUser?.display_name || currentUser?.username || 'YourName';
  const baseColor = adjustPreviewColor(storeEntry?.color || '#9147ff') ?? '#9147ff';
  const paint = storeEntry?.paint ?? fetchedPaint;
  const nameTextStyle = paint ? computePaintStyle(paint, baseColor, paintShadowMode) : { color: baseColor };
  const accentColor = accentSource === 'theme' ? 'var(--color-accent)' : baseColor;

  return (
    <div className="glass-panel rounded-lg px-3 py-2.5" style={{ fontSize: `${fontSize}px`, lineHeight: 1.5 }}>
      <StyledChatName
        name={name}
        nameTextStyle={nameTextStyle}
        nameStyle={nameStyle}
        separator={separator}
        accentColor={accentColor}
      />
      <span className="text-textPrimary/90" style={{ fontWeight: 'var(--chat-body-weight, 300)' }}>
        {' '}{t('chat-settings-name-preview-sample')}
      </span>
    </div>
  );
};

// Discrete hover-preview sizes (px height of the enlarged card). 'Medium' is
// the default.
const HOVER_SIZE_OPTIONS = [
  { value: 'sm', labelKey: 'settings-opt-small', px: 64 },
  { value: 'md', labelKey: 'settings-opt-medium', px: 96 },
  { value: 'lg', labelKey: 'settings-opt-large', px: 128 },
  { value: 'xl', labelKey: 'settings-opt-huge', px: 160 },
] as const;

type HoverSizeKey = (typeof HOVER_SIZE_OPTIONS)[number]['value'];

// What a phone row shows and resets to when the key is absent: the phone's
// first-run look (models/settings.rs ChatDesignSettings::first_run), so a fresh
// phone reads the value Rust gave it and draws no reset arrow.
const ENTRANCE_FALLBACK = IS_MOBILE ? 'slide' : 'none';
const DELETED_FALLBACK = IS_MOBILE ? 'italic' : 'strikethrough';

const EMOTE_WORDS_OPTIONS: { value: EmoteWordsLook; labelKey: string }[] = [
  { value: 'off', labelKey: 'settings-opt-off' },
  { value: 'under', labelKey: 'settings-opt-under' },
  { value: 'after', labelKey: 'settings-opt-after' },
  { value: 'chips', labelKey: 'settings-opt-chips' },
];

const DELETED_STYLE_OPTIONS: { value: DeletedMessageStyle; labelKey: string }[] = [
  { value: 'strikethrough', labelKey: 'settings-opt-strikethrough' },
  { value: 'dimmed', labelKey: 'settings-opt-dimmed' },
  { value: 'italic', labelKey: 'settings-opt-italic' },
  { value: 'keep', labelKey: 'settings-opt-keep' },
  { value: 'hidden', labelKey: 'settings-opt-hidden' },
];

// A widely-recognized 7TV emote used purely as the live sample so the preview
// renders a real emote with proper upscaling at any size.
const SAMPLE_EMOTE_ID = '01GA29CZ2R000C36HNE7Z0DQXD';
const SAMPLE_EMOTE_NAME = 'KEKW';

const EmoteHoverDemo = ({ hoverSize, emoteScale }: { hoverSize: number; emoteScale: number }) => {
  const t = useT();
  const previewCard = (
    <div className="flex flex-col items-center gap-1.5 py-0.5">
      <img
        src={sevenTvEmoteUrl(SAMPLE_EMOTE_ID, '4x')}
        alt={SAMPLE_EMOTE_NAME}
        className="w-auto object-contain mx-auto drop-shadow-md"
        style={{ height: hoverSize, maxWidth: hoverSize * 2 }}
        referrerPolicy="no-referrer"
      />
      <span className="font-bold text-[13px] leading-tight">{SAMPLE_EMOTE_NAME}</span>
      <span className="text-[10px] text-white/60 leading-tight">7TV</span>
    </div>
  );
  return (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-white/5 bg-black/20 px-4 py-3">
      <span className="select-none text-[12px] text-textSecondary">{t('chat-settings-hover-the-emote')}</span>
      <span className="select-none text-[12px] text-textMuted">&rarr;</span>
      <Tooltip content={previewCard} side="top">
        <img
          src={sevenTvEmoteUrl(SAMPLE_EMOTE_ID, '2x')}
          alt={SAMPLE_EMOTE_NAME}
          className="inline-block w-auto cursor-pointer align-middle transition-transform hover:scale-110"
          style={{ height: `calc(1.75rem * ${emoteScale})` }}
          referrerPolicy="no-referrer"
        />
      </Tooltip>
    </div>
  );
};

/** One edit to a settings list Rust owns (see `edit_settings_list`). A refused
 *  edit, such as a site that is not an address, is shown as a toast; answers
 *  whether the edit went through. */
async function editSettingsList(path: string, edit: Record<string, unknown>): Promise<boolean> {
  try {
    await invoke('edit_settings_list', { path, edit });
    return true;
  } catch (err) {
    useAppStore.getState().addToast(typeof err === 'string' ? err : translate('chat-settings-save-failed'), 'error');
    return false;
  }
}

// Manage the user's own trusted-source list: an add input plus removable chips.
// The built-in allowlist isn't listed (it'd be noise); a short note names the
// kinds of sites that are trusted out of the box. Rust stores what is typed as
// its host, so a pasted URL becomes a clean registrable host, and refuses text
// that is not a site.
const TrustedSourcesEditor = ({ domains }: { domains: string[] }) => {
  const t = useT();
  const [input, setInput] = useState('');
  const pending = input.trim();

  const add = async () => {
    if (!pending) return;
    if (await editSettingsList('chat_design.link_preview_trusted_domains', { op: 'add', item: pending })) {
      setInput('');
    }
  };
  const remove = (host: string) =>
    void editSettingsList('chat_design.link_preview_trusted_domains', { op: 'remove', value: host });

  return (
    <div className="space-y-3">
      <label className="block text-[11px] text-textSecondary">{t('chat-settings-trust-site-label')}</label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void add();
            }
          }}
          placeholder={t('chat-settings-trust-site-placeholder')}
          className="glass-input min-w-0 flex-1 rounded-lg px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted"
        />
        <button
          onClick={() => void add()}
          disabled={!pending}
          className="flex-shrink-0 rounded-lg bg-accent/15 px-3.5 py-2 text-sm font-medium text-accent transition-colors hover:bg-accent/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t('common-add')}
        </button>
      </div>
      {domains.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {domains.map((host) => (
            <span
              key={host}
              className="glass-panel inline-flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1.5 text-xs text-textPrimary"
            >
              {host}
              <button
                onClick={() => remove(host)}
                aria-label={t('chat-settings-trust-site-remove', { host })}
                className="flex h-4 w-4 items-center justify-center rounded-full text-textSecondary transition-colors hover:bg-white/10 hover:text-textPrimary"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[12px] leading-relaxed text-textMuted">
          {t('chat-settings-trust-site-empty')}
        </p>
      )}
    </div>
  );
};

const HiddenNameEditor = ({
  names,
  onAdd,
  onRemove,
}: {
  names: string[];
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
}) => {
  const t = useT();
  const [val, setVal] = useState('');
  const add = () => {
    const n = val.trim();
    if (n) {
      onAdd(n);
      setVal('');
    }
  };
  return (
    <div className="flex flex-col gap-2 w-full max-w-sm">
      <label className="block text-[11px] text-textSecondary">{t('chat-settings-hide-name-label')}</label>
      <div className="flex gap-2">
        <input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
          placeholder={t('chat-settings-hide-name-placeholder')}
          className="flex-1 bg-surface border border-borderSubtle rounded px-2.5 py-1.5 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:border-accent"
        />
        <button
          onClick={add}
          className="px-3 py-1.5 text-sm rounded bg-surface hover:bg-surface-hover text-textPrimary border border-borderSubtle"
        >
          {t('common-add')}
        </button>
      </div>
      {names.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {names.map((n) => (
            <span key={n} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface text-xs text-textPrimary">
              {n}
              <button aria-label={t('chat-settings-hide-name-remove', { name: n })} className="text-textSecondary hover:text-error" onClick={() => onRemove(n)}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const PROVIDER_LABELS: Record<string, string> = { twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', tiktok: 'TikTok' };

const SERVICE_ICONS: Record<string, string> = {
  streamnook: streamNookMark,
  chatterino: chatterinoLogo,
  homies: homiesLogo,
  'homies-custom': homiesLogo,
  moltorino: moltorinoLogo,
  limerino: limerinoLogo,
  jilchat: jilchatLogo,
  bchat: bchatLogo,
  chatsen: chatsenLogo,
  chatty: chattyLogo,
  dankchat: dankchatLogo,
  badgehq: badgehqLogo,
  chatlee: chatleeLogo,
};

/** A badge service's or emote provider's mark, drawn beside its name. The
 *  three emote services are vectors; FFZ takes the text color because its
 *  brand white would vanish on a light theme. */
const ServiceMark = ({ id, size = 13 }: { id: string; size?: number }) => {
  if (id === '7tv' || id === 'bttv' || id === 'ffz') {
    return (
      <span className="flex shrink-0" style={{ width: size, height: size }}>
        <EmoteProviderLogo provider={id} tinted={id !== 'ffz'} className="h-full w-full" />
      </span>
    );
  }
  const src = SERVICE_ICONS[id];
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
};
/** The Reply sound picker's value: a sound of its own, 'none', or 'same'
 *  (follows the mention sound; the older replies switch off reads as 'none'). */
function replySoundChoice(cd: { reply_sound?: string; mention_sound_replies?: boolean }): string {
  const own = cd.reply_sound?.trim();
  if (own) return own;
  return cd.mention_sound_replies === false ? 'none' : 'same';
}

const RESUME_AFTER_OPTIONS = RESUME_DELAYS_MS.map((ms) => ({ value: String(ms), label: `${ms / 1000}s` }));

const ChatSettings = ({
  hidePlacement = false,
  page,
}: {
  hidePlacement?: boolean;
  page?: ChatSubpage;
} = {}) => {
  const show = (subpage: ChatSubpage) => !page || page === subpage;
  const t = useT();
  const livePreview = !IS_MOBILE && !hidePlacement;
  useRequestSettingsWide(livePreview);
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const resetFor = useSettingReset();
  // The account's smiley set lives on Twitch, not in Settings: no reset arrow,
  // and the row is drawn only when Rust has the account's set (the view).
  const smiley = useSmileyStyle();
  const mentionHaptic = usePhonePrefs((s) => s.mentionHaptic);
  const setMentionHaptic = usePhonePrefs((s) => s.setMentionHaptic);
  const chatEvents = settings.chat_events ?? {};
  const setEvents = (patch: Partial<ChatEventSettings>) =>
    updateSettings({ ...settings, chat_events: { ...settings.chat_events, ...patch } });
  const hiddenEvents = chatEvents.hidden_provider_events ?? [];
  const toggleHiddenEvent = (key: string) =>
    void editSettingsList('chat_events.hidden_provider_events', { op: 'toggle', value: key });
  // What this build has, as Rust reports it (client capabilities, and each
  // platform's roster row): a row for a surface or platform it lacks is simply
  // not drawn.
  const caps = useClientCapabilities();
  // Chat Behavior's chat_render rows write one path each (never the whole
  // group, which a popout's stale copy would write back): what the viewer just
  // chose shows until that write is answered.
  const hoverPauseDraft = useSettingsFieldDraft<PauseOn>('chat_render.pause_on');
  const hoverHoldDraft = useSettingsFieldDraft<boolean>('chat_render.pause_hold_while_hovered');
  const resumeAfterDraft = useSettingsFieldDraft<number>('chat_render.pause_resume_ms');
  const smoothDraft = useSettingsFieldDraft<boolean>('chat_render.smooth_scroll_on_resume');
  const scrollbackDraft = useSettingsFieldDraft<number>('chat_render.message_buffer_cap');
  const batchDurationDraft = useSettingsFieldDraft<number>('chat_render.batch_duration_ms');
  const hoverCfg = readHoverPauseConfig(settings.chat_render);
  const hoverOn = (hoverPauseDraft.draft ?? hoverCfg.mode) === 'hover';
  const hoverHold = hoverHoldDraft.draft ?? hoverCfg.holdWhileHovered;
  const resumeAfter = resumeAfterDraft.draft ?? hoverCfg.resumeMs;
  const smoothOn = smoothDraft.draft ?? settings.chat_render?.smooth_scroll_on_resume ?? true;
  const scrollbackMax = IS_MOBILE ? 300 : 1000;
  const scrollback = Math.min(scrollbackMax, scrollbackDraft.draft ?? settings.chat_render?.message_buffer_cap ?? 100);
  const rawBatchDurationMs = batchDurationDraft.draft ?? settings.chat_render?.batch_duration_ms ?? 0;
  const batchDurationMs = Number.isFinite(rawBatchDurationMs)
    ? Math.max(0, Math.min(1000, Math.round(rawBatchDurationMs)))
    : 0;
  const batchLabel = batchDurationLabel(batchDurationMs, t);
  // Twitch's roster row says true on every build; before the roster answers it
  // is assumed, so the Twitch line never blinks in.
  const twitchWatch = useAccountRosterStore((s) => s.roster?.main.find((a) => a.id === 'twitch')?.can_watch ?? true);
  const kickWatch = usePlatformAccountStore((s) => s.kick.canWatch);
  const youtubeWatch = usePlatformAccountStore((s) => s.youtube.canWatch);
  const tiktokWatch = usePlatformAccountStore((s) => s.tiktok.canWatch);
  const watchable: Record<string, boolean> = { twitch: twitchWatch, kick: kickWatch, youtube: youtubeWatch, tiktok: tiktokWatch };
  const canWatch = (provider: string): boolean => watchable[provider] ?? false;
  // A touch has no hover: the phones offer Always and Hidden, and a saved On
  // hover (say, from a desktop backup) reads as Hidden, which is how the phone
  // composer draws it, without rewriting the saved value.
  const walletInline = settings.chat_input?.show_points_balance_inline === true;
  const walletHidden = settings.chat_input?.hide_points_balance === true;
  const walletMode: 'always' | 'hover' | 'hidden' = IS_MOBILE
    ? walletInline && !walletHidden
      ? 'always'
      : 'hidden'
    : walletHidden
      ? 'hidden'
      : walletInline
        ? 'always'
        : 'hover';
  // The option under the pointer in a visual setting, shown in its preview
  // before it is picked; null falls back to the saved value.
  const [deletedHover, setDeletedHover] = useState<DeletedMessageStyle | null>(null);
  const [emoteWordsHover, setEmoteWordsHover] = useState<EmoteWordsLook | null>(null);
  const [entranceHover, setEntranceHover] = useState<'none' | 'fade' | 'slide' | 'rise' | null>(null);
  const [paddingStyleHover, setPaddingStyleHover] = useState<ChatPaddingStyle | null>(null);
  const [backgroundHover, setBackgroundHover] = useState<ChatBackgroundStyle | null>(null);
  useSyncExternalStore(subscribeTheme, themeVersion, themeVersion);
  // Hovering a mention-style option previews it before it is chosen.
  const [mentionHover, setMentionHover] = useState<Partial<MentionLook>>({});
  const hoverMention = <K extends keyof MentionLook>(key: K) => (value: MentionLook[K] | null) =>
    setMentionHover((h) => {
      const next = { ...h };
      if (value === null) delete next[key];
      else next[key] = value;
      return next;
    });
  const mentionSoundOptions = useSoundOptions({ noneLabel: t('chat-settings-no-sound') });
  const soundOptions = useSoundOptions();
  const [eventStyleHover, setEventStyleHover] = useState<'cards' | 'outline' | 'plain' | null>(null);
  const [redemptionStyleHover, setRedemptionStyleHover] = useState<'gradient' | 'solid' | 'edge' | null>(null);
  const [roomModesStyleHover, setRoomModesStyleHover] = useState<'chip' | 'prompt' | null>(null);
  const [glintHover, setGlintHover] = useState<'none' | 'sheen' | 'pulse' | 'chase' | null>(null);
  const [pictureAnimationHover, setPictureAnimationHover] = useState<ProfilePictureAnimation | null>(null);
  const [pictureSourceHover, setPictureSourceHover] = useState<ProfilePictureSource | null>(null);
  const [foldPreview, setFoldPreview] = useState<number | null>(null);
  // The Badge order row's arrow resets the order only; the services' switches
  // reset with the Add-on badges arrow.
  const badgeOrderReset = useBadgeOrderResetArrow();
  const pictureSource = profilePictureSource(settings.cosmetics?.profile_picture_source);
  const savedPictureAnimation = (settings.cosmetics?.profile_picture_animation ??
    DEFAULT_PROFILE_PICTURE_ANIMATION) as ProfilePictureAnimation;
  // A saved On hover draws still on a touch screen, so the phone shows it as Still.
  const pictureAnimation: ProfilePictureAnimation =
    IS_MOBILE && savedPictureAnimation === 'hover' ? 'never' : savedPictureAnimation;
  const [commandDraft, setCommandDraft] = useState('');
  const [commandMode, setCommandMode] = useState<'prefix' | 'exact'>('prefix');
  const commandFilters: CommandFilter[] = settings.chat_filters?.command_filters ?? [];
  const setHideCommands = (hide: boolean) =>
    updateSettings({ ...settings, chat_filters: { ...settings.chat_filters, hide_commands: hide } });
  // Rust trims and caps the pattern; an empty one is not added.
  const addCommandFilter = () => {
    if (!commandDraft.trim()) return;
    void editSettingsList('chat_filters.command_filters', { op: 'add', item: { value: commandDraft, mode: commandMode } });
    setCommandDraft('');
  };
  const removeCommandFilter = (index: number) =>
    void editSettingsList('chat_filters.command_filters', { op: 'remove', index });

  const stored = settings.chat_design;
  const backgroundOptions = CHAT_BACKGROUND_OPTIONS.map((option) => ({
    value: option.value,
    label: t(option.labelKey),
    note: option.value !== 'default' && isChatBackgroundFaint(option.value) ? t(CHAT_BACKGROUND_FAINT_TAG_KEY) : undefined,
  }));
  const cd = {
    show_dividers: stored?.show_dividers ?? true,
    alternating_backgrounds: stored?.alternating_backgrounds ?? false,
    chat_background: normalizeChatBackground(stored?.chat_background),
    message_spacing: stored?.message_spacing ?? 8,
    padding_style: normalizePaddingStyle(stored?.padding_style),
    font_size: stored?.font_size ?? 14,
    activity_font_size: stored?.activity_font_size ?? 14,
    font_weight: stored?.font_weight ?? 400,
    mention_color: stored?.mention_color ?? '#ff4444',
    reply_color: stored?.reply_color ?? '#ff6b6b',
    mention_animation: stored?.mention_animation ?? true,
    mention_hold: stored?.mention_hold ?? false,
    pin_mentions: stored?.pin_mentions ?? false,
    // 0 is "Until I close them" and is kept as is; Rust clamps anything else
    // to 1 to 60 (mention_inbox::pin_window_ms).
    pin_mentions_minutes: stored?.pin_mentions_minutes ?? PIN_MINUTES_DEFAULT,
    pin_mentions_max: Math.min(PIN_MAX_MAX, Math.max(PIN_MAX_MIN, stored?.pin_mentions_max ?? PIN_MAX_DEFAULT)),
    show_timestamps: stored?.show_timestamps ?? false,
    show_timestamp_seconds: stored?.show_timestamp_seconds ?? false,
    timestamp_format: stored?.timestamp_format ?? '12h',
    timestamp_position: stored?.timestamp_position ?? 'inline',
    username_separator: stored?.username_separator ?? (stored?.username_colon ? 'colon' : 'none'),
    username_style: stored?.username_style ?? 'plain',
    username_accent_source: stored?.username_accent_source ?? 'user',
    mod_action_style: stored?.mod_action_style ?? 'buttons',
    emote_scale: stored?.emote_scale ?? 1,
    animate_emotes: stored?.animate_emotes ?? 'always',
    show_chat_gifs: stored?.show_chat_gifs ?? true,
    show_drops_in_chat: stored?.show_drops_in_chat ?? true,
    gif_scale: stored?.gif_scale ?? 1,
    backfill_opacity: stored?.backfill_opacity ?? 100,
    emote_margin: stored?.emote_margin ?? 0.125,
    emote_hover_size: stored?.emote_hover_size ?? 96,
    deleted_message_style: stored?.deleted_message_style ?? DELETED_FALLBACK,
    hide_shared_chat: stored?.hide_shared_chat ?? false,
    paint_mentions_in_body: stored?.paint_mentions_in_body ?? true,
    compact_emote_tooltips: stored?.compact_emote_tooltips ?? false,
    emote_words: stored?.emote_words ?? 'off',
    emote_words_sentences_only: stored?.emote_words_sentences_only ?? true,
    emote_words_scale: stored?.emote_words_scale ?? 1,
    ffz_emote_effects: stored?.ffz_emote_effects ?? true,
    bttv_emote_modifiers: stored?.bttv_emote_modifiers ?? true,
    show_emote_modifier_text: stored?.show_emote_modifier_text ?? false,
    giant_emotes: stored?.giant_emotes ?? true,
    user_card_opens_messages: stored?.user_card_opens_messages ?? false,
    seventv_emote_notices: stored?.seventv_emote_notices ?? true,
    link_previews: stored?.link_previews ?? true,
    link_preview_keep_link: stored?.link_preview_keep_link ?? false,
    shorten_links: stored?.shorten_links ?? true,
    link_preview_trusted_domains: stored?.link_preview_trusted_domains ?? [],
    pinned_collapsed_style: stored?.pinned_collapsed_style ?? 'bar',
    pinned_start_collapsed: stored?.pinned_start_collapsed ?? true,
    polls_start_collapsed: voteCardWaits(stored, 'polls'),
    predictions_start_collapsed: voteCardWaits(stored, 'predictions'),
    show_hype_train: stored?.show_hype_train ?? true,
    hype_confetti: stored?.hype_confetti ?? true,
    confetti_auto_clear: stored?.confetti_auto_clear ?? false,
    confetti_clear_seconds: stored?.confetti_clear_seconds ?? CONFETTI_CLEAR_DEFAULT_S,
    fundraiser_card: stored?.fundraiser_card ?? true,
    name_color_adjustment: (stored?.name_color_adjustment ?? 'hsl_loop') as 'off' | 'hsl_loop',
    show_badges: stored?.show_badges ?? true,
    badge_scale: stored?.badge_scale ?? 1,
    badge_fold_limit: stored?.badge_fold_limit ?? 0,
    ffz_custom_role_badges: stored?.ffz_custom_role_badges ?? true,
    show_third_party_badges: stored?.show_third_party_badges ?? true,
    hidden_badge_providers: stored?.hidden_badge_providers ?? [],
    show_own_streamnook_badge: stored?.show_own_streamnook_badge ?? true,
    show_chat_atmospheres: stored?.show_chat_atmospheres ?? true,
    message_entrance: (stored?.message_entrance ?? ENTRANCE_FALLBACK) as 'none' | 'fade' | 'slide' | 'rise',
    emoji_style: (stored?.emoji_style ?? 'apple') as 'system' | 'apple' | 'google' | 'twitter' | 'facebook',
    show_personal_emotes: stored?.show_personal_emotes ?? true,
    blur_unlisted_7tv_emotes: stored?.blur_unlisted_7tv_emotes ?? false,
    giant_emote_align: (stored?.giant_emote_align ?? 'center') as 'left' | 'center' | 'right' | 'inline',
    show_avatars: stored?.show_avatars ?? true,
    show_at_sign: stored?.show_at_sign ?? false,
    reply_style: (stored?.reply_style ?? 'full') as 'full' | 'mention' | 'off',
    link_color: stored?.link_color ?? '',
    link_underline: stored?.link_underline ?? true,
    // Absent stays absent: every save writes `cd` whole, so a field missing
    // here would be wiped, and a default written here would change what an
    // untouched install sees.
    mention_sound: stored?.mention_sound,
    mention_sound_volume: stored?.mention_sound_volume,
    mention_sound_replies: stored?.mention_sound_replies,
    reply_sound: stored?.reply_sound,
    reply_sound_volume: stored?.reply_sound_volume,
    mention_weight: stored?.mention_weight,
    mention_italic: stored?.mention_italic,
    action_italic: stored?.action_italic,
    paint_action_text: stored?.paint_action_text,
    mention_style: stored?.mention_style,
    mention_text_color: stored?.mention_text_color,
    mention_fill_style: stored?.mention_fill_style,
    chat_dock_switcher: stored?.chat_dock_switcher,
    username_colon: stored?.username_colon,
  };
  // The Add-on badges arrow covers the master switch and every badge service
  // (their switches sit in the Badge order list); Rust resets the services.
  const addonMasterReset = resetFor(['chat_design.show_third_party_badges', true]);
  const addonBadgesReset =
    addonMasterReset || cd.hidden_badge_providers.length > 0 ? () => resetBadgeVisibility(addonMasterReset) : undefined;

  // The stored group goes first so a field `cd` does not list (the ones the
  // Moderation tab owns: slider steps and length, line buttons) survives a
  // save from this tab instead of falling back to its default.
  const setDesign = (patch: Partial<typeof cd>) => {
    updateSettings({
      ...settings,
      chat_design: { ...stored, ...cd, ...patch },
    });
  };

  const rp = settings.message_repeat;
  const repeatMode: RepeatDisplayMode = rp?.mode ?? 'off';
  const repeatThreshold = Math.max(2, rp?.threshold ?? 2);
  const repeatWindow = rp?.window_seconds ?? 60;
  const setRepeat = (patch: Partial<MessageRepeatSettings>) =>
    updateSettings({
      ...settings,
      message_repeat: { ...settings.message_repeat, ...patch },
    });

  const cfs = settings.chat_filters;
  const setChatFilters = (patch: Partial<ChatFilterSettings>) =>
    updateSettings({
      ...settings,
      chat_filters: { ...settings.chat_filters, ...patch },
    });
  const setHidden = (name: string, scope: { provider: ProviderId; channel: string } | 'global', hidden: boolean) =>
    invoke('set_chat_user_hidden', {
      name,
      channelKey: scope === 'global' ? null : filterChannelKey(scope.provider, scope.channel),
      hidden,
    }).catch((err) => Logger.warn('[ChatSettings] set_chat_user_hidden failed:', err));
  const perChannelHidden = Object.entries(cfs?.per_channel ?? {})
    .map(([key, names]) => {
      const pk = parseKey(key);
      const label = pk.provider === 'twitch' ? pk.channel : `${pk.channel} (${pk.provider})`;
      return { key, pk, label, names: names ?? [] };
    })
    .filter((e) => e.names.length > 0)
    .sort((a, b) => a.label.localeCompare(b.label));

  const setUserCard = (patch: Partial<UserCardSettings>) =>
    updateSettings({
      ...settings,
      user_card: { ...settings.user_card, ...patch },
    });

  const setInput = (patch: Partial<NonNullable<typeof settings.chat_input>>) => {
    const latest = useAppStore.getState().settings;
    updateSettings({
      ...latest,
      chat_input: { ...latest.chat_input, ...patch },
    });
  };
  // Beside the name on the desktop; full width under it on the phone, like the
  // phone's other choices, so it lines up with the Show gains line under it.
  const walletChoice = (
    <SegmentedSelect<'always' | 'hover' | 'hidden'>
      fullWidth={IS_MOBILE}
      value={walletMode}
      onChange={(mode) =>
        setInput({
          hide_points_balance: mode === 'hidden',
          show_points_balance_inline: mode === 'always',
        })
      }
      options={
        IS_MOBILE
          ? [
              { value: 'always', label: t('settings-opt-always') },
              { value: 'hidden', label: t('settings-opt-hidden') },
            ]
          : [
              { value: 'always', label: t('settings-opt-always') },
              { value: 'hover', label: t('settings-opt-on-hover') },
              { value: 'hidden', label: t('settings-opt-hidden') },
            ]
      }
    />
  );

  const setBlend = (patch: Partial<NonNullable<typeof settings.chat_blend>>) =>
    updateSettings({
      ...settings,
      chat_blend: { ...settings.chat_blend, ...patch },
    });

  const setCosmetics = (patch: Partial<NonNullable<typeof settings.cosmetics>>) =>
    updateSettings({
      ...settings,
      cosmetics: { ...settings.cosmetics, ...patch },
    });

  const logging = settings.chat_logging ?? {};
  const loggingEnabled = logging.enabled ?? false;
  const setLogging = (patch: Partial<NonNullable<typeof settings.chat_logging>>) =>
    updateSettings({
      ...settings,
      chat_logging: { ...logging, ...patch },
    });

  // The folder logs land in right now (custom or default), resolved by the
  // backend so the displayed path always matches what the writer uses.
  const [logDir, setLogDir] = useState('');
  useEffect(() => {
    invoke<string>('get_chat_log_dir')
      .then(setLogDir)
      .catch(() => setLogDir(''));
  }, [logging.folder, loggingEnabled]);

  const browseLogFolder = async () => {
    try {
      const { open } = await import('../../utils/dialog');
      const picked = await open({ directory: true, multiple: false });
      if (typeof picked === 'string' && picked) setLogging({ folder: picked });
    } catch {
      // Dialog dismissed or unavailable; keep the current folder.
    }
  };

  const openLogFolder = async () => {
    try {
      const { open } = await import('@tauri-apps/plugin-shell');
      if (logDir) await open(logDir);
    } catch {
      // The folder appears once the first line is logged.
    }
  };

  const chatEventsSection = (
    <SettingsSection
      id="settings-section-chat-events"
      label="Chat Events"
      description="What live channel activity shows while you watch. Turn any of these off to keep chat clean."
    >
      <SettingsRow
        title="Shown events"
        onReset={resetFor(['chat_events.hidden_provider_events', []])}
        description="Choose which events show in chat per platform: subs, resubs, gifts, bits, cheers, raids, and watch streaks."
      >
        {/* The same rule and indent as the other switch lists, one titled
            group per platform. */}
        <SubControls>
          {(Object.keys(PROVIDER_EVENT_CATEGORIES) as Array<keyof typeof PROVIDER_EVENT_CATEGORIES>).filter(canWatch).map((provider) => (
            <div key={provider} className="w-full space-y-2">
              <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-textPrimary">
                <ProviderMark provider={provider} size={13} />
                {PROVIDER_LABELS[provider] ?? provider}
              </div>
              <SwitchList
                items={(PROVIDER_EVENT_CATEGORIES[provider] ?? []).map((cat) => ({
                  id: `${provider}:${cat}`,
                  label: eventCategoryLabel(t, cat, provider),
                }))}
                isOn={(key) => !hiddenEvents.includes(key)}
                onToggle={toggleHiddenEvent}
              />
            </div>
          ))}
        </SubControls>
      </SettingsRow>

      <SettingsRow
        title="Event style"
        onReset={resetFor(['chat_events.event_style', 'cards'])}
        description="Subs, gifts, bits and milestones as tinted cards, as a plain row with a ring, or as a plain row."
        help="With Outline, Outline color sets the ring. Leave it on the default to follow the theme accent."
      >
        <div className="space-y-3">
          <SegmentedSelect<'cards' | 'outline' | 'plain'>
            fullWidth={IS_MOBILE}
            value={chatEvents.event_style ?? 'cards'}
            onChange={(event_style) => setEvents({ event_style })}
            onPreview={setEventStyleHover}
            options={[
              { value: 'cards', label: 'Cards' },
              { value: 'outline', label: 'Outline' },
              { value: 'plain', label: 'Plain' },
            ]}
          />
          {!livePreview && (
            <EventRowPreview
              design={cd}
              events={{
                ...chatEvents,
                event_style: eventStyleHover ?? chatEvents.event_style,
                event_animation: glintHover ?? chatEvents.event_animation,
              }}
            />
          )}
        </div>
        {(chatEvents.event_style ?? 'cards') === 'outline' && (
          <SubControls>
            <SubControl
              title="Outline color"
              onReset={resetFor(['chat_events.event_outline_color', ''])}
              control={
                <ColorSwatch
                  value={chatEvents.event_outline_color || '#9147ff'}
                  onChange={(color) => setEvents({ event_outline_color: color })}
                  tooltip={t('chat-settings-outline-color')}
                />
              }
            />
          </SubControls>
        )}
      </SettingsRow>

      <SettingsRow
        title="Arrival effect"
        onReset={resetFor(['chat_events.event_animation', 'none'])}
        description="A short highlight when an event row lands: a sheen across it, a pulse, or a spark that runs around the edge."
        help="Loop keeps the glint going; off plays it once as the row arrives."
      >
        <Dropdown<'none' | 'sheen' | 'pulse' | 'chase'>
          value={chatEvents.event_animation ?? 'none'}
          onChange={(event_animation) => setEvents({ event_animation })}
          onPreview={setGlintHover}
          className="w-full"
          ariaLabel={t('chat-settings-event-glint')}
          options={[
            { value: 'none', label: t('common-none') },
            { value: 'sheen', label: t('chat-settings-glint-sheen') },
            { value: 'pulse', label: t('chat-settings-glint-pulse') },
            { value: 'chase', label: t('chat-settings-glint-chase') },
          ]}
        />
        {(chatEvents.event_animation ?? 'none') !== 'none' && (
          <SubControls>
            <SubControl
              title="Loop"
              onReset={resetFor(['chat_events.event_animate_repeat', false])}
              control={
                <Toggle
                  enabled={chatEvents.event_animate_repeat ?? false}
                  onChange={() => setEvents({ event_animate_repeat: !(chatEvents.event_animate_repeat ?? false) })}
                />
              }
            />
          </SubControls>
        )}
      </SettingsRow>

      <SettingsRow
        title="Cheers"
        onReset={resetFor(['chat_events.cheer_display', 'card'])}
        description="Bits cheers as their own card with the cheer gem, or as an ordinary message with the cheermotes inline."
      >
        <SegmentedSelect<'card' | 'message'>
          fullWidth={IS_MOBILE}
          value={chatEvents.cheer_display ?? 'card'}
          onChange={(cheer_display) => setEvents({ cheer_display })}
          options={[
            { value: 'card', label: 'Card' },
            { value: 'message', label: 'Message' },
          ]}
        />
      </SettingsRow>

      <SettingsRow
        title="Event text"
        description="Your own sentence for each kind of event. Tokens in braces fill in from the event; if one is missing, the platform's wording is used."
        help="Tokens: {username} {tier} {months} {years} {streak} {recipient} {count} {bits} {viewers} {channel} {platform} {time} {default}. Leave a box empty to keep the platform's wording."
      >
        <div className="flex flex-col gap-2 w-full">
          {(['subscription', 'gift', 'cheer', 'milestone', 'legendary'] as ChatEventCategory[]).map((cat) => (
            <label key={cat} className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">
                {eventCategoryLabel(t, cat)}
              </span>
              <input
                type="text"
                value={chatEvents.event_templates?.[cat] ?? ''}
                placeholder={t.or(EVENT_TEMPLATE_EXAMPLE_KEYS[cat], EVENT_TEMPLATE_EXAMPLES[cat])}
                maxLength={200}
                onChange={(e) =>
                  setEvents({ event_templates: { ...chatEvents.event_templates, [cat]: e.target.value } })
                }
                className="glass-input w-full px-3 py-2 text-[13px] text-textPrimary placeholder:text-textMuted"
              />
            </label>
          ))}
        </div>
      </SettingsRow>

      <SettingsRow
        title="Gift sub batches"
        onReset={resetFor(['collapse_gift_subs', true], ['expand_gift_sub_recipients', true])}
        description="One 'gifting N subs' row with the recipients attached when someone gifts a batch, instead of a row per gift."
        help="Turn this off to see every gift as its own row."
        control={
          <Toggle
            enabled={settings.collapse_gift_subs ?? true}
            onChange={() =>
              updateSettings({ ...settings, collapse_gift_subs: !(settings.collapse_gift_subs ?? true) })
            }
          />
        }
      >
        {(settings.collapse_gift_subs ?? true) && (
          <SubControls>
            <SubControl
              title="Show all recipients"
              description="List every gifted viewer by default. Turn off to cap at 8 with a '+N more' button. Your own name is always highlighted."
              onReset={resetFor(['expand_gift_sub_recipients', true])}
              control={
                <Toggle
                  enabled={settings.expand_gift_sub_recipients ?? true}
                  onChange={() =>
                    updateSettings({
                      ...settings,
                      expand_gift_sub_recipients: !(settings.expand_gift_sub_recipients ?? true),
                    })
                  }
                />
              }
            />
          </SubControls>
        )}
      </SettingsRow>

      <SettingsRow
        title="Redemptions"
        onReset={resetFor(['show_channel_point_redemptions', true])}
        description="A chat row when someone redeems a channel point reward that does not post its own message, like a no-input reward."
        help="Rewards that already post to chat are unaffected."
        control={
          <Toggle
            enabled={settings.show_channel_point_redemptions ?? true}
            onChange={() =>
              updateSettings({
                ...settings,
                show_channel_point_redemptions: !(settings.show_channel_point_redemptions ?? true),
              })
            }
          />
        }
      />

      <SettingsRow
        title="Redemption style"
        onReset={resetFor(['chat_events.redemption_style', 'gradient'])}
        description="How channel points messages, like Highlight My Message, stand out: a banded wash, one even tint, or a bar down the left side."
        help="Redemption color sets the tint for all three."
      >
        <div className="space-y-3">
          <SegmentedSelect<'gradient' | 'solid' | 'edge'>
            fullWidth={IS_MOBILE}
            value={chatEvents.redemption_style ?? 'gradient'}
            onChange={(redemption_style) => setEvents({ redemption_style })}
            onPreview={setRedemptionStyleHover}
            options={[
              { value: 'gradient', label: 'Gradient' },
              { value: 'solid', label: 'Solid' },
              { value: 'edge', label: 'Edge' },
            ]}
          />
          <RedemptionRowPreview
            design={cd}
            events={{ ...chatEvents, redemption_style: redemptionStyleHover ?? chatEvents.redemption_style }}
          />
        </div>
      </SettingsRow>

      <SettingsRow
        title="Redemption color"
        onReset={resetFor(['chat_events.redemption_color', ''])}
        description="The tint behind channel points messages, like Highlight My Message."
        help="Until you pick one, they wear your theme's cyan and blue."
      >
        <ColorSwatch
          value={chatEvents.redemption_color || '#6bffc0'}
          onChange={(color) => setEvents({ redemption_color: color })}
          tooltip={t('chat-settings-redemption-color')}
        />
      </SettingsRow>
    </SettingsSection>
  );

  const sections = (
    // The phones share one section gap; the desktop keeps its wider one.
    <div className={IS_MOBILE ? 'space-y-6' : 'space-y-8'}>
      {page === 'events' && chatEventsSection}

      {/* Desktop only. This positions the MAIN app's chat panel (left / right /
          bottom / hidden) plus the hover-reveal that goes with it. The phone
          shell stacks the player over chat and has no edge to tuck against. */}
      {show('layout') && (
      <>
      {!hidePlacement && !IS_MOBILE && (
      <>
      <SettingsSection
        label="Chat Placement"
        description="Where chat sits next to the player."
      >
        <SettingsRow
          title="Position"
          onReset={resetFor('chat_placement')}
          description="Dock chat to the left, right, or bottom of the player, or hide it to give the video the whole window. Applies in the window and in Theater mode."
          help="Hover reveal (left or right only) keeps chat tucked against its edge and slides it out when you move toward that side. The player shrinks to make room, the same as dragging the chat open. The player's own full screen has its own chat, under Full Screen Chat below."
        >
          <SegmentedSelect<'left' | 'right' | 'bottom' | 'hidden'>
            value={settings.chat_placement as 'left' | 'right' | 'bottom' | 'hidden'}
            onChange={(placement) => updateSettings({ ...settings, chat_placement: placement })}
            options={[
              { value: 'hidden', label: 'Hidden' },
              { value: 'bottom', label: 'Bottom' },
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
          />
          {(settings.chat_placement === 'left' || settings.chat_placement === 'right') && (
            <SubControls>
              <SubControl
                title="Hover reveal"
                onReset={resetFor(['chat_auto_hide', false])}
                control={
                  <Toggle
                    enabled={settings.chat_auto_hide ?? false}
                    onChange={() =>
                      updateSettings({ ...settings, chat_auto_hide: !(settings.chat_auto_hide ?? false) })
                    }
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
        <SettingsRow
          title="Vertical screens"
          onReset={resetFor(['vertical_screens.enabled', false])}
          description="When the window is taller than it is wide, only the video and chat stay on screen: the video fills the width and chat fills the space underneath, whatever Position says."
          help="Made for a monitor turned on its side: maximize StreamNook there and the stream sits on top with chat below, while the title bar and sidebar tuck away and slide back in when you move to the top or left edge. It follows the window's shape, so a tall window on a wide screen gets it too, and going back to a wide window puts everything back. Hidden chat stays hidden, and Compact View keeps its own layout. While the window is tall, the aspect-ratio lock stands down, since chat takes whatever the video leaves."
          control={
            <Toggle
              enabled={settings.vertical_screens?.enabled ?? false}
              onChange={() =>
                updateSettings({
                  ...settings,
                  vertical_screens: { ...settings.vertical_screens, enabled: !(settings.vertical_screens?.enabled ?? false) },
                })
              }
            />
          }
        >
          {(settings.vertical_screens?.enabled ?? false) && (
            <SubControls>
              <SubControl
                title="Hide title bar"
                description="Slides down when you move to the top edge."
                onReset={resetFor(['vertical_screens.hide_title_bar', true])}
                control={
                  <Toggle
                    enabled={settings.vertical_screens?.hide_title_bar ?? true}
                    onChange={() =>
                      updateSettings({
                        ...settings,
                        vertical_screens: {
                          ...settings.vertical_screens,
                          hide_title_bar: !(settings.vertical_screens?.hide_title_bar ?? true),
                        },
                      })
                    }
                  />
                }
              />
              <SubControl
                title="Hide sidebar"
                description="Slides in when you move to the left edge."
                onReset={resetFor(['vertical_screens.hide_sidebar', true])}
                control={
                  <Toggle
                    enabled={settings.vertical_screens?.hide_sidebar ?? true}
                    onChange={() =>
                      updateSettings({
                        ...settings,
                        vertical_screens: {
                          ...settings.vertical_screens,
                          hide_sidebar: !(settings.vertical_screens?.hide_sidebar ?? true),
                        },
                      })
                    }
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>

      {/* The player's own full screen opens as video only; the chat button in
          its controls (or C) brings chat up over it. These rows only style
          that column, so they are plain rows, not options under a switch. */}
      <SettingsSection
        label="Full Screen Chat"
        description={
          settings.chat_placement === 'hidden'
            ? 'Chat Placement is Hidden, so there is no chat to bring up in full screen.'
            : "Bring chat up without leaving the player's full screen: press the chat button in the player's controls, or C."
        }
      >
        <SettingsRow
          title="Background"
          onReset={resetFor(['fullscreen_chat.opacity', 55])}
          description="How solid the column is behind the messages. Lower lets more of the video show through; the messages stay sharp."
          control={
            <InlineSlider
              value={settings.fullscreen_chat?.opacity ?? 55}
              min={0}
              max={100}
              step={5}
              label={t('chat-settings-fullscreen-background')}
              format={(v) => `${v}%`}
              onChange={(opacity) =>
                updateSettings({ ...settings, fullscreen_chat: { ...settings.fullscreen_chat, opacity } })
              }
            />
          }
        />
        <SettingsRow
          title="Width"
          onReset={resetFor(['fullscreen_chat.width', 340])}
          description="How wide the chat column is over the video."
          control={
            <InlineSlider
              // A phone's side column goes narrower than the desktop overlay (SN-268).
              value={Math.max(sideChatMin(IS_MOBILE), Math.min(640, settings.fullscreen_chat?.width ?? 340))}
              min={sideChatMin(IS_MOBILE)}
              max={640}
              step={20}
              label={t('chat-settings-fullscreen-width')}
              format={(v) => `${v}px`}
              onChange={(width) =>
                updateSettings({ ...settings, fullscreen_chat: { ...settings.fullscreen_chat, width } })
              }
            />
          }
        />
        <SettingsRow
          title="Side"
          onReset={resetFor(['fullscreen_chat.side', 'auto'])}
          description="Which edge of the screen chat comes up on. Auto follows Chat Placement; a bottom-docked chat comes up on the right."
        >
          <SegmentedSelect<'auto' | 'left' | 'right'>
            value={settings.fullscreen_chat?.side ?? 'auto'}
            onChange={(side) =>
              updateSettings({ ...settings, fullscreen_chat: { ...settings.fullscreen_chat, side } })
            }
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
          />
        </SettingsRow>
        <SettingsRow
          title="Keep beside video"
          onReset={resetFor(['fullscreen_chat.push_video', false])}
          description="Shifts the video aside so full screen chat sits next to the stream instead of covering it. You can also drag the inner edge of full screen chat to resize it."
          control={
            <Toggle
              enabled={settings.fullscreen_chat?.push_video ?? false}
              onChange={() =>
                updateSettings({
                  ...settings,
                  fullscreen_chat: {
                    ...settings.fullscreen_chat,
                    push_video: !(settings.fullscreen_chat?.push_video ?? false),
                  },
                })
              }
            />
          }
        />
        <SettingsRow
          title="Auto-hide"
          onReset={resetFor(['fullscreen_chat.auto_hide', false])}
          description="Chat fades out with the player controls and comes back when you move the mouse. Off, it stays up until you put it away."
          help="Pointing at chat or typing in it keeps it up either way."
          control={
            <Toggle
              enabled={settings.fullscreen_chat?.auto_hide ?? false}
              onChange={() =>
                updateSettings({
                  ...settings,
                  fullscreen_chat: {
                    ...settings.fullscreen_chat,
                    auto_hide: !(settings.fullscreen_chat?.auto_hide ?? false),
                  },
                })
              }
            />
          }
        />
      </SettingsSection>
      </>
      )}
      </>
      )}

      {/* The phone's counterpart to Chat Placement: how chat shares the screen
          with landscape video. The overlay's opacity, width and side are the
          SAME keys as the desktop overlay, so one preference follows you
          between the two. */}
      {IS_MOBILE && (
        <SettingsSection
          label="Landscape Chat"
          description="How chat shares the screen when the phone is on its side."
        >
          <SettingsRow
            title="Layout"
            onReset={resetFor(['fullscreen_chat.phone_layout', 'beside'])}
            description="Turn the phone sideways and tap the chat button on the player. Chat floats over the video, or takes a column beside it."
            help="Drag the column's edge to resize it either way. Floating chat is read-only; tap its edge for the background slider. A lower background lets more of the video show through."
          >
            <SegmentedSelect<'overlay' | 'beside'>
              fullWidth
              value={settings.fullscreen_chat?.phone_layout ?? 'beside'}
              onChange={(phone_layout) =>
                updateSettings({
                  ...settings,
                  fullscreen_chat: { ...settings.fullscreen_chat, phone_layout },
                })
              }
              options={[
                { value: 'overlay', label: 'Over the video' },
                { value: 'beside', label: 'Beside the video' },
              ]}
            />
            <SubControls>
              {(settings.fullscreen_chat?.phone_layout ?? 'beside') === 'overlay' && (
                <SubControl
                  title="Background"
                  onReset={resetFor(['fullscreen_chat.opacity', 55])}
                  control={
                    <InlineSlider
                      value={settings.fullscreen_chat?.opacity ?? 55}
                      min={0}
                      max={100}
                      step={5}
                      label={t('chat-settings-landscape-background')}
                      format={(v) => `${v}%`}
                      onChange={(opacity) =>
                        updateSettings({ ...settings, fullscreen_chat: { ...settings.fullscreen_chat, opacity } })
                      }
                    />
                  }
                />
              )}
              <SubControl
                title="Width"
                onReset={resetFor(['fullscreen_chat.width', 340])}
                control={
                  <InlineSlider
                    value={Math.max(sideChatMin(IS_MOBILE), Math.min(480, settings.fullscreen_chat?.width ?? 340))}
                    min={sideChatMin(IS_MOBILE)}
                    max={480}
                    step={20}
                    label={t('chat-settings-landscape-width')}
                    format={(v) => `${v}px`}
                    onChange={(width) =>
                      updateSettings({ ...settings, fullscreen_chat: { ...settings.fullscreen_chat, width } })
                    }
                  />
                }
              />
              <SubControl
                title="Side"
                onReset={
                  settings.fullscreen_chat?.side === 'left' ? resetFor(['fullscreen_chat.side', 'auto']) : undefined
                }
                control={
                  <SegmentedSelect<'left' | 'right'>
                    value={settings.fullscreen_chat?.side === 'left' ? 'left' : 'right'}
                    onChange={(side) =>
                      updateSettings({ ...settings, fullscreen_chat: { ...settings.fullscreen_chat, side } })
                    }
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'right', label: 'Right' },
                    ]}
                  />
                }
              />
            </SubControls>
          </SettingsRow>
        </SettingsSection>
      )}

      {show('input') && caps.combined_chat && (
        <SettingsSection
          id="settings-section-combined-chat"
          label="Combined Chat"
          description="Show a streamer's chat from their other platforms alongside the one you are watching."
        >
          <SettingsRow
            title="Merged feed"
            onReset={resetFor(['chat_blend.enabled', false])}
            description="When a streamer you are watching also streams elsewhere, their other chats join this one in a single feed, each message marked with where it came from."
            help="Off by default, and inactive while off: no extra connections and nothing extra fetched. Suggestions look for a Kick or YouTube channel of the same name when you open a stream and wait behind the + in the chat header; YouTube is only found while it is live, and nothing is linked without you. Platform marks put a small logo on messages from the other platforms. Platforms sets which ones may ever join; the marks in the chat header drop one for just this channel. You chat on the platform you are watching, but a reply to someone elsewhere goes back there. Saved filters about sub length or bits only match Twitch messages."
            control={
              <Toggle
                enabled={settings.chat_blend?.enabled === true}
                onChange={() => setBlend({ enabled: !(settings.chat_blend?.enabled === true) })}
              />
            }
          >
            {settings.chat_blend?.enabled === true && (
              <SubControls>
                <SubControl
                  title="Suggestions"
                  onReset={resetFor(['chat_blend.suggest_links', true])}
                  control={
                    <Toggle
                      enabled={settings.chat_blend?.suggest_links !== false}
                      onChange={() => setBlend({ suggest_links: !(settings.chat_blend?.suggest_links !== false) })}
                    />
                  }
                />
                <SubControl
                  title="Platform marks"
                  onReset={resetFor(['chat_blend.show_platform_badge', true])}
                  control={
                    <Toggle
                      enabled={settings.chat_blend?.show_platform_badge !== false}
                      onChange={() =>
                        setBlend({ show_platform_badge: !(settings.chat_blend?.show_platform_badge !== false) })
                      }
                    />
                  }
                />
                <SubControl
                  title="Platforms"
                  onReset={
                    BLEND_PLATFORMS.some((p) => settings.chat_blend?.platforms?.[p] === false)
                      ? resetFor(['chat_blend.platforms', {}])
                      : undefined
                  }
                  stacked
                  control={
                    <div className="flex flex-wrap gap-4">
                      {BLEND_PLATFORMS.map((p) => (
                        <label key={p} className="flex items-center gap-1.5 text-[12px] text-textSecondary">
                          <Toggle
                            enabled={settings.chat_blend?.platforms?.[p] !== false}
                            ariaLabel={t('chat-settings-include-in-combined', { name: PROVIDERS[p].label })}
                            onChange={() =>
                              setBlend({
                                platforms: {
                                  ...settings.chat_blend?.platforms,
                                  [p]: !(settings.chat_blend?.platforms?.[p] !== false),
                                },
                              })
                            }
                          />
                          <ProviderMark provider={p} size={13} />
                          {PROVIDERS[p].label}
                        </label>
                      ))}
                    </div>
                  }
                />
              </SubControls>
            )}
          </SettingsRow>
        </SettingsSection>
      )}

      {show('events') && youtubeWatch && (
        <SettingsSection
          id="settings-section-youtube-chat"
          label="YouTube Chat"
          // The phone names the platform with its mark, as the iPhone page does;
          // the desktop's section strip and search keep the written name.
          logo={IS_MOBILE ? <ProviderMark provider="youtube" size={14} /> : undefined}
          shownLabel={IS_MOBILE ? t('settings-group-chat') : undefined}
          description="Settings that only apply to YouTube chat: which of its two feeds you read, and how Super Chat amounts show."
        >
          <SettingsRow
            title="Feed"
            onReset={resetFor(['youtube_chat_view', 'live'])}
            description="Live chat shows everything, while Top chat is YouTube's own filtered view that keeps a very fast chat readable."
            help="Top chat drops messages YouTube judges low quality and most of one person's repeats, so you see less but can miss some."
          >
            <SegmentedSelect<YouTubeChatView>
              value={settings.youtube_chat_view ?? 'live'}
              onChange={(view) => updateSettings({ ...settings, youtube_chat_view: view })}
              options={[
                { value: 'live', label: 'Live chat' },
                { value: 'top', label: 'Top chat' },
              ]}
            />
          </SettingsRow>

          <SettingsRow
            title="Currency"
            onReset={resetFor(['chat_events.superchat_currency', ''])}
            description="Show Super Chat amounts converted to one currency. Rates refresh daily; until they load the amount shows as sent."
          >
            <Dropdown<string>
              value={chatEvents.superchat_currency ?? ''}
              onChange={(superchat_currency) => setEvents({ superchat_currency })}
              className="w-full"
              ariaLabel={t('chat-settings-superchat-currency')}
              options={[{ value: '', label: t('chat-settings-currency-as-sent') }, ...CURRENCY_OPTIONS.map((c) => ({ value: c, label: c }))]}
            />
          </SettingsRow>
        </SettingsSection>
      )}

      {show('events') && (
      <SettingsSection
        label="Polls & Predictions"
        description="The live cards at the top of chat while the streamer runs a poll or a prediction."
      >
        <SettingsRow
          title="Polls"
          onReset={resetFor(['show_polls', true])}
          description="A live poll card with the running vote tally."
          help="Collapsed opens a poll as its header bar, so it never takes over the top of chat; tap the header to expand it. Collapsing a poll sticks: it no longer reopens every time somebody votes."
          control={
            <Toggle
              enabled={settings.show_polls ?? true}
              onChange={() => updateSettings({ ...settings, show_polls: !(settings.show_polls ?? true) })}
            />
          }
        >
          {(settings.show_polls ?? true) && (
            <SubControls>
              <SubControl
                title="Collapsed"
                onReset={resetFor(['chat_design.polls_start_collapsed', VOTE_CARD_WAITS])}
                control={
                  <Toggle
                    enabled={cd.polls_start_collapsed}
                    onChange={() =>
                      setDesign({ polls_start_collapsed: !cd.polls_start_collapsed })
                    }
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Predictions"
          onReset={resetFor(['show_predictions', true])}
          description="A live prediction card with the outcomes and how points are stacking up."
          help="Collapsed opens a prediction as its header bar; tap the header to expand it. A prediction that is already closed and waiting for the result opens collapsed either way. Top card picks which one sits on top when a poll and a prediction run at the same time. Both cards show either way, stacked."
          control={
            <Toggle
              enabled={settings.show_predictions ?? true}
              onChange={() =>
                updateSettings({ ...settings, show_predictions: !(settings.show_predictions ?? true) })
              }
            />
          }
        >
          {(settings.show_predictions ?? true) && (
            <SubControls>
              <SubControl
                title="Collapsed"
                onReset={resetFor(['chat_design.predictions_start_collapsed', VOTE_CARD_WAITS])}
                control={
                  <Toggle
                    enabled={cd.predictions_start_collapsed}
                    onChange={() =>
                      setDesign({ predictions_start_collapsed: !cd.predictions_start_collapsed })
                    }
                  />
                }
              />
              {(settings.show_polls ?? true) && (
              <SubControl
                title="Top card"
                onReset={resetFor(['chat_overlay_order', 'prediction-first'])}
                control={
                  <SegmentedSelect<'prediction-first' | 'poll-first'>
                    value={settings.chat_overlay_order ?? 'prediction-first'}
                    onChange={(order) => updateSettings({ ...settings, chat_overlay_order: order })}
                    options={[
                      { value: 'prediction-first', label: 'Prediction' },
                      { value: 'poll-first', label: 'Poll' },
                    ]}
                  />
                }
              />
              )}
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>
      )}

      {/* The phone's Chats tab: your chats with no stream playing. Right after
          Polls & Predictions, in the iPhone page's order. */}
      {IS_MOBILE && (
        <SettingsSection label="Chats Tab" description="Reading your chats with no stream playing.">
          <SettingsRow
            title="Keep screen on"
            onReset={resetFor(['chats_keep_screen_on', true])}
            description="The screen stays on while the Chats tab is open, until 30 minutes pass without a touch."
            control={
              <Toggle
                enabled={settings.chats_keep_screen_on ?? true}
                onChange={() =>
                  updateSettings({ ...settings, chats_keep_screen_on: !(settings.chats_keep_screen_on ?? true) })
                }
              />
            }
          />
        </SettingsSection>
      )}

      {/* After Polls & Predictions (and the phone's Chats Tab), in the iPhone page's order. */}
      {show('events') && (
      <>
      <SettingsSection
        label="Hype Train"
        description="The bar at the top of chat while a channel's hype train runs, and the confetti when it levels up."
      >
        <SettingsRow
          title="Hype Train bar"
          onReset={resetFor(['chat_design.show_hype_train', true])}
          description="Show the hype train progress bar at the top of chat while a hype train runs."
          control={
            <Toggle
              enabled={cd.show_hype_train}
              onChange={() => setDesign({ show_hype_train: !cd.show_hype_train })}
            />
          }
        />
        {cd.show_hype_train && (
        <>
        <SettingsRow
          title="Level-up confetti"
          onReset={resetFor(['chat_design.hype_confetti', true])}
          description="Throws confetti down chat whenever a hype train levels up. Turn off to disable confetti altogether."
          control={
            <Toggle
              enabled={cd.hype_confetti}
              onChange={() => setDesign({ hype_confetti: !cd.hype_confetti })}
            />
          }
        />
        {cd.hype_confetti && (
        <SettingsRow
          title="Confetti cleanup"
          onReset={resetFor(['chat_design.confetti_auto_clear', false])}
          description="Confetti that lands on the message box fades away a few seconds after it settles. Off, it stays until you brush it away."
          help="Each piece starts its own clock when it lands, so a new level-up never keeps older confetti around longer. Set Delay to 0s to stop confetti from landing on the message box at all."
          control={
            <Toggle
              enabled={cd.confetti_auto_clear}
              onChange={() => setDesign({ confetti_auto_clear: !cd.confetti_auto_clear })}
            />
          }
        >
          {cd.confetti_auto_clear && (
            <SubControls>
              <SubControl
                title="Delay"
                onReset={resetFor(['chat_design.confetti_clear_seconds', CONFETTI_CLEAR_DEFAULT_S])}
                control={
                  <InlineSlider
                    value={cd.confetti_clear_seconds ?? CONFETTI_CLEAR_DEFAULT_S}
                    min={CONFETTI_CLEAR_MIN_S}
                    max={CONFETTI_CLEAR_MAX_S}
                    label={t('chat-settings-confetti-rest')}
                    format={(v) => (v === 0 ? t('chat-settings-confetti-no-landing') : `${v}s`)}
                    onChange={(confetti_clear_seconds) => setDesign({ confetti_clear_seconds })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
        )}
        </>
        )}
      </SettingsSection>

      {/* After Hype Train, in the iPhone page's order. Desktop and Android draw this
          panel; the iPhone page has its own row (A4). */}
      <SettingsSection
        label="Fundraisers"
        description="The card at the top of chat while a channel raises money for charity on Twitch."
      >
        <SettingsRow
          title="Fundraiser card"
          onReset={resetFor(['chat_design.fundraiser_card', true])}
          description="Shows the charity, how much has been raised and a Donate button, in one line you can open."
          help="Donate opens Twitch's own donate page, where you choose the amount. The card steps aside while a hype train, poll, prediction, drop or mention card is up, and comes back after."
          control={
            <Toggle
              enabled={cd.fundraiser_card}
              onChange={() => setDesign({ fundraiser_card: !cd.fundraiser_card })}
            />
          }
        />
      </SettingsSection>
      </>
      )}

      {!page && chatEventsSection}

      {show('events') && (
      <SettingsSection
        label="Pinned Messages"
        description="How a pinned message shows at the top of chat."
      >
        <SettingsRow
          title="Collapsed"
          onReset={resetFor(['chat_design.pinned_start_collapsed', true])}
          description="Shows the pinned message as a compact one-line bar when you enter a channel."
          help={t(IS_MOBILE ? 'chat-settings-pinned-collapsed-help-mobile' : 'chat-settings-pinned-collapsed-help')}
          control={
            <Toggle
              enabled={cd.pinned_start_collapsed ?? true}
              onChange={() => setDesign({ pinned_start_collapsed: !(cd.pinned_start_collapsed ?? true) })}
            />
          }
        >
          <SubControls>
            <SubControl
              title="Style"
              onReset={resetFor(['chat_design.pinned_collapsed_style', 'bar'])}
              control={
                <SegmentedSelect<'bar' | 'hidden'>
                  value={cd.pinned_collapsed_style ?? 'bar'}
                  onChange={(v) => setDesign({ pinned_collapsed_style: v })}
                  options={[
                    { value: 'bar', label: 'Bar' },
                    { value: 'hidden', label: 'Hidden' },
                  ]}
                />
              }
            />
          </SubControls>
        </SettingsRow>
      </SettingsSection>
      )}

      {show('layout') && (
      <>
      <SettingsSection
        label="Message Layout"
        description="Spacing, text size, animation and timestamps."
      >
        {/* Where the pinned chat preview is beside the page, it shows all of
            this; the drawn samples stay for the phone and the chat-only window. */}
        {!livePreview && (
          <div className="pt-3">
            <MessageLayoutPreview
              design={{
                ...cd,
                padding_style: paddingStyleHover ?? cd.padding_style,
                chat_background: backgroundHover ?? cd.chat_background,
              }}
              entrance={entranceHover ?? cd.message_entrance}
            />
          </div>
        )}

        <SettingsRow
          title="Dividers"
          onReset={resetFor(['chat_design.show_dividers', true])}
          description="A thin line between messages so a fast chat is easier to scan."
          control={
            <Toggle
              enabled={cd.show_dividers ?? true}
              onChange={() => setDesign({ show_dividers: !(cd.show_dividers ?? true) })}
            />
          }
        />

        <SettingsRow
          title="Striped rows"
          onReset={resetFor(['chat_design.alternating_backgrounds', false])}
          description="Gives every other message a slightly different background, in your theme's colors, so rows are easier to follow."
          control={
            <Toggle
              enabled={cd.alternating_backgrounds ?? false}
              onChange={() => setDesign({ alternating_backgrounds: !(cd.alternating_backgrounds ?? false) })}
            />
          }
        />

        <SettingsRow
          title="Chat background"
          onReset={resetFor(['chat_design.chat_background', 'default'])}
          description="Adds a subtle theme-matched pattern or glow behind chat messages."
        >
          <Dropdown<ChatBackgroundStyle>
            value={cd.chat_background}
            onChange={(chat_background) => setDesign({ chat_background })}
            onPreview={setBackgroundHover}
            className="w-full"
            ariaLabel={t('settings-row-chat-background')}
            options={backgroundOptions}
          />
        </SettingsRow>

        <SettingsRow
          title={`Spacing: ${drawnMessageGap(cd.message_spacing ?? 8, cd.padding_style)}px`}
          onReset={resetFor(['chat_design.message_spacing', 8])}
          description="Blank space between messages; more room means fewer messages on screen."
        >
          <input
            type="range"
            min="0"
            max="20"
            step="1"
            value={cd.message_spacing ?? 8}
            onChange={(e) => setDesign({ message_spacing: parseInt(e.target.value) })}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title="Padding style"
          onReset={resetFor(['chat_design.padding_style', 'cozy'])}
          description="How much room each message gets. Cozy is the default, Compact fits more lines on screen, and Twitch has wider sides."
        >
          <SegmentedSelect<ChatPaddingStyle>
            fullWidth={IS_MOBILE}
            value={cd.padding_style}
            onChange={(padding_style) => setDesign({ padding_style })}
            onPreview={setPaddingStyleHover}
            options={[
              { value: 'cozy', label: 'Cozy' },
              { value: 'compact', label: 'Compact' },
              { value: 'twitch', label: 'Twitch' },
            ]}
          />
        </SettingsRow>

        <SettingsRow
          title={`Text size: ${cd.font_size ?? 14}px`}
          onReset={resetFor(['chat_design.font_size', 14])}
          description={
            IS_MOBILE
              ? 'Size of message text.'
              : 'Size of message text, with room to go large when MultiChat fills a whole monitor.'
          }
        >
          <input
            type="range"
            min="10"
            max="48"
            step="1"
            value={cd.font_size ?? 14}
            onChange={(e) => setDesign({ font_size: parseInt(e.target.value) })}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        {/* Desktop only: its own description says MultiChat, and MultiChat is
            gated off mobile entirely. Note this is NOT the phone's Activity tab,
            which is drops and badges and takes no sizing from here. */}
        {!IS_MOBILE && (
          <SettingsRow
            title={`Activity feed size: ${cd.activity_font_size ?? 14}px`}
            onReset={resetFor(['chat_design.activity_font_size', 14])}
            description="Text size for the MultiChat activity feed, where subs, raids, and gifts land."
          >
            <input
              type="range"
              min="10"
              max="28"
              step="1"
              value={cd.activity_font_size ?? 14}
              onChange={(e) => setDesign({ activity_font_size: parseInt(e.target.value) })}
              className="w-full accent-accent cursor-pointer"
            />
          </SettingsRow>
        )}

        <SettingsRow
          title="Text weight"
          onReset={resetFor(['chat_design.font_weight', 400])}
          description="How heavy the message text is, from light to bold."
        >
          <Dropdown
            value={cd.font_weight ?? 400}
            onChange={(v) => setDesign({ font_weight: v })}
            className="w-full"
            ariaLabel={t('chat-settings-font-weight')}
            options={[
              { value: 300, label: t.or('settings-opt-light-300', 'Light (300)') },
              { value: 400, label: t.or('settings-opt-normal-400', 'Normal (400)') },
              { value: 500, label: t.or('settings-opt-medium-500', 'Medium (500)') },
              { value: 600, label: t.or('settings-opt-semi-bold-600', 'Semi-Bold (600)') },
              { value: 700, label: t.or('settings-opt-bold-700', 'Bold (700)') },
            ]}
          />
        </SettingsRow>

        <SettingsRow
          title="Italic /me messages"
          onReset={resetFor(['chat_design.action_italic', true])}
          description="A /me message is written in the chatter's name color and slants, as on Twitch. Off keeps it upright."
          control={
            <Toggle
              enabled={cd.action_italic ?? true}
              onChange={() => setDesign({ action_italic: !(cd.action_italic ?? true) })}
            />
          }
        />

        <SettingsRow
          title="Paint /me messages"
          onReset={resetFor(['chat_design.paint_action_text', false])}
          description="A /me message's text wears the chatter's 7TV paint too. Off writes it in their Twitch name color, and only the name keeps its paint."
          control={
            <Toggle
              enabled={cd.paint_action_text ?? false}
              onChange={() => setDesign({ paint_action_text: !(cd.paint_action_text ?? false) })}
            />
          }
        />

        <SettingsRow
          title="Message animation"
          onReset={resetFor(['chat_design.message_entrance', ENTRANCE_FALLBACK])}
          description="How a new message arrives: a short fade or slide as each one lands. History loaded on join never animates, and it is skipped when motion is reduced."
        >
          <SegmentedSelect<'none' | 'fade' | 'slide' | 'rise'>
            fullWidth={IS_MOBILE}
            value={cd.message_entrance}
            onChange={(message_entrance) => setDesign({ message_entrance })}
            onPreview={setEntranceHover}
            options={[
              { value: 'none', label: 'Instant' },
              { value: 'fade', label: 'Fade' },
              { value: 'slide', label: 'Slide' },
              { value: 'rise', label: 'Rise' },
            ]}
          />
        </SettingsRow>

        <SettingsRow
          title={`Older messages: ${cd.backfill_opacity ?? 100}%`}
          onReset={resetFor(['chat_design.backfill_opacity', 100])}
          description="Dim the older messages that load when you join a chat, so live messages stand out."
        >
          <input
            type="range"
            min={30}
            max={100}
            step={5}
            value={cd.backfill_opacity ?? 100}
            onChange={(e) => setDesign({ backfill_opacity: Number(e.target.value) })}
            // Full width under the row on the phone, as its other sliders run.
            className={IS_MOBILE ? 'w-full accent-accent' : 'w-40 accent-accent'}
          />
        </SettingsRow>

        <SettingsRow
          title="Timestamps"
          onReset={resetFor(['chat_design.show_timestamps', false])}
          description="Shows the time each message was sent, next to the name."
          help="Position puts the time beside the name, or on its own line above the message. Clock is 12-hour (7:42 PM) or 24-hour (19:42). Seconds turns 7:42 PM into 7:42:30 PM."
          control={
            <Toggle
              enabled={cd.show_timestamps ?? false}
              onChange={() => setDesign({ show_timestamps: !(cd.show_timestamps ?? false) })}
            />
          }
        >
          {cd.show_timestamps && (
            <SubControls>
              <SubControl
                title="Position"
                onReset={resetFor(['chat_design.timestamp_position', 'inline'])}
                control={
                  <SegmentedSelect<'inline' | 'own_line'>
                    value={cd.timestamp_position}
                    onChange={(timestamp_position) => setDesign({ timestamp_position })}
                    options={[
                      { value: 'inline', label: 'Beside' },
                      { value: 'own_line', label: 'Own line' },
                    ]}
                  />
                }
              />
              <SubControl
                title="Clock"
                onReset={resetFor(['chat_design.timestamp_format', '12h'])}
                control={
                  <SegmentedSelect<'12h' | '24h'>
                    value={cd.timestamp_format ?? '12h'}
                    onChange={(timestamp_format) => setDesign({ timestamp_format })}
                    options={[
                      { value: '12h', label: '12h' },
                      { value: '24h', label: '24h' },
                    ]}
                  />
                }
              />
              <SubControl
                title="Seconds"
                onReset={resetFor(['chat_design.show_timestamp_seconds', false])}
                control={
                  <Toggle
                    enabled={cd.show_timestamp_seconds ?? false}
                    onChange={() => setDesign({ show_timestamp_seconds: !(cd.show_timestamp_seconds ?? false) })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        label="Names & Badges"
        description="How chatter names, badges, 7TV paints and atmospheres look."
      >
        {!livePreview && (
          <SettingPreview caption={t('chat-settings-name-preview-caption')}>
            <NamePrefixPreview
              separator={cd.username_separator ?? 'none'}
              nameStyle={cd.username_style ?? 'plain'}
              accentSource={cd.username_accent_source ?? 'user'}
            />
          </SettingPreview>
        )}

        <SettingsRow
          title="Name style"
          onReset={resetFor(['chat_design.username_style', 'plain'])}
          description="How names stand out from the message: plain, or with a bar, chip, brackets, or dot."
          help="Separator is the mark between a name and its message, like a colon or an arrow; /me messages never get one. Prefix color paints the separator, bar, dot, brackets, or chip with the chatter's own color or your theme accent."
        >
          <Dropdown<'plain' | 'bar' | 'chip' | 'brackets' | 'dot'>
            value={cd.username_style ?? 'plain'}
            onChange={(v) => setDesign({ username_style: v })}
            className="w-full"
            ariaLabel={t('settings-row-name-style')}
            options={[
              { value: 'plain', label: t('chat-settings-name-style-plain') },
              { value: 'bar', label: t('chat-settings-name-style-bar') },
              { value: 'chip', label: t('chat-settings-name-style-chip') },
              { value: 'brackets', label: t('chat-settings-name-style-brackets') },
              { value: 'dot', label: t('chat-settings-name-style-dot') },
            ]}
          />
          <SubControls>
            <SubControl
              title="Separator"
              onReset={resetFor(['chat_design.username_separator', 'none'])}
              control={
                <Dropdown<'none' | 'colon' | 'dot' | 'arrow' | 'pipe' | 'dash'>
                  value={cd.username_separator ?? 'none'}
                  onChange={(v) => setDesign({ username_separator: v })}
                  className="w-44"
                  ariaLabel={t('chat-settings-name-separator')}
                  options={[
                    { value: 'none', label: t('common-none') },
                    { value: 'colon', label: t('chat-settings-separator-colon') },
                    { value: 'dot', label: t('chat-settings-separator-dot') },
                    { value: 'arrow', label: t('chat-settings-separator-arrow') },
                    { value: 'pipe', label: t('chat-settings-separator-pipe') },
                    { value: 'dash', label: t('chat-settings-separator-dash') },
                  ]}
                />
              }
            />
            {(cd.username_separator !== 'none' || cd.username_style !== 'plain') && (
              <SubControl
                title="Prefix color"
                onReset={resetFor(['chat_design.username_accent_source', 'user'])}
                control={
                  <SegmentedSelect<'user' | 'theme'>
                    value={cd.username_accent_source ?? 'user'}
                    onChange={(v) => setDesign({ username_accent_source: v })}
                    options={[
                      { value: 'user', label: 'User color' },
                      { value: 'theme', label: 'Theme accent' },
                    ]}
                  />
                }
              />
            )}
          </SubControls>
        </SettingsRow>

        <SettingsRow
          title="Readable colors"
          onReset={resetFor(['chat_design.name_color_adjustment', 'hsl_loop'])}
          description={
            IS_MOBILE
              ? "Nudges a chatter's color lighter or darker until it stands out from your theme."
              : "Nudges a chatter's color lighter on a dark theme, or darker on a light one, until it stands out from the background. The hue stays theirs. Off shows colors exactly as they set them."
          }
          help={
            IS_MOBILE
              ? 'Lighter on a dark theme, darker on a light one. The hue stays theirs. Off shows colors exactly as they set them.'
              : undefined
          }
          control={
            <Toggle
              enabled={(cd.name_color_adjustment ?? 'hsl_loop') !== 'off'}
              onChange={() =>
                setDesign({
                  name_color_adjustment: (cd.name_color_adjustment ?? 'hsl_loop') === 'off' ? 'hsl_loop' : 'off',
                })
              }
            />
          }
        />

        <SettingsRow
          title="Badges"
          onReset={resetFor(['chat_design.show_badges', true])}
          description={
            IS_MOBILE
              ? "The platform's own badges next to names: moderator, subscriber, VIP and the rest."
              : "The platform's own badges next to names: moderator, subscriber, VIP and the rest. Custom mod & VIP badges are a channel's own art from FrankerFaceZ."
          }
          help="A channel that uploads its own moderator and VIP badges to FrankerFaceZ shows them in its chat instead of the standard ones. Who is a moderator or VIP still comes from Twitch. Turn it off to see the standard badges everywhere."
          control={<Toggle enabled={cd.show_badges} onChange={() => setDesign({ show_badges: !cd.show_badges })} />}
        >
          {cd.show_badges && (
            <SubControls>
              <SubControl
                title="Custom mod & VIP badges"
                onReset={resetFor(['chat_design.ffz_custom_role_badges', true])}
                control={
                  <Toggle
                    enabled={cd.ffz_custom_role_badges}
                    onChange={() => setDesign({ ffz_custom_role_badges: !cd.ffz_custom_role_badges })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Badge size"
          onReset={resetFor(['chat_design.badge_scale', 1])}
          description="How big badges draw, relative to the text."
          control={
            // The phone keeps the readout on the title line and runs the
            // slider full width under the row, as the iPhone does.
            IS_MOBILE ? (
              <span className="text-[12px] text-textMuted tabular-nums">{cd.badge_scale.toFixed(2)}x</span>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.05}
                  value={cd.badge_scale}
                  disabled={!cd.show_badges && !cd.show_third_party_badges}
                  onChange={(e) => setDesign({ badge_scale: Number(e.target.value) })}
                  className="w-32 accent-accent disabled:opacity-40"
                />
                <span className="text-[12px] text-textMuted tabular-nums w-10 text-right">{cd.badge_scale.toFixed(2)}x</span>
              </div>
            )
          }
        >
          {IS_MOBILE && (
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.05}
              value={cd.badge_scale}
              disabled={!cd.show_badges && !cd.show_third_party_badges}
              aria-label={t('chat-settings-badge-size')}
              onChange={(e) => setDesign({ badge_scale: Number(e.target.value) })}
              className="w-full accent-accent disabled:opacity-40"
            />
          )}
        </SettingsRow>

        <SettingsRow
          title="Collapse badges"
          onReset={resetFor(['chat_design.badge_fold_limit', 0])}
          description="Collapse add-on badges past this limit into a +N pill you can hover (tap on phones) to see. Twitch's own badges always show."
          help="The +N wears a foil by how many add-on badges someone has in all, whatever this is set to: silver from 2, gold from 3, cosmos from 5, and rainbow from 8."
        >
          <div className="space-y-3">
            <SegmentedSelect<'0' | '2' | '3' | '4' | '5'>
              fullWidth={IS_MOBILE}
              value={String(badgeFoldLimit(cd.badge_fold_limit)) as '0' | '2' | '3' | '4' | '5'}
              onChange={(v) => setDesign({ badge_fold_limit: Number(v) })}
              onPreview={(v) => setFoldPreview(v === null ? null : Number(v))}
              options={[
                { value: '0', label: 'Show all' },
                { value: '2', label: '2' },
                { value: '3', label: '3' },
                { value: '4', label: '4' },
                { value: '5', label: '5' },
              ]}
            />
            {!livePreview && <BadgeFoldPreview limit={foldPreview ?? badgeFoldLimit(cd.badge_fold_limit)} design={cd} />}
          </div>
        </SettingsRow>

        <SettingsRow
          title="Add-on badges"
          onReset={addonBadgesReset}
          description="Badges from 7TV, FFZ, Chatterino, Homies, Limerino, JilChat and the other badge services, plus StreamNook membership badges."
          help="Badge order below turns single services on or off. My badge takes your StreamNook badge off your own name on your screen, for clean screenshots."
          control={
            <Toggle
              enabled={cd.show_third_party_badges}
              onChange={() => setDesign({ show_third_party_badges: !cd.show_third_party_badges })}
            />
          }
        >
          {cd.show_third_party_badges && (
            <SubControls>
              <SubControl
                title="My badge"
                onReset={resetFor(['chat_design.show_own_streamnook_badge', true])}
                control={
                  <Toggle
                    enabled={cd.show_own_streamnook_badge}
                    onChange={() => setDesign({ show_own_streamnook_badge: !cd.show_own_streamnook_badge })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Badge order"
          onReset={badgeOrderReset}
          description={
            IS_MOBILE
              ? 'The order badges sit in next to names, left to right. Drag a handle to move one, or tap two handles to swap them.'
              : 'The order badges sit in next to names, left to right. Drag a handle to move one, or click two handles to swap them.'
          }
          help="Twitch's own badges (Kick's and YouTube's on their rows) move as one block. A service you turn off keeps its place for when you turn it back on. User cards and profiles follow this order. With Badges before +N set, your StreamNook badge and then the add-on badges furthest left stay out of the +N."
        >
          <BadgeOrderSettings
            showBadges={cd.show_badges}
            showAddons={cd.show_third_party_badges}
            foldLimit={badgeFoldLimit(cd.badge_fold_limit)}
            serviceMark={(id) => <ServiceMark id={id} size={14} />}
          />
        </SettingsRow>

        <SettingsRow
          title="Profile pictures"
          onReset={resetFor(['cosmetics.profile_picture_source', DEFAULT_PROFILE_PICTURE_SOURCE])}
          description="7TV shows the picture someone set on 7TV when they have one; Twitch always shows the platform's own, across the app."
          help="Twitch shows the picture each platform has for the chatter and never asks 7TV for one; paints and badges stay. Animation has its own choice below and does not follow your Motion setting."
        >
          <div className="space-y-3">
            <SegmentedSelect<ProfilePictureSource>
              fullWidth={IS_MOBILE}
              value={pictureSource}
              onChange={(value) => setCosmetics({ profile_picture_source: value })}
              onPreview={setPictureSourceHover}
              options={[
                { value: 'seventv', label: '7TV' },
                { value: 'twitch', label: 'Twitch' },
              ]}
            />
            <ProfilePicturePreview
              source={pictureSourceHover ?? pictureSource}
              animation={pictureAnimationHover ?? pictureAnimation}
            />
          </div>
          {pictureSource === 'seventv' && (
            <SubControls>
              <SubControl
                title="Animation"
                onReset={resetFor(['cosmetics.profile_picture_animation', DEFAULT_PROFILE_PICTURE_ANIMATION])}
                control={
                  <SegmentedSelect<ProfilePictureAnimation>
                    value={pictureAnimation}
                    onChange={(value) => setCosmetics({ profile_picture_animation: value })}
                    onPreview={setPictureAnimationHover}
                    // Touch has no hover: the phone offers Animated or Still,
                    // and a saved On hover shows as Still until one is picked.
                    options={
                      IS_MOBILE
                        ? [
                            { value: 'always', label: t('settings-opt-animated') },
                            { value: 'never', label: t('settings-opt-still') },
                          ]
                        : [
                            { value: 'always', label: t('settings-opt-always') },
                            { value: 'hover', label: t('settings-opt-on-hover') },
                            { value: 'never', label: t('settings-opt-never') },
                          ]
                    }
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        {(youtubeWatch || tiktokWatch) && (
          <SettingsRow
            title="Pictures in chat"
            onReset={resetFor(['chat_design.show_avatars', true])}
            description="On platforms that send one (YouTube, TikTok), the chatter's picture leads their message."
            control={<Toggle enabled={cd.show_avatars} onChange={() => setDesign({ show_avatars: !cd.show_avatars })} />}
          />
        )}

        <SettingsRow
          title="@ prefix"
          onReset={resetFor(['chat_design.show_at_sign', false])}
          description="Writes every name as @name."
          control={<Toggle enabled={cd.show_at_sign} onChange={() => setDesign({ show_at_sign: !cd.show_at_sign })} />}
        />

        <SettingsRow
          title="Paint shadows"
          onReset={resetFor(['cosmetics.paint_shadows', 'all'])}
          description="Some paints stack several drop shadows for readability; keep them all, just one, or none if names look too noisy."
        >
          <SegmentedSelect<'all' | 'one' | 'none'>
            fullWidth={IS_MOBILE}
            value={(settings.cosmetics?.paint_shadows ?? 'all') as 'all' | 'one' | 'none'}
            onChange={(value) => setCosmetics({ paint_shadows: value })}
            options={[
              { value: 'all', label: 'All' },
              { value: 'one', label: 'One' },
              { value: 'none', label: 'None' },
            ]}
          />
        </SettingsRow>

        <SettingsRow
          title="Atmospheres"
          onReset={resetFor(['chat_design.show_chat_atmospheres', true])}
          description="A StreamNook member's atmosphere behind their messages. Off keeps every message plain; their profile still shows it."
          control={
            <Toggle
              enabled={cd.show_chat_atmospheres}
              onChange={() => setDesign({ show_chat_atmospheres: !cd.show_chat_atmospheres })}
            />
          }
        />
      </SettingsSection>
      {page === 'layout' && <UserOverridesSettings />}
      </>
      )}

      {show('highlights') && (
      <>
      <ChatProfilesSettings />
      <SettingsSection
        label="Mentions & Replies"
        description="How a message that mentions you, and a reply, stand out, and how an @name reads in chat."
      >
        {!livePreview && (
          <div className="pt-3">
            <MentionPreview design={cd} look={{ ...mentionLook(cd), ...mentionHover }} />
          </div>
        )}

        <SettingsRow
          title="Mention sound"
          onReset={resetFor(['chat_design.mention_sound', ''])}
          description="Plays when someone @s you in any chat you have open."
          help="At most once every few seconds per chat, and never in streamer mode. Add your own sounds under Custom Sounds."
        >
          <Dropdown
            value={cd.mention_sound ?? ''}
            onChange={(v) => setDesign({ mention_sound: v })}
            className="w-full"
            ariaLabel={t('chat-settings-mention-sound')}
            options={mentionSoundOptions}
          />
          {cd.mention_sound && (
            <SubControls>
              <SubControl
                title="Volume"
                onReset={resetFor(['chat_design.mention_sound_volume', 100])}
                control={
                  <SoundVolume
                    value={cd.mention_sound_volume ?? 100}
                    onChange={(mention_sound_volume) => setDesign({ mention_sound_volume })}
                    sound={cd.mention_sound}
                    label={t('chat-settings-mention-sound-volume')}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Reply sound"
          onReset={resetFor(['chat_design.reply_sound', ''], ['chat_design.mention_sound_replies', true], 'chat_design.reply_sound_volume')}
          description="Plays when someone replies to one of your messages."
          help="Same as mentions plays your mention sound at its volume. Pick a sound to give replies their own."
        >
          <Dropdown
            value={replySoundChoice(cd)}
            onChange={(v) =>
              setDesign(
                v === 'same'
                  ? { reply_sound: undefined, mention_sound_replies: undefined }
                  : { reply_sound: v },
              )
            }
            className="w-full"
            ariaLabel={t('chat-settings-reply-sound')}
            options={[
              { value: 'same', label: t('chat-settings-reply-sound-same') },
              { value: 'none', label: t('chat-settings-no-sound') },
              ...soundOptions,
            ]}
          />
          {!['same', 'none'].includes(replySoundChoice(cd)) && (
            <SubControls>
              <SubControl
                title="Volume"
                onReset={resetFor(['chat_design.reply_sound_volume', 100])}
                control={
                  <SoundVolume
                    value={cd.reply_sound_volume ?? 100}
                    onChange={(reply_sound_volume) => setDesign({ reply_sound_volume })}
                    sound={cd.reply_sound}
                    label={t('chat-settings-reply-sound-volume')}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="@name style"
          description={
            IS_MOBILE ? 'How an @mention reads in chat.' : 'How an @mention reads in chat. Hover an option to see it in the preview.'
          }
          help="A /me message is italic as a whole: Like the message keeps a mention in it italic too, Never keeps it upright."
        >
          <SubControls>
            <SubControl
              title="Weight"
              onReset={resetFor(['chat_design.mention_weight', 'medium'])}
              control={
                <SegmentedSelect<MentionWeight>
                  value={mentionLook(cd).weight}
                  onChange={(mention_weight) => setDesign({ mention_weight })}
                  onPreview={hoverMention('weight')}
                  options={[
                    { value: 'regular', label: 'Regular' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'bold', label: 'Bold' },
                  ]}
                />
              }
            />
            <SubControl
              title="Italic"
              onReset={resetFor(['chat_design.mention_italic', 'inherit'])}
              control={
                <SegmentedSelect<MentionItalic>
                  value={mentionLook(cd).italic}
                  onChange={(mention_italic) => setDesign({ mention_italic })}
                  onPreview={hoverMention('italic')}
                  options={[
                    { value: 'inherit', label: 'Like the message' },
                    { value: 'never', label: 'Never' },
                    { value: 'always', label: 'Always' },
                  ]}
                />
              }
            />
            <SubControl
              title="Shape"
              onReset={resetFor(['chat_design.mention_style', 'plain'])}
              control={
                <SegmentedSelect<MentionShape>
                  value={mentionLook(cd).shape}
                  onChange={(mention_style) => setDesign({ mention_style })}
                  onPreview={hoverMention('shape')}
                  options={[
                    { value: 'plain', label: 'Plain' },
                    { value: 'pill', label: 'Pill' },
                  ]}
                />
              }
            />
            {/* On the phone it goes under its name at full width, like the
                choices above it, so the group never mixes the two layouts. */}
            <SubControl
              title="Color"
              stacked={IS_MOBILE}
              onReset={resetFor(['chat_design.mention_text_color', ''])}
              control={
                <div className={`flex items-center gap-2 ${IS_MOBILE ? 'w-full' : ''}`}>
                  {cd.mention_text_color && (
                    <ColorSwatch
                      value={cd.mention_text_color}
                      onChange={(color) => setDesign({ mention_text_color: color })}
                      tooltip={t('chat-settings-at-mention-color')}
                    />
                  )}
                  <SegmentedSelect<'name' | 'fixed'>
                    fullWidth={IS_MOBILE}
                    value={cd.mention_text_color ? 'fixed' : 'name'}
                    onChange={(mode) => setDesign({ mention_text_color: mode === 'fixed' ? cd.mention_text_color || '#bf94ff' : '' })}
                    options={[
                      { value: 'name', label: 'Their color' },
                      { value: 'fixed', label: 'One color' },
                    ]}
                  />
                </div>
              }
            />
          </SubControls>
        </SettingsRow>

        <SettingsRow
          title="Highlight"
          onReset={resetFor(['chat_design.mention_color', '#ff4444'])}
          description="The color that marks a message mentioning or replying to you."
          help="Flash briefly lights the message up as it lands, so you spot it in a fast chat. Keep tinted holds the color behind the whole message for as long as it is on screen. The color edge stays either way."
        >
          <ColorSwatch
            value={cd.mention_color ?? '#ff4444'}
            onChange={(color) => setDesign({ mention_color: color })}
            tooltip={t('chat-settings-mention-color')}
          />
          <SubControls>
            <SubControl
              title="Flash"
              onReset={resetFor(['chat_design.mention_animation', true])}
              control={
                <Toggle
                  enabled={cd.mention_animation ?? true}
                  onChange={() => setDesign({ mention_animation: !(cd.mention_animation ?? true) })}
                />
              }
            />
            <SubControl
              title="Keep tinted"
              onReset={resetFor(['chat_design.mention_hold', false])}
              control={
                <Toggle
                  enabled={cd.mention_hold ?? false}
                  onChange={() => setDesign({ mention_hold: !(cd.mention_hold ?? false) })}
                />
              }
            />
            {(cd.mention_hold ?? false) && (
              <SubControl
                title="Fill"
                onReset={resetFor(['chat_design.mention_fill_style', 'wash'])}
                control={
                  <SegmentedSelect<'wash' | 'solid'>
                    value={cd.mention_fill_style ?? 'wash'}
                    onChange={(mention_fill_style) => setDesign({ mention_fill_style })}
                    options={[
                      { value: 'wash', label: 'Fade' },
                      { value: 'solid', label: 'Full fill' },
                    ]}
                  />
                }
              />
            )}
          </SubControls>
          {!livePreview && (
            <div className="pt-3">
              <MentionRowPreview
                design={cd}
                hold={cd.mention_hold ?? false}
                fillStyle={
                  cd.mention_fill_style === 'solid' || settings.chat_highlights?.appearance?.display_style === 'solid'
                    ? 'solid'
                    : 'wash'
                }
                opacity={settings.chat_highlights?.appearance?.opacity ?? 20}
                mentionColor={cd.mention_color ?? '#ff4444'}
                replyColor={cd.reply_color ?? '#ff6b6b'}
              />
            </div>
          )}
        </SettingsRow>

        {/* SN-284: every app (Rust decides the pins; each shell draws them). */}
          <SettingsRow
            title="Pin mentions"
            onReset={resetFor(
              ['chat_design.pin_mentions', false],
              ['chat_design.pin_mentions_minutes', PIN_MINUTES_DEFAULT],
              ['chat_design.pin_mentions_max', PIN_MAX_DEFAULT],
            )}
            description="A mention, a reply to you, a highlight word or a gift sub stays pinned at the top of the chat you're reading, in case you were away when it landed."
            help={
              IS_MOBILE
                ? "Tap a pin to jump to it. The X puts one away, and Clear all puts them all away. A pin's time counts while you're using StreamNook."
                : "Click a pin to jump to it. The X puts one away in every window, and Clear all puts them all away. A pin's time counts while you're using StreamNook."
            }
            control={
              <Toggle
                enabled={cd.pin_mentions === true}
                onChange={() =>
                  void setSettingsFields({ 'chat_design.pin_mentions': cd.pin_mentions !== true }).catch(() => {})
                }
              />
            }
          >
            {cd.pin_mentions === true && (
              <SubControls>
                <SubControl
                  title="For"
                  onReset={resetFor(['chat_design.pin_mentions_minutes', PIN_MINUTES_DEFAULT])}
                  control={
                    <Dropdown<number>
                      value={cd.pin_mentions_minutes}
                      onChange={(v) => void setSettingsFields({ 'chat_design.pin_mentions_minutes': v }).catch(() => {})}
                      ariaLabel={t('chat-settings-pin-duration')}
                      // A value set elsewhere (an imported file) still shows;
                      // "Until I close them" sorts last.
                      options={[...new Set([...PIN_MINUTES, cd.pin_mentions_minutes, PIN_UNTIL_CLOSED])]
                        .sort((a, b) => (a === PIN_UNTIL_CLOSED ? 1 : b === PIN_UNTIL_CLOSED ? -1 : a - b))
                        .map((m) => ({ value: m, label: pinMinutesLabel(m, t) }))}
                    />
                  }
                />
                <SubControl
                  title="Most at once"
                  onReset={resetFor(['chat_design.pin_mentions_max', PIN_MAX_DEFAULT])}
                  control={
                    <PinMaxStepper
                      value={cd.pin_mentions_max}
                      onChange={(v) => void setSettingsFields({ 'chat_design.pin_mentions_max': v }).catch(() => {})}
                    />
                  }
                />
              </SubControls>
            )}
            <div className="pt-3">
              <SettingPreview caption={t('chat-settings-pins-caption')}>
                <div className="glass-panel flex justify-center rounded-lg px-3 py-3" aria-hidden inert>
                  <div className="w-full max-w-sm">
                    <MentionPinsBlock
                      pins={SAMPLE_PINS}
                      form="full"
                      shown={false}
                      warm={false}
                      phone={IS_MOBILE}
                      onOpenOwn={noopPin}
                      onOpenOther={noopPin}
                    />
                  </div>
                </div>
              </SettingPreview>
            </div>
          </SettingsRow>

        {IS_MOBILE && (
          <SettingsRow
            title="Vibration"
            description="A short buzz when a message says your name, on top of the highlight."
            control={<Toggle enabled={mentionHaptic} onChange={() => setMentionHaptic(!mentionHaptic)} />}
          />
        )}

        <SettingsRow
          title={IS_MOBILE ? 'Paint' : '7TV paint'}
          logo={IS_MOBILE ? <ServiceMark id="7tv" size={14} /> : undefined}
          onReset={resetFor(['chat_design.paint_mentions_in_body', true])}
          description="Draws a mentioned name in that person's 7TV paint instead of a flat color."
          help="Off shows mentions in the chatter's plain name color."
          control={
            <Toggle
              enabled={cd.paint_mentions_in_body}
              onChange={() => setDesign({ paint_mentions_in_body: !cd.paint_mentions_in_body })}
            />
          }
        />

        <SettingsRow
          title="Thread color"
          onReset={resetFor(['chat_design.reply_color', '#ff6b6b'])}
          description="The color that marks replies in a thread."
        >
          <ColorSwatch
            value={cd.reply_color ?? '#ff6b6b'}
            onChange={(color) => setDesign({ reply_color: color })}
            tooltip={t('chat-settings-reply-thread-color')}
          />
        </SettingsRow>

        <SettingsRow
          title="Reply preview"
          onReset={resetFor(['chat_design.reply_style', 'full'])}
          description="How a reply shows the message it answers: a context line above it, an @name at the start, or nothing."
        >
          <SegmentedSelect<'full' | 'mention' | 'off'>
            fullWidth={IS_MOBILE}
            value={cd.reply_style}
            onChange={(reply_style) => setDesign({ reply_style })}
            options={[
              { value: 'full', label: 'Context line' },
              { value: 'mention', label: '@name' },
              { value: 'off', label: 'Off' },
            ]}
          />
        </SettingsRow>
      </SettingsSection>
      {page === 'highlights' && (
        <>
          <HighlightAppearanceSettings livePreview={livePreview} />
          <StreamNookHighlightsSettings />
          <BuiltInHighlightsSettings />
          <HighlightPhrasesSettings />
          <UserHighlightsSettings />
          <BadgeHighlightsSettings />
          <CustomSoundsSettings />
        </>
      )}
      </>
      )}

      {show('layout') && (
      <>
      <SettingsSection
        label="Links"
        description="How links in chat look, and which sites expand into a preview card on their own."
      >
        <SettingsRow
          title="Link previews"
          onReset={resetFor(['chat_design.link_previews', true], ['chat_design.link_preview_keep_link', false])}
          description="Off keeps links as plain text, Card + Link adds a preview card under the link, and Clean shows only the card."
          help={
            // The phone has the Load preview button too, so its words keep it,
            // with a tap where the desktop hovers.
            IS_MOBILE
              ? 'In Clean, tap the card to open where it goes. StreamNook fetches the page from your phone to build the card, so the site sees a visit from you. Trusted sites expand on their own; every other link shows a Load preview button, and the shield beside it trusts the site from chat. Popular sites are trusted out of the box.'
              : 'In Clean, hover the card to see where it goes. StreamNook fetches the page from your PC to build the card, so the site sees a visit from you. Trusted sites expand on their own; every other link shows a Load preview button, and the shield on that button trusts the site from chat. Popular sites are trusted out of the box.'
          }
        >
          <SegmentedSelect<'off' | 'with_link' | 'clean'>
            fullWidth={IS_MOBILE}
            value={
              !cd.link_previews ? 'off' : cd.link_preview_keep_link ? 'with_link' : 'clean'
            }
            onChange={(mode) => {
              if (mode === 'off') {
                setDesign({ link_previews: false });
              } else {
                setDesign({ link_previews: true, link_preview_keep_link: mode === 'with_link' });
              }
            }}
            options={[
              { value: 'off', label: 'Off' },
              { value: 'with_link', label: 'Card + Link' },
              { value: 'clean', label: 'Clean' },
            ]}
          />
          {cd.link_previews && (
            <SubControls>
              <SubControl
                title="Trusted sites"
                stacked
                control={
                  <TrustedSourcesEditor domains={cd.link_preview_trusted_domains} />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Short links"
          onReset={resetFor(['chat_design.shorten_links', true])}
          description="Shows each link as a compact label, the site plus a short path, instead of the full raw URL."
          help={
            IS_MOBILE
              ? 'The full link still opens on tap and shows when you press and hold.'
              : 'The full link still opens on click and shows on hover.'
          }
          control={
            <Toggle
              enabled={cd.shorten_links ?? true}
              onChange={() => setDesign({ shorten_links: !(cd.shorten_links ?? true) })}
            />
          }
        />

        <SettingsRow
          title="Color"
          onReset={resetFor(['chat_design.link_color', ''])}
          description="The color of links in chat. Leave it on the default to follow the theme."
        >
          <ColorSwatch
            value={cd.link_color || '#8ab4ff'}
            onChange={(color) => setDesign({ link_color: color })}
            tooltip={t('chat-settings-link-color')}
          />
        </SettingsRow>

        <SettingsRow
          title="Underline"
          onReset={resetFor(['chat_design.link_underline', true])}
          description="Off leaves links colored but not underlined."
          control={<Toggle enabled={cd.link_underline} onChange={() => setDesign({ link_underline: !cd.link_underline })} />}
        />
      </SettingsSection>

      <SettingsSection
        label="Emotes"
        description={
          IS_MOBILE
            ? 'How big emotes are, how they animate, and how much they grow when you press and hold one.'
            : 'How big emotes are, how they animate, and how much they grow when you hover one.'
        }
      >
        <SettingsRow
          title="Emoji style"
          onReset={resetFor(['chat_design.emoji_style', 'apple'])}
          description="Which set draws the emoji in messages. System uses your device's own."
        >
          <Dropdown<'system' | 'apple' | 'google' | 'twitter' | 'facebook'>
            value={cd.emoji_style}
            onChange={(emoji_style) => setDesign({ emoji_style })}
            className="w-full"
            ariaLabel={t('chat-settings-emoji-style')}
            options={[
              { value: 'apple', label: 'Apple' },
              { value: 'google', label: 'Google' },
              { value: 'twitter', label: 'Twitter' },
              { value: 'facebook', label: 'Facebook' },
              { value: 'system', label: t('chat-settings-emoji-system') },
            ]}
          />
        </SettingsRow>

        {smiley.view && (
          <SettingsRow
            title="Smiley style"
            description="How :) ;) <3 look when you type them. This changes your Twitch account, so everyone sees your pick."
            help="Twitch keeps this on your account, the same choice its Prime and Turbo settings make, so twitch.tv and other apps show it too."
          >
            <SmileyStylePicker view={smiley.view} pending={smiley.pending} onSelect={smiley.select} />
          </SettingsRow>
        )}

        <SettingsRow
          title="Personal emotes"
          logo={IS_MOBILE ? <ServiceMark id="7tv" size={14} /> : undefined}
          onReset={resetFor(['chat_design.show_personal_emotes', true])}
          description="Emotes from a chatter's own 7TV personal set. Off shows the text they typed instead."
          control={
            <Toggle
              enabled={cd.show_personal_emotes}
              onChange={() => setDesign({ show_personal_emotes: !cd.show_personal_emotes })}
            />
          }
        />

        <SettingsRow
          title="Blur unlisted 7TV emotes"
          logo={IS_MOBILE ? <ServiceMark id="7tv" size={14} /> : undefined}
          onReset={resetFor(['chat_design.blur_unlisted_7tv_emotes', false])}
          description="Blur 7TV emotes not approved for listing on 7tv.app. Select a blurred emote to reveal it."
          control={
            <Toggle
              enabled={cd.blur_unlisted_7tv_emotes}
              onChange={() => setDesign({ blur_unlisted_7tv_emotes: !cd.blur_unlisted_7tv_emotes })}
            />
          }
        />

        <SettingsRow
          title="Emote words"
          onReset={resetFor(
            ['chat_design.emote_words', 'off'],
            ['chat_design.emote_words_sentences_only', true],
            ['chat_design.emote_words_scale', 1],
          )}
          description="Shows the word that was typed with each emote, so a message made mostly of emotes still reads as a sentence."
          help="Under puts the word in small print beneath the emote, After follows the emote with it, and Chips pairs a small emote with the word in a pill. Word size makes the word smaller or larger than its look's own size; the preview shows it as you drag. Sentences only leaves messages that are nothing but emotes as they are."
        >
          <div className="space-y-3">
            <SegmentedSelect<EmoteWordsLook>
              fullWidth={IS_MOBILE}
              value={cd.emote_words}
              onChange={(emote_words) => setDesign({ emote_words })}
              onPreview={setEmoteWordsHover}
              options={EMOTE_WORDS_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
            />
            {!livePreview && (
              <EmoteWordsPreview
                design={cd}
                look={emoteWordsHover ?? cd.emote_words}
                sentencesOnly={cd.emote_words_sentences_only}
                wordScale={cd.emote_words_scale}
              />
            )}
          </div>
          {cd.emote_words !== 'off' && (
            <SubControls>
              <SubControl
                title="Word size"
                onReset={resetFor(['chat_design.emote_words_scale', 1])}
                control={
                  <InlineSlider
                    value={cd.emote_words_scale}
                    min={0.6}
                    max={1.4}
                    step={0.05}
                    label={t('chat-settings-emote-word-size')}
                    format={(v) => `${v.toFixed(2)}x`}
                    onChange={(emote_words_scale) => setDesign({ emote_words_scale })}
                  />
                }
              />
              <SubControl
                title="Sentences only"
                onReset={resetFor(['chat_design.emote_words_sentences_only', true])}
                control={
                  <Toggle
                    enabled={cd.emote_words_sentences_only}
                    onChange={() => setDesign({ emote_words_sentences_only: !cd.emote_words_sentences_only })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>

        <SettingsRow
          title="Animation"
          onReset={resetFor(['chat_design.animate_emotes', 'always'])}
          description={
            IS_MOBILE
              ? 'Play animated emotes, or show only their first frame. Never is the lightest on the GPU in a fast chat.'
              : 'Play animated emotes always, only while you hover a message, or never (first frame). Never is the lightest on the GPU in a fast chat.'
          }
        >
          {/* No hover on a touch screen: a saved "On hover" behaves as Always
              on mobile (ChatMessage animates emotes and GIFs on touch unless the
              viewer picks Never), so the phone shows it as Always and only writes
              when the viewer picks something (SN-854). */}
          <SegmentedSelect<'always' | 'hover' | 'never'>
            fullWidth={IS_MOBILE}
            value={IS_MOBILE && cd.animate_emotes === 'hover' ? 'always' : (cd.animate_emotes ?? 'always')}
            onChange={(animate_emotes) => setDesign({ animate_emotes })}
            options={
              IS_MOBILE
                ? [
                    { value: 'always', label: t('settings-opt-always') },
                    { value: 'never', label: t('settings-opt-never') },
                  ]
                : [
                    { value: 'always', label: t('settings-opt-always') },
                    { value: 'hover', label: t('settings-opt-on-hover') },
                    { value: 'never', label: t('settings-opt-never') },
                  ]
            }
          />
        </SettingsRow>

        <SettingsRow
          title="GIFs"
          onReset={resetFor(['chat_design.show_chat_gifs', true])}
          description={
            IS_MOBILE
              ? 'Twitch lets Tier 2 and Tier 3 subscribers post GIFs. Off swaps each one for a small chip you can tap to reveal.'
              : 'Twitch lets Tier 2 and Tier 3 subscribers post GIFs. Off swaps each one for a small chip you can click to reveal.'
          }
          help={
            IS_MOBILE
              ? 'GIFs also follow Animation: Never shows the chip instead.'
              : 'GIFs also follow Animation: Never shows the chip, On hover plays them while you hover the message.'
          }
          control={
            <Toggle
              enabled={cd.show_chat_gifs ?? true}
              onChange={() => setDesign({ show_chat_gifs: !(cd.show_chat_gifs ?? true) })}
            />
          }
        >
          {/* Not tied to the switch: a GIF revealed from its chip draws at
              this size too. */}
          <SubControls>
            <SubControl
              title="Size"
              onReset={resetFor(['chat_design.gif_scale', 1])}
              control={
                <InlineSlider
                  value={cd.gif_scale}
                  min={0.5}
                  max={2}
                  step={0.05}
                  label={t('chat-settings-gif-size')}
                  format={(v) => `${v.toFixed(2)}x`}
                  onChange={(gif_scale) => setDesign({ gif_scale })}
                />
              }
            />
          </SubControls>
        </SettingsRow>

        <SettingsRow
          title={`Size: ${(cd.emote_scale ?? 1).toFixed(2)}x`}
          onReset={resetFor(['chat_design.emote_scale', 1])}
          description="Scales emotes in chat relative to the text, with 1.00x being the default size."
        >
          <input
            type="range"
            min="0.5"
            max="3"
            step="0.05"
            value={cd.emote_scale ?? 1}
            onChange={(e) => setDesign({ emote_scale: parseFloat(e.target.value) })}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        {/* Desktop only: a phone never shows emote tooltips (Tooltip.tsx
            returns early on IS_MOBILE). */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Hover size"
            shownTitle={t('chat-settings-hover-size-title', {
              size: t((HOVER_SIZE_OPTIONS.find((o) => o.px === cd.emote_hover_size) ?? HOVER_SIZE_OPTIONS[1]).labelKey),
            })}
            onReset={resetFor(['chat_design.emote_hover_size', 96])}
            description={
              cd.compact_emote_tooltips
                ? 'Off while Compact is on, since that replaces the hover card with just the emote name.'
                : 'How large an emote grows when you hover it, in chat and in the emote menu.'
            }
            help='Hover the sample below to try the chosen size. The size of emotes in the message still follows Size above. Compact shows just the emote name on hover instead of the card and its "Right-click to copy" hint.'
          >
            <div className={`space-y-3 ${cd.compact_emote_tooltips ? 'pointer-events-none opacity-50' : ''}`}>
              <SegmentedSelect<HoverSizeKey>
                value={(HOVER_SIZE_OPTIONS.find((o) => o.px === cd.emote_hover_size) ?? HOVER_SIZE_OPTIONS[1]).value}
                options={HOVER_SIZE_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
                onChange={(v) => {
                  const opt = HOVER_SIZE_OPTIONS.find((o) => o.value === v) ?? HOVER_SIZE_OPTIONS[1];
                  setDesign({ emote_hover_size: opt.px });
                }}
              />
              <EmoteHoverDemo hoverSize={cd.emote_hover_size} emoteScale={cd.emote_scale} />
            </div>
            <SubControls>
              <SubControl
                title="Compact"
                onReset={resetFor(['chat_design.compact_emote_tooltips', false])}
                control={
                  <Toggle
                    enabled={cd.compact_emote_tooltips}
                    onChange={() => setDesign({ compact_emote_tooltips: !cd.compact_emote_tooltips })}
                  />
                }
              />
            </SubControls>
          </SettingsRow>
        )}

        <SettingsRow
          title={`Spacing: ${(cd.emote_margin ?? 0.125).toFixed(3)}rem`}
          onReset={resetFor(['chat_design.emote_margin', 0.125])}
          description="Space on each side of an emote; go negative to let neighboring emotes overlap."
        >
          <input
            type="range"
            min="-0.5"
            max="0.5"
            step="0.025"
            value={cd.emote_margin ?? 0.125}
            onChange={(e) => setDesign({ emote_margin: parseFloat(e.target.value) })}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title={IS_MOBILE ? 'Notices' : '7TV notices'}
          logo={IS_MOBILE ? <ServiceMark id="7tv" size={14} /> : undefined}
          onReset={resetFor(['chat_design.seventv_emote_notices', true])}
          description="Shows a chat notice when a mod adds, removes, or renames a 7TV emote in the channel."
          help="The new emote is usable right away either way."
          control={
            <Toggle
              enabled={cd.seventv_emote_notices ?? true}
              onChange={() => setDesign({ seventv_emote_notices: !(cd.seventv_emote_notices ?? true) })}
            />
          }
        />
      </SettingsSection>

      <SettingsSection
        label="Emote Effects"
        description="Emotes that change the emote beside them, and Twitch's giant power-up emotes."
      >
        {/* On the phone the service's mark stands in for its name, as on the
            iPhone page and in the settings search; desktop search still lands
            on the written titles. */}
        <SettingsRow
          title={IS_MOBILE ? 'Effects' : 'FFZ effects'}
          logo={IS_MOBILE ? <ServiceMark id="ffz" size={14} /> : undefined}
          onReset={resetFor(['chat_design.ffz_emote_effects', true])}
          description="Applies FrankerFaceZ modifiers (wide, flips, rainbow, shake) to the emote before them, the way FFZ does."
          help="Off shows modifier emotes as plain overlay emotes."
          control={
            <Toggle
              enabled={cd.ffz_emote_effects}
              onChange={() => setDesign({ ffz_emote_effects: !cd.ffz_emote_effects })}
            />
          }
        />

        <SettingsRow
          title={IS_MOBILE ? 'Modifiers' : 'BetterTTV modifiers'}
          logo={IS_MOBILE ? <ServiceMark id="bttv" size={14} /> : undefined}
          onReset={resetFor(['chat_design.bttv_emote_modifiers', true])}
          description="Applies BetterTTV modifiers (w! wide, h! and v! flips, c! cursed, p! party, s! shake) to the emote after them, the way BetterTTV does."
          help="Off shows the modifiers as plain emotes."
          control={
            <Toggle
              enabled={cd.bttv_emote_modifiers}
              onChange={() => setDesign({ bttv_emote_modifiers: !cd.bttv_emote_modifiers })}
            />
          }
        />

        <SettingsRow
          title="Show emote modifier text"
          onReset={resetFor(['chat_design.show_emote_modifier_text', false])}
          description="Shows hidden emote modifier codes like w! or c! beside modified emotes while keeping their visual effects."
          control={
            <Toggle
              enabled={cd.show_emote_modifier_text}
              onChange={() => setDesign({ show_emote_modifier_text: !cd.show_emote_modifier_text })}
            />
          }
        />

        <SettingsRow
          title="Giant emotes"
          onReset={resetFor(['chat_design.giant_emotes', true])}
          description={'Draws the last emote of a "Gigantify an Emote" power-up message at 4x below the message, like Twitch does.'}
          help="Off shows the emote inline at its normal size. Position puts it under the message on the left, centered or on the right, or keeps it in the text at its normal size."
          control={
            <Toggle
              enabled={cd.giant_emotes}
              onChange={() => setDesign({ giant_emotes: !cd.giant_emotes })}
            />
          }
        >
          {cd.giant_emotes && (
            <SubControls>
              <SubControl
                title="Position"
                onReset={resetFor(['chat_design.giant_emote_align', 'center'])}
                control={
                  <SegmentedSelect<'left' | 'center' | 'right' | 'inline'>
                    value={cd.giant_emote_align}
                    onChange={(giant_emote_align) => setDesign({ giant_emote_align })}
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'center', label: 'Center' },
                      { value: 'right', label: 'Right' },
                      { value: 'inline', label: 'In the text' },
                    ]}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>
      </>
      )}

      {show('input') && (
      <>
      <SettingsSection
        label="Chat Input"
        description="Small conveniences in the box where you type, and which buttons sit around it."
      >
        <SettingsRow
          title="Duplicate sends"
          onReset={resetFor(['chat_input.bypass_duplicate', false])}
          description="Lets you send the same message twice in a row by adding an invisible character, so Twitch does not reject the second send."
          help="Twitch normally blocks identical messages sent back to back. Handy for repeating an emote."
          control={
            <Toggle
              enabled={settings.chat_input?.bypass_duplicate ?? false}
              onChange={() => setInput({ bypass_duplicate: !(settings.chat_input?.bypass_duplicate ?? false) })}
            />
          }
        />
        {/* Desktop only: there is no Ctrl to hold on a phone keyboard. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Ctrl+Enter"
            onReset={resetFor(['chat_input.quick_send', false])}
            description="Sends the message and keeps the text in the box, so you can send it again straight away."
            help="Plain Enter still sends and clears the box as normal."
            control={
              <Toggle
                enabled={settings.chat_input?.quick_send ?? false}
                onChange={() => setInput({ quick_send: !(settings.chat_input?.quick_send ?? false) })}
              />
            }
          />
        )}
        <SettingsRow
          title="Spellcheck"
          onReset={resetFor(['chat_input.spellcheck_enabled', true])}
          description={
            // The phone's spelling comes from its keyboard, which does not
            // know emotes or chatter names, so its line promises only the
            // underline and the tap.
            IS_MOBILE
              ? 'Underlines misspelled words as you type and offers corrections when you tap one.'
              : 'Underlines misspelled words as you type and offers corrections when you right-click one. Emotes, chatters, commands and links are left alone.'
          }
          help={
            IS_MOBILE
              ? undefined
              : 'Dictionary holds the words you have taught it, added when you pick Add to dictionary on a word in chat. Remove one here after a mis-click.'
          }
          control={
            <Toggle
              enabled={settings.chat_input?.spellcheck_enabled ?? true}
              onChange={() => setInput({ spellcheck_enabled: !(settings.chat_input?.spellcheck_enabled ?? true) })}
            />
          }
        >
          {/* A phone's keyboard checks spelling and never reads these words,
              so the Dictionary is the desktop's alone. */}
          {caps.spell_dictionary && (settings.chat_input?.spellcheck_enabled ?? true) && (
            <SubControls>
              <SubControl title="Dictionary" stacked control={<SpellcheckDictionary />} />
            </SubControls>
          )}
        </SettingsRow>
        <SettingsRow
          title="Chat modes"
          onReset={resetFor(['chat_input.show_room_modes', true])}
          description={
            IS_MOBILE
              ? 'Shows when a channel limits who can chat, like emote-only or slow mode.'
              : "Tells you when a channel's chat limits stop you from chatting, like followers-only, subscriber-only or slow mode."
          }
          help={
            IS_MOBILE
              ? 'While a mode stops you from chatting, the message box names it in place of Send a message and says what to do, like Follow to chat or You can chat in 4 minutes. A mode that spares you, say as a moderator or a long-time follower, shows nothing. The chat menu lists every mode that is on. During slow mode the send button counts down until you can send again. Shown for Twitch and Kick.'
              : 'When it limits you names the mode in place of Send a message only while it stops you from chatting, and says what to do, like Follow to chat or You can chat in 4 minutes. A mode that spares you, say as a moderator or a long-time follower, shows nothing. Always keeps one small chip at the end of the message box whenever a mode is on; hover or tap it for every mode. During slow mode the send button counts down until you can send again. Shown for Twitch and Kick.'
          }
          control={
            <Toggle
              enabled={settings.chat_input?.show_room_modes ?? true}
              onChange={() => setInput({ show_room_modes: !(settings.chat_input?.show_room_modes ?? true) })}
            />
          }
        >
          {/* The style picks the chip in the message box, which phones do not draw. */}
          {!IS_MOBILE && (settings.chat_input?.show_room_modes ?? true) && (
            <SubControls>
              <SubControl
                title="Style"
                onReset={resetFor(['chat_input.room_modes_style', 'prompt'])}
                control={
                  <SegmentedSelect<'chip' | 'prompt'>
                    value={settings.chat_input?.room_modes_style ?? 'prompt'}
                    onChange={(room_modes_style) => setInput({ room_modes_style })}
                    onPreview={setRoomModesStyleHover}
                    options={[
                      { value: 'prompt', label: 'When it limits you' },
                      { value: 'chip', label: 'Always' },
                    ]}
                  />
                }
              />
            </SubControls>
          )}
          {!livePreview && (settings.chat_input?.show_room_modes ?? true) && (
            <div className="pt-3">
              <RoomModesPreview style={IS_MOBILE ? 'prompt' : (roomModesStyleHover ?? settings.chat_input?.room_modes_style ?? 'prompt')} />
            </div>
          )}
        </SettingsRow>
        <SettingsRow
          title="Hide placeholder"
          onReset={resetFor(['chat_input.hide_placeholder', false])}
          description="Leaves the message box empty instead of prompting you to send a message. Notices you can act on, like read-only or subscriber-only mode, still show."
          control={
            <Toggle
              enabled={settings.chat_input?.hide_placeholder ?? false}
              onChange={() => setInput({ hide_placeholder: !(settings.chat_input?.hide_placeholder ?? false) })}
            />
          }
        />
        {!IS_MOBILE && (
          <SettingsRow
            title="Match chat font size"
            onReset={resetFor(['chat_input.match_chat_font_size', false])}
            description="Scales the message box text to match your chat font size instead of staying at 14px."
            control={
              <Toggle
                enabled={settings.chat_input?.match_chat_font_size ?? false}
                onChange={() => setInput({ match_chat_font_size: !(settings.chat_input?.match_chat_font_size ?? false) })}
              />
            }
          />
        )}
        {!IS_MOBILE && (
          <SettingsRow
            title="Emote preview in message box"
            onReset={resetFor(['chat_input.show_emote_preview', true])}
            description="Shows recognized emotes in a compact strip above the message box as you type so you can confirm they matched before sending."
            control={
              <Toggle
                enabled={settings.chat_input?.show_emote_preview ?? true}
                onChange={() => setInput({ show_emote_preview: !(settings.chat_input?.show_emote_preview ?? true) })}
              />
            }
          />
        )}
        <SettingsRow
          title="Hide emote button"
          onReset={resetFor(['chat_input.hide_emote_button', false])}
          description={
            // On this phone the suggestions strip inserts an emote but does
            // not open the picker, so its words promise only the strip.
            IS_MOBILE
              ? 'Removes the emote button from inside the message box, and with it the emote picker. Emote suggestions still show above the box.'
              : 'Removes the emote button from inside the message box, and with it the menu of emotes, GIFs and commands. Tab completion, : search and typing / still work.'
          }
          help={
            IS_MOBILE
              ? undefined
              : 'The emote button opens one menu for everything that goes into a message: Emotes, GIFs where the channel allows them, and Commands, a browsable list of every command you can run here with examples you can click into the box. It wears the emote chat is using most right now, and hovering it shows the GIF and command cards behind it.'
          }
          control={
            <Toggle
              enabled={settings.chat_input?.hide_emote_button ?? false}
              onChange={() => setInput({ hide_emote_button: !(settings.chat_input?.hide_emote_button ?? false) })}
            />
          }
        />
        <SettingsRow
          title="Default emote tab"
          onReset={resetFor(['chat_input.default_emote_tab', 'auto'])}
          description="Which tab the emote picker opens on first. Falls back to the channel's default when that tab isn't available."
        >
          <Dropdown<DefaultEmoteTab>
            value={settings.chat_input?.default_emote_tab ?? 'auto'}
            onChange={(default_emote_tab) => setInput({ default_emote_tab })}
            className="w-full"
            ariaLabel={t('chat-settings-default-emote-tab')}
            options={[
              { value: 'auto', label: t('chat-settings-emote-tab-auto') },
              { value: 'recent', label: t('chat-settings-emote-tab-recent') },
              { value: 'favorites', label: t('chat-settings-emote-tab-favorites') },
              { value: 'emoji', label: t('chat-settings-emote-tab-emoji') },
              { value: 'twitch', label: 'Twitch' },
              { value: '7tv', label: '7TV' },
              { value: 'bttv', label: 'BetterTTV' },
              { value: 'ffz', label: 'FrankerFaceZ' },
            ]}
          />
        </SettingsRow>
        {/* The phones' inbox tray: which end of the message bar it takes. */}
        {IS_MOBILE && (
          <SettingsRow
            title="Inbox button"
            onReset={resetFor(['chat_input.inbox_button_side', 'left'])}
            description="Which end of the message bar the inbox sits at. Right swaps it with the chat menu, for a right thumb."
            control={
              <SegmentedSelect<'left' | 'right'>
                value={settings.chat_input?.inbox_button_side === 'right' ? 'right' : 'left'}
                onChange={(inbox_button_side) => setInput({ inbox_button_side })}
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'right', label: 'Right' },
                ]}
              />
            }
          >
            <div className="pt-3">
              <InboxButtonPreview side={settings.chat_input?.inbox_button_side === 'right' ? 'right' : 'left'} />
            </div>
          </SettingsRow>
        )}
        <SettingsRow
          title="Wallet balance"
          onReset={resetFor(['chat_input.hide_points_balance', false], ['chat_input.show_points_balance_inline', false])}
          description={
            IS_MOBILE
              ? 'Always shows your balance beside the wallet button in the message box. Hidden keeps just the icon, and the wallet shows your balance when you open it.'
              : 'Always shows your channel points and bits beside the wallet button next to the message box. Hidden removes the button, which still comes back whenever a bonus chest is waiting.'
          }
          help={
            IS_MOBILE
              ? 'The wallet holds what you can spend in a channel: its channel points rewards, and bits where the channel takes cheers.'
              : 'The wallet holds what you can spend in a channel: its channel points rewards, and bits where the channel takes cheers. Hover the button for your exact balances.'
          }
          control={IS_MOBILE ? undefined : walletChoice}
        >
          {IS_MOBILE && walletChoice}
          {/* The phone's wallet button never goes away, so its gains always play. */}
          {(IS_MOBILE || !settings.chat_input?.hide_points_balance) && (
            <SubControls>
              <SubControl
                title="Show gains"
                onReset={resetFor(['chat_input.wallet_gains', 'all'])}
                control={
                  <SegmentedSelect<'all' | 'chest'>
                    value={settings.chat_input?.wallet_gains === 'chest' ? 'chest' : 'all'}
                    onChange={(gains) => setInput({ wallet_gains: gains })}
                    options={[
                      { value: 'all', label: 'Every gain' },
                      { value: 'chest', label: 'Bonus chest only' },
                    ]}
                  />
                }
              />
              {(IS_MOBILE ? walletMode === 'always' : !settings.chat_input?.hide_points_balance) && (
                <SubControl
                  title="Hide bits balance"
                  onReset={resetFor(['chat_input.hide_bits_balance', false])}
                  control={
                    <Toggle
                      enabled={settings.chat_input?.hide_bits_balance ?? false}
                      onChange={() => setInput({ hide_bits_balance: !(settings.chat_input?.hide_bits_balance ?? false) })}
                    />
                  }
                />
              )}
            </SubControls>
          )}
        </SettingsRow>

      </SettingsSection>

      <ImageUploadSettings />

      <ChatTranslationSettings />

      {/* Only the wording differs between shells, and it differs through a
          ternary rather than a rewrite: these strings are mirrored in the
          settings search index and the command palette, neither of which is
          platform-aware, so changing the desktop copy here would silently
          desync three files. */}
      <SettingsSection
        label="Autocomplete"
        // A phone has no Tab key: it shows the iPhone page's name, while
        // search and the glyph table still find the section by its label.
        shownLabel={IS_MOBILE ? t('chat-settings-suggestions') : undefined}
        description={
          IS_MOBILE
            ? 'Type part of an emote name in chat to see matching emotes above the input. Swipe the strip to see more, tap one to use it. With Only after a colon on, start the word with a colon.'
            : 'Press Tab to complete the emote you are typing, or type : and a letter to see every emote you can use.'
        }
        id="settings-section-emote-tab-completion"
      >
        <SettingsRow
          title="Emotes"
          onReset={resetFor(['chat_input.emote_tab_complete_enabled', true])}
          description={
            IS_MOBILE
              ? 'Suggest matching emotes as you type.'
              : 'Press Tab to complete the emote you are typing, in a carousel or a list.'
          }
          help={
            IS_MOBILE
              ? 'Only after a colon: a plain word gets no suggestions. Start it with a colon, like :lul, to see matching emotes, or with @ to see chatters. Emote matching: Starts With needs the emote to begin with what you typed; Contains matches it anywhere in the name.'
              : 'Style: Carousel puts the best match straight into your message, and each Tab after that swaps in the next one (Shift+Tab goes back; on an empty spot it starts with your favorites and this channel\'s emotes). List opens every emote you can use with where it comes from; arrows move, Tab or Enter inserts, Esc closes. Matching: Starts With needs the emote to begin with what you typed, Contains matches anywhere in the name.'
          }
          control={
            <Toggle
              enabled={settings.chat_input?.emote_tab_complete_enabled ?? true}
              onChange={() =>
                setInput({
                  emote_tab_complete_enabled: !(settings.chat_input?.emote_tab_complete_enabled ?? true),
                })
              }
            />
          }
        >
          {(settings.chat_input?.emote_tab_complete_enabled ?? true) && (
            <SubControls>
              {!IS_MOBILE && (
                <SubControl
                  title="Style"
                  onReset={resetFor(['chat_input.emote_tab_style', 'carousel'])}
                  control={
                    <SegmentedSelect<'carousel' | 'list'>
                      value={settings.chat_input?.emote_tab_style ?? 'carousel'}
                      options={[
                        { value: 'carousel', label: 'Carousel' },
                        { value: 'list', label: 'List' },
                      ]}
                      onChange={(v) => setInput({ emote_tab_style: v })}
                    />
                  }
                />
              )}
              {!IS_MOBILE && (
                <SubControl
                  title="Matching"
                  onReset={resetFor(['chat_input.emote_tab_complete_match_mode', 'starts_with'])}
                  control={
                    <SegmentedSelect<'starts_with' | 'includes'>
                      value={settings.chat_input?.emote_tab_complete_match_mode ?? 'starts_with'}
                      options={[
                        { value: 'starts_with', label: 'Starts with' },
                        { value: 'includes', label: 'Contains' },
                      ]}
                      onChange={(v) => setInput({ emote_tab_complete_match_mode: v })}
                    />
                  }
                />
              )}
              {/* The phones' strip: Rust answers only a colon or @ word
                  (emote_match.rs fill_gate). One path per write, so a stale
                  copy of chat_input never writes the rest back. */}
              {IS_MOBILE && (
                <SubControl
                  title="Only after a colon"
                  onReset={
                    (settings.chat_input?.emote_suggest_colon_only ?? false)
                      ? () => void setSettingsFields({ 'chat_input.emote_suggest_colon_only': false }).catch(() => {})
                      : undefined
                  }
                  control={
                    <Toggle
                      enabled={settings.chat_input?.emote_suggest_colon_only ?? false}
                      onChange={() =>
                        void setSettingsFields({
                          'chat_input.emote_suggest_colon_only': !(settings.chat_input?.emote_suggest_colon_only ?? false),
                        }).catch(() => {})
                      }
                    />
                  }
                />
              )}
              {IS_MOBILE && (
                <SubControl
                  title="Emote matching"
                  onReset={
                    (settings.chat_input?.emote_colon_match_mode ?? 'includes') !== 'includes'
                      ? () => void setSettingsFields({ 'chat_input.emote_colon_match_mode': 'includes' }).catch(() => {})
                      : undefined
                  }
                  control={
                    <SegmentedSelect<'starts_with' | 'includes'>
                      value={settings.chat_input?.emote_colon_match_mode ?? 'includes'}
                      options={[
                        { value: 'starts_with', label: 'Starts with' },
                        { value: 'includes', label: 'Contains' },
                      ]}
                      onChange={(v) =>
                        void setSettingsFields({ 'chat_input.emote_colon_match_mode': v }).catch(() => {})
                      }
                    />
                  }
                />
              )}
            </SubControls>
          )}
        </SettingsRow>
        {!IS_MOBILE && (
          <SettingsRow
            title="Colon emotes"
            onReset={resetFor(['chat_input.emote_colon_search_enabled', true])}
            description="Type : and a letter to open the emote menu and see where each emote comes from."
            control={
              <Toggle
                enabled={settings.chat_input?.emote_colon_search_enabled ?? true}
                onChange={() =>
                  setInput({
                    emote_colon_search_enabled: !(settings.chat_input?.emote_colon_search_enabled ?? true),
                  })
                }
              />
            }
          />
        )}
        {!IS_MOBILE && (
          <SettingsRow
            title="Suggest while typing"
            onReset={resetFor(['chat_input.emote_suggest_on_type', false])}
            description="Shows matching emotes as soon as you type 3+ letters of an emote name, without needing : first. Press Tab to complete."
            control={
              <Toggle
                enabled={settings.chat_input?.emote_suggest_on_type ?? false}
                onChange={() =>
                  setInput({
                    emote_suggest_on_type: !(settings.chat_input?.emote_suggest_on_type ?? false),
                  })
                }
              />
            }
          />
        )}
        {!IS_MOBILE && (
          <SettingsRow
            title="Live picker search"
            onReset={resetFor(['chat_input.emote_picker_live_search', true])}
            description="Filters the open emote picker as you type in the message box. Picking an emote replaces the word you were typing."
            control={
              <Toggle
                enabled={settings.chat_input?.emote_picker_live_search ?? true}
                onChange={() =>
                  setInput({
                    emote_picker_live_search: !(settings.chat_input?.emote_picker_live_search ?? true),
                  })
                }
              />
            }
          />
        )}
        {!IS_MOBILE &&
          ((settings.chat_input?.emote_colon_search_enabled ?? true) ||
            (settings.chat_input?.emote_suggest_on_type ?? false)) && (
            <SettingsRow
              title="Colon & suggestion matching"
              onReset={resetFor(['chat_input.emote_colon_match_mode', 'includes'])}
              description="Starts With needs the emote to begin with what you typed; Contains matches it anywhere in the name."
              control={
                <SegmentedSelect<'starts_with' | 'includes'>
                  value={settings.chat_input?.emote_colon_match_mode ?? 'includes'}
                  options={[
                    { value: 'starts_with', label: 'Starts with' },
                    { value: 'includes', label: 'Contains' },
                  ]}
                  onChange={(v) => setInput({ emote_colon_match_mode: v })}
                />
              }
            />
          )}

        <SettingsRow
          title="Chatter names"
          onReset={resetFor(['chat_input.emote_tab_complete_include_chatters', true])}
          description={
            IS_MOBILE
              ? 'Also suggest display names of users currently in chat.'
              : 'Also cycles through the names of people currently in chat.'
          }
          help={
            IS_MOBILE
              ? 'With Only after a colon on, names show only for a word that starts with @. Matching: Starts With needs the name to begin with what you typed; Contains matches it anywhere in the name.'
              : undefined
          }
          control={
            <Toggle
              enabled={settings.chat_input?.emote_tab_complete_include_chatters ?? true}
              onChange={() =>
                setInput({
                  emote_tab_complete_include_chatters: !(settings.chat_input?.emote_tab_complete_include_chatters ?? true),
                })
              }
            />
          }
        >
          {IS_MOBILE &&
            (settings.chat_input?.emote_tab_complete_enabled ?? true) &&
            (settings.chat_input?.emote_tab_complete_include_chatters ?? true) && (
              <SubControls>
                <SubControl
                  title="Matching"
                  onReset={
                    (settings.chat_input?.emote_tab_complete_match_mode ?? 'starts_with') !== 'starts_with'
                      ? () =>
                          void setSettingsFields({ 'chat_input.emote_tab_complete_match_mode': 'starts_with' }).catch(
                            () => {},
                          )
                      : undefined
                  }
                  control={
                    <SegmentedSelect<'starts_with' | 'includes'>
                      value={settings.chat_input?.emote_tab_complete_match_mode ?? 'starts_with'}
                      options={[
                        { value: 'starts_with', label: 'Starts with' },
                        { value: 'includes', label: 'Contains' },
                      ]}
                      onChange={(v) =>
                        void setSettingsFields({ 'chat_input.emote_tab_complete_match_mode': v }).catch(() => {})
                      }
                    />
                  }
                />
              </SubControls>
            )}
        </SettingsRow>
      </SettingsSection>
      </>
      )}

      {show('events') && (
      <>
      <SettingsSection
        label="Channel Points"
        description="Bonus chest pickup on the channel you are watching."
      >
        <SettingsRow
          title="Bonus chests"
          onReset={resetFor(['auto_claim_points_watching', true])}
          description="Collects the bonus chest on the stream you are watching the moment it appears."
          help="When this is off, a claim button appears on the points icon so you can grab it yourself. Only the channel you are watching is claimed."
          control={
            <Toggle
              enabled={settings.auto_claim_points_watching ?? true}
              onChange={() =>
                updateSettings({
                  ...settings,
                  auto_claim_points_watching: !(settings.auto_claim_points_watching ?? true),
                })
              }
            />
          }
        />
      </SettingsSection>

      <SettingsSection
        label="Drops"
        description="Your progress toward drops on the channel you are watching."
      >
        {/* The phones draw their own card, so the bar's preview is desktop only,
            and only where the pinned chat preview is not beside the page. */}
        {!IS_MOBILE && !livePreview && (
          <SettingPreview caption={t('chat-settings-drops-caption')}>
            {/* The lip rises out of the message box, so the preview draws one under it. */}
            <div className="max-w-[340px]">
              <div className="px-2">
                <DropsChatBarView line={dropsPreviewLine(t)} open={false} />
              </div>
              <div className="flex h-[34px] items-center rounded-[10px] border border-borderSubtle bg-background px-3 text-[12px] text-textMuted">
                {t('chat-settings-send-message-sample')}
              </div>
            </div>
          </SettingPreview>
        )}

        <SettingsRow
          title="Drops progress"
          onReset={resetFor(['chat_design.show_drops_in_chat', true])}
          description={
            IS_MOBILE
              ? 'A card at the top of chat shows the next drop you are earning on this channel and how far along it is.'
              : 'A slim bar above the message box shows the next drop you are earning on this channel. Click it to see every reward you can earn here and claim the ones that are ready.'
          }
          help="It only shows while the channel you are watching can earn you a drop. The title bar badge and the Drops page keep working when this is off."
          control={
            <Toggle
              enabled={cd.show_drops_in_chat ?? true}
              onChange={() => setDesign({ show_drops_in_chat: !(cd.show_drops_in_chat ?? true) })}
            />
          }
        />
      </SettingsSection>
      </>
      )}

      {show('input') && (
      <SettingsSection
        label="Chat Behavior"
        description={
          caps.hover_pause
            ? 'Deleted messages, shared chat, hover pause and scrolling, and how much chat is kept.'
            : 'Deleted messages, shared chat, scrolling, and how much chat is kept.'
        }
      >
        <SettingsRow
          title="Deleted messages"
          onReset={resetFor(['chat_design.deleted_message_style', DELETED_FALLBACK])}
          description="How a message looks once a moderator deletes it or times out or bans its sender."
        >
          <div className="space-y-3">
            {/* Five segments do not fit a phone's width, so the phone picks
                from a menu, as the iPhone does; the preview stays. */}
            {IS_MOBILE ? (
              <Dropdown<DeletedMessageStyle>
                value={cd.deleted_message_style as DeletedMessageStyle}
                onChange={(value) => setDesign({ deleted_message_style: value })}
                className="w-full"
                ariaLabel={t('chat-settings-deleted-messages')}
                options={DELETED_STYLE_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
              />
            ) : (
              <SegmentedSelect<DeletedMessageStyle>
                value={cd.deleted_message_style as DeletedMessageStyle}
                onChange={(value) => setDesign({ deleted_message_style: value })}
                onPreview={setDeletedHover}
                options={DELETED_STYLE_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
              />
            )}
            {!livePreview && (
              <DeletedMessagePreview
                design={cd}
                style={deletedHover ?? (cd.deleted_message_style as DeletedMessageStyle)}
              />
            )}
          </div>
        </SettingsRow>

        <SettingsRow
          title="Hide shared chat"
          onReset={resetFor(['chat_design.hide_shared_chat', false])}
          description="Hides messages that came from the other channel in a Twitch Shared Chat, so you only see this channel's own chatters."
          control={
            <Toggle
              enabled={cd.hide_shared_chat}
              onChange={() => setDesign({ hide_shared_chat: !cd.hide_shared_chat })}
            />
          }
        />

        {caps.hover_pause && (
          <SettingsRow
            title="Hover pause"
            onReset={resetFor(['chat_render.pause_on', 'scroll']) && (() => hoverPauseDraft.write('scroll'))}
            description={
              hoverOn && hoverHold
                ? 'Chat also pauses while your mouse is over it, then picks up again once you move away. Scrolling up always pauses chat.'
                : 'Chat also pauses while your mouse is over it, then picks up again on its own once you move away or keep still. Scrolling up always pauses chat.'
            }
            control={<Toggle enabled={hoverOn} onChange={() => hoverPauseDraft.write(hoverOn ? 'scroll' : 'hover')} />}
          >
            {hoverOn && (
              <SubControls>
                <SubControl
                  title="Stay paused while hovered"
                  onReset={resetFor(['chat_render.pause_hold_while_hovered', false]) && (() => hoverHoldDraft.write(false))}
                  description="Keep chat paused for as long as your mouse stays over it, and start counting down only once it leaves."
                  control={<Toggle enabled={hoverHold} onChange={() => hoverHoldDraft.write(!hoverHold)} />}
                />
                <SubControl
                  title="Resume after"
                  onReset={resetFor(['chat_render.pause_resume_ms', 750]) && (() => resumeAfterDraft.write(750))}
                  description={
                    hoverHold
                      ? 'How long chat waits after your mouse leaves before it moves again.'
                      : 'How long chat waits after your mouse stops or leaves before it moves again.'
                  }
                  stacked
                  control={
                    <SegmentedSelect<string>
                      value={String(resumeAfter)}
                      onChange={(value) => resumeAfterDraft.write(Number(value))}
                      options={RESUME_AFTER_OPTIONS}
                    />
                  }
                />
              </SubControls>
            )}
          </SettingsRow>
        )}

        <SettingsRow
          title="Smooth resume"
          onReset={resetFor(['chat_render.smooth_scroll_on_resume', true]) && (() => smoothDraft.write(true))}
          description={
            caps.hover_pause
              ? 'Animates the scroll back to the bottom when you click Resume or a hover pause ends; auto-scroll for new messages stays instant.'
              : IS_MOBILE
                ? 'Animates the scroll back to the bottom when you tap Resume; auto-scroll for new messages stays instant.'
                : 'Animates the scroll back to the bottom when you click Resume; auto-scroll for new messages stays instant.'
          }
          control={<Toggle enabled={smoothOn} onChange={() => smoothDraft.write(!smoothOn)} />}
        />

        <SettingsRow
          title={`Message history: ${scrollback} messages`}
          shownTitle={t('chat-settings-message-history-title', { count: scrollback })}
          onReset={resetFor(['chat_render.message_buffer_cap', 100]) && (() => scrollbackDraft.write(100))}
          description={
            IS_MOBILE
              ? 'How many messages each chat keeps to scroll back through. Phones stop at 300: more than that costs memory and smoothness with nothing extra to see.'
              : 'How many messages each chat keeps on screen to scroll back through; more history uses more memory.'
          }
        >
          <input
            type="range"
            min="50"
            max={scrollbackMax}
            step="10"
            value={scrollback}
            onChange={(e) => scrollbackDraft.write(parseInt(e.target.value, 10))}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        <SettingsRow
          title={`Message batching: ${batchLabel}`}
          shownTitle={t('chat-settings-message-batching-title', {
            label: batchDurationMs <= 0 ? t('chat-settings-batch-instant') : batchLabel,
          })}
          onReset={resetFor(['chat_render.batch_duration_ms', 0]) && (() => batchDurationDraft.write(0))}
          description={BATCH_DURATION_DESCRIPTION}
        >
          <input
            type="range"
            min="0"
            max="1000"
            step="50"
            value={batchDurationMs}
            onChange={(e) => batchDurationDraft.write(parseInt(e.target.value, 10))}
            className="w-full accent-accent cursor-pointer"
          />
        </SettingsRow>

        {/* Desktop only: the phone's clip sheet plays the clip with no chat
            replay beside it, so the switch would change nothing there. */}
        {!IS_MOBILE && (
          <SettingsRow
            title="Clip chat replay"
            onReset={resetFor(['clip_chat_replay', true])}
            description="Shows the chat that was live while a clip was recorded, beside the clip."
            help="Needs the original broadcast to still be up, so older clips may have no replay."
            control={
              <Toggle
                enabled={settings.clip_chat_replay ?? true}
                onChange={() =>
                  updateSettings({ ...settings, clip_chat_replay: !(settings.clip_chat_replay ?? true) })
                }
              />
            }
          />
        )}
      </SettingsSection>
      )}

      {show('layout') && caps.chat_dock && !hidePlacement && (
        <SettingsSection
          label="Chat Header"
          description="The bar above chat, and what is on it."
        >
          <SettingsRow
            title="Show the bar"
            onReset={resetFor(['chat_header', null])}
            description={
              chatHeaderHidden(settings.chat_header)
                ? 'Hidden, so chat starts at the very top.'
                : 'Switch on what you want on it. Drag a handle to reorder.'
            }
            control={
              <Toggle
                enabled={!chatHeaderHidden(settings.chat_header)}
                ariaLabel={t('chat-settings-show-header-bar')}
                onChange={() => setChatHeaderHidden(!chatHeaderHidden(settings.chat_header))}
              />
            }
          >
            {!chatHeaderHidden(settings.chat_header) && (
              <div className="-mx-2.5 mt-2">
                <ChatHeaderList />
              </div>
            )}
          </SettingsRow>
        </SettingsSection>
      )}

      {show('layout') && caps.chat_dock && !hidePlacement && (
        <SettingsSection
          label="Docked Chats"
          description="Chats you keep open beside the stream, and how you switch between them."
        >
          <SettingsRow
            title="Menu style"
            onReset={resetFor(['chat_design.chat_dock_switcher', 'menu'])}
            description="A list that opens from the chat name, or a row of tabs under the chat header so each chat is one click away."
          >
            <SegmentedSelect<'menu' | 'tabs'>
              value={cd.chat_dock_switcher ?? 'menu'}
              onChange={(chat_dock_switcher) => setDesign({ chat_dock_switcher })}
              options={[
                { value: 'menu', label: 'List' },
                { value: 'tabs', label: 'Tabs' },
              ]}
            />
          </SettingsRow>
        </SettingsSection>
      )}

      {show('highlights') && (
      <>
      <SettingsSection
        id="settings-section-repeated-messages"
        label="Repeated Messages"
        description="When several people post the same thing at once, fold the run into one row with a count instead of repeating it down the whole chat."
      >
        <SettingsRow
          title="Collapse repeats"
          onReset={resetFor(['message_repeat.mode', 'off'])}
          description={
            repeatMode === 'collapse'
              ? 'Keeps the first one and counts the rest onto it.'
              : repeatMode === 'label'
                ? 'Leaves every message in chat and just numbers them, so nothing is hidden.'
                : 'Repeats are left completely alone.'
          }
          help={'Match: "Nearly the same" ignores capitals, extra spaces and trailing punctuation, so "LULW!!" joins "lulw". Minimum is how many copies it takes before the counter appears. Window is how long a run stays open; after that the next copy starts a fresh run. Counter color is the little x12. Mod & VIP exemption keeps mods, VIPs and the streamer on their own rows. Moderated channels turns folding off wherever you are a mod, so a hidden copy is never a message you needed to action.'}
        >
          <SegmentedSelect<RepeatDisplayMode>
            fullWidth={IS_MOBILE}
            value={repeatMode}
            onChange={(mode) => setRepeat({ mode })}
            options={[
              { value: 'collapse', label: 'Fold into one' },
              { value: 'label', label: 'Just count them' },
              { value: 'off', label: 'Off' },
            ]}
          />
          {repeatMode !== 'off' && (
            <SubControls>
              <SubControl
                title="Match"
                onReset={resetFor(['message_repeat.match', 'normalized'])}
                control={
                  <SegmentedSelect<RepeatMatchMode>
                    value={rp?.match ?? 'normalized'}
                    onChange={(match) => setRepeat({ match })}
                    options={[
                      { value: 'normalized', label: 'Nearly the same' },
                      { value: 'exact', label: 'Exactly the same' },
                    ]}
                  />
                }
              />
              <SubControl
                title="Minimum"
                onReset={resetFor(['message_repeat.threshold', 2])}
                control={
                  <InlineSlider
                    value={repeatThreshold}
                    min={2}
                    max={10}
                    label={t('chat-settings-repeat-copies-label')}
                    format={(v) => t('chat-settings-repeat-copies', { count: v })}
                    onChange={(threshold) => setRepeat({ threshold })}
                  />
                }
              />
              <SubControl
                title="Window"
                onReset={resetFor(['message_repeat.window_seconds', 60])}
                control={
                  <InlineSlider
                    value={repeatWindow}
                    min={10}
                    max={300}
                    step={5}
                    label={t('chat-settings-repeat-window-label')}
                    format={(v) => `${v}s`}
                    onChange={(window_seconds) => setRepeat({ window_seconds })}
                  />
                }
              />
              <SubControl
                title="Counter color"
                onReset={resetFor(['message_repeat.color', REPEAT_DEFAULT_COLOR])}
                control={
                  <ColorSwatch
                    value={rp?.color || REPEAT_DEFAULT_COLOR}
                    onChange={(color) => setRepeat({ color })}
                    tooltip={t('chat-settings-repeat-color-tooltip')}
                  />
                }
              />
              <SubControl
                title="Mod & VIP exemption"
                onReset={resetFor(['message_repeat.exempt_privileged', true])}
                control={
                  <Toggle
                    enabled={rp?.exempt_privileged !== false}
                    onChange={() => setRepeat({ exempt_privileged: rp?.exempt_privileged === false })}
                  />
                }
              />
              <SubControl
                title="Moderated channels"
                onReset={resetFor(['message_repeat.keep_all_when_moderator', true])}
                control={
                  <Toggle
                    enabled={rp?.keep_all_when_moderator !== false}
                    onChange={() => setRepeat({ keep_all_when_moderator: rp?.keep_all_when_moderator === false })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        id="settings-section-chat-filters"
        label="Hidden Messages"
        description="Keep chosen users, bots, commands and phrases out of your chat. Only affects what you see; nothing is sent to the platform, and your own messages are never hidden."
      >
        <SettingsRow
          title="Known bots"
          onReset={resetFor(['chat_filters.hide_bots', false])}
          description="Hides StreamElements, Nightbot, Moobot and the other well-known chat bots, in every channel."
          control={
            <Toggle
              enabled={cfs?.hide_bots ?? false}
              onChange={() => setChatFilters({ hide_bots: !(cfs?.hide_bots ?? false) })}
            />
          }
        />
        <SettingsRow
          title="Hidden everywhere"
          description="Messages from these names never appear, on any platform. Add someone here, or from their user card in chat."
        >
          <HiddenNameEditor
            names={cfs?.hidden_users ?? []}
            onAdd={(n) => setHidden(n, 'global', true)}
            onRemove={(n) => setHidden(n, 'global', false)}
          />
        </SettingsRow>
        {perChannelHidden.length > 0 && (
          <SettingsRow
            title="Hidden per channel"
            description="Added from user cards while watching. Removing a name shows their messages again in that channel."
          >
            <div className="flex flex-col gap-2 w-full">
              {perChannelHidden.map((entry) => (
                <div key={entry.key} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-textSecondary min-w-24">{entry.label}</span>
                  {entry.names.map((n) => (
                    <span key={n} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface text-xs text-textPrimary">
                      {n}
                      <button
                        aria-label={t('chat-settings-hide-name-remove-in', { name: n, channel: entry.label })}
                        className="text-textSecondary hover:text-error"
                        onClick={() => setHidden(n, { provider: entry.pk.provider, channel: entry.pk.channel }, false)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </SettingsRow>
        )}
        <SettingsRow
          title="Bot commands"
          onReset={resetFor(['chat_filters.hide_commands', false])}
          description="Hides messages that are bot commands, so a chat full of !drops and !uptime reads as a chat."
          help="Patterns: a prefix hides every command starting with it; an exact pattern hides only that word at the start of a message. With no patterns, anything starting with ! is hidden. Your own messages are never hidden."
          control={
            <Toggle
              enabled={settings.chat_filters?.hide_commands ?? false}
              onChange={() => setHideCommands(!(settings.chat_filters?.hide_commands ?? false))}
            />
          }
        >
          {(settings.chat_filters?.hide_commands ?? false) && (
            <SubControls>
              <SubControl
                title="Patterns"
                stacked
                control={
                  <div className="flex flex-col gap-2 w-full">
                    <div className="flex flex-wrap gap-1.5">
                      {commandFilters.length === 0 && (
                        <span className="text-[12px] text-textMuted">{t('chat-settings-command-default')}</span>
                      )}
                      {commandFilters.map((f, i) => (
                        <Tooltip key={`${f.mode}:${f.value}:${i}`} content={t('common-remove')} describe>
                          <button
                            type="button"
                            onClick={() => removeCommandFilter(i)}
                            className="glass-button-static px-2.5 py-1 rounded-full text-[12px] text-textPrimary flex items-center gap-1.5"
                          >
                            <span className="font-mono">{f.value}</span>
                            <span className="text-textMuted">{f.mode === 'exact' ? t('chat-settings-pattern-exact') : t('chat-settings-pattern-prefix')}</span>
                            <X size={12} className="text-textMuted" />
                          </button>
                        </Tooltip>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commandDraft}
                        onChange={(e) => setCommandDraft(e.target.value)}
                        placeholder="!"
                        maxLength={40}
                        className="glass-input flex-1 min-w-0 px-3 py-2 text-[13px] font-mono text-textPrimary placeholder:text-textMuted"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addCommandFilter();
                        }}
                      />
                      <SegmentedSelect<'prefix' | 'exact'>
                        value={commandMode}
                        onChange={setCommandMode}
                        options={[
                          { value: 'prefix', label: 'Prefix' },
                          { value: 'exact', label: 'Exact' },
                        ]}
                      />
                      <button
                        type="button"
                        disabled={!commandDraft.trim()}
                        onClick={addCommandFilter}
                        className="glass-button px-3 py-2 text-[13px] font-medium text-textPrimary disabled:opacity-50"
                      >
                        {t('common-add')}
                      </button>
                    </div>
                  </div>
                }
              />
            </SubControls>
          )}
        </SettingsRow>
        <SettingsRow
          title="Ignored phrases"
          description="Never see messages that contain these words, in any chat. The sender is not told. Plain words work; turn on regex or whole-word per phrase when you need precision."
        >
          <IgnoredPhrasesSettings />
        </SettingsRow>
      </SettingsSection>

      {/* Desktop only: filters are applied from the funnel in a chat's header
          and search opens with Ctrl+F, and the phone chat pane has neither. */}
      {!IS_MOBILE && (
      <SettingsSection
        id="settings-section-chat-query"
        label="Filters & Search"
        description="Cut a busy chat down to what you care about, and find things you saw earlier. Filters live here; you apply one to a chat from the funnel in its header. Ctrl+F opens search in any chat."
      >
        <SettingsRow
          title="Filters"
          description="Mods only, subs only, mentions, links, or anything you can describe. Start from a preset, then choose the filter from the funnel in a chat's header. Switching filters never loses messages."
          help="Filters are short expressions like message.content contains 'giveaway' or author.subbed, combined with and, or and parentheses. Each message is checked once as it arrives, in the backend, so a filter costs nothing per window."
        >
          <SavedFiltersSettings />
        </SettingsRow>
        <SettingsRow
          title="Search depth"
          onReset={resetFor(['chat_query.history_cap', 1000])}
          description="How far back Ctrl+F search reaches: messages remembered per chat. Higher finds older messages; 1000 is roughly a megabyte per open chat."
          help="Kept in the backend, not in the chat view, so scrolling stays smooth no matter what you set. Range 200 to 5000."
        >
          <input
            type="number"
            min={200}
            max={5000}
            step={100}
            value={settings.chat_query?.history_cap ?? 1000}
            onChange={(e) => {
              const n = Math.max(200, Math.min(5000, Math.round(Number(e.target.value) || 1000)));
              updateSettings({
                ...settings,
                chat_query: { ...settings.chat_query, history_cap: n },
              });
            }}
            className="glass-input w-24 px-2.5 py-1.5 text-sm text-textPrimary"
          />
        </SettingsRow>
      </SettingsSection>
      )}
      </>
      )}

      {show('layout') && (
      <SettingsSection
        id="settings-section-user-cards"
        label="User Cards"
        description={IS_MOBILE ? 'The card that opens when you tap someone in chat.' : 'The card that opens when you click someone in chat.'}
      >
        <SettingsRow
          title="Messages first"
          onReset={resetFor(['chat_design.user_card_opens_messages', false])}
          description="Opens on the person's recent chat history straight away. Off opens the profile first, with their badges and stats. Either way the card switches between the two."
          control={
            <Toggle
              enabled={cd.user_card_opens_messages}
              onChange={() => setDesign({ user_card_opens_messages: !cd.user_card_opens_messages })}
            />
          }
        />
        {!IS_MOBILE && USER_CARD_ROWS.map(({ key, title, description }) => (
          <SettingsRow
            key={key}
            title={title}
            onReset={resetFor([`user_card.${key}`, key !== 'show_pronouns'])}
            description={description}
            control={
              <Toggle
                // Pronouns is the one opt-IN row (a third-party lookup); every
                // other row defaults to on.
                enabled={key === 'show_pronouns' ? settings.user_card?.show_pronouns === true : settings.user_card?.[key] !== false}
                onChange={() =>
                  setUserCard({
                    [key]:
                      key === 'show_pronouns'
                        ? settings.user_card?.show_pronouns !== true
                        : settings.user_card?.[key] === false,
                  })
                }
              />
            }
          />
        ))}
      </SettingsSection>
      )}

      {/* Desktop only. Writes .log files into a folder the user picks, and there
          is no user-visible folder to point at on Android. */}
      {show('input') && !IS_MOBILE && (
      <SettingsSection
        label="Chat Logging"
        description="Keep a text copy of chat on your disk, for searching later or feeding another tool."
      >
        <SettingsRow
          title="Save logs"
          onReset={resetFor(['chat_logging.enabled', false])}
          description="Writes chat to plain text files as you watch: one folder per channel, one file per day."
          help="The files grow with the chat, so a busy channel adds up over weeks; delete old days from the folder any time. Folder is where they are written (Browse to pick your own; the arrow beside it puts the default back). Channels limits logging to the ones listed; empty logs every channel you open. Timestamps starts each line with the time it was sent. Events also logs subscriptions, raids, announcements, timeouts and deleted messages."
          control={
            <Toggle
              enabled={loggingEnabled}
              onChange={() => setLogging({ enabled: !loggingEnabled })}
            />
          }
        >
          {loggingEnabled && (
            <SubControls>
              <SubControl
                title="Folder"
                onReset={resetFor(['chat_logging.folder', ''])}
                stacked
                control={
                  <div className="flex items-center gap-2">
                    <div className="glass-input min-w-0 flex-1 truncate rounded-md px-3 py-1.5 text-[13px] text-textPrimary">
                      {logDir}
                    </div>
                    <button
                      type="button"
                      onClick={browseLogFolder}
                      className="glass-button-secondary flex-shrink-0 px-3 py-1.5 text-[13px] text-textSecondary hover:text-textPrimary"
                    >
                      {t('chat-settings-log-browse')}
                    </button>
                    <button
                      type="button"
                      onClick={openLogFolder}
                      className="glass-button-secondary flex-shrink-0 px-3 py-1.5 text-[13px] text-textSecondary hover:text-textPrimary"
                    >
                      {t('common-open')}
                    </button>
                  </div>
                }
              />
              <SubControl
                title="Channels"
                stacked
                control={
                  <PanelChannelList
                    value={logging.channels ?? []}
                    onChange={(channels) => setLogging({ channels })}
                  />
                }
              />
              <SubControl
                title="Timestamps"
                onReset={resetFor(['chat_logging.timestamps', true])}
                control={
                  <Toggle
                    enabled={logging.timestamps ?? true}
                    onChange={() => setLogging({ timestamps: !(logging.timestamps ?? true) })}
                  />
                }
              />
              <SubControl
                title="Events"
                onReset={resetFor(['chat_logging.include_events', true])}
                control={
                  <Toggle
                    enabled={logging.include_events ?? true}
                    onChange={() => setLogging({ include_events: !(logging.include_events ?? true) })}
                  />
                }
              />
            </SubControls>
          )}
        </SettingsRow>
      </SettingsSection>
      )}

      {!page && (
        <>
          <HighlightAppearanceSettings livePreview={livePreview} />
          <StreamNookHighlightsSettings />
          <CustomSoundsSettings />
          <HighlightPhrasesSettings />
          <BuiltInHighlightsSettings />
          <UserHighlightsSettings />
          <BadgeHighlightsSettings />
        </>
      )}

      {show('input') && (
        <>
          <ChatBurstSettings />
          <UserCommandsSettings />
          <RemindersSettings />
        </>
      )}

      {!page && <UserOverridesSettings />}
    </div>
  );

  // Settings' Chat tab on desktop: the page grows like the overlay studio and a
  // real chat column stays pinned beside the settings, so every look change
  // shows as chat draws it. The chat-only window and the phone keep one column.
  if (!livePreview) return sections;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,402px)]">
      <aside className="xl:sticky xl:top-2 xl:order-2">
        <LiveChatPreview backgroundPreview={backgroundHover} paddingPreview={paddingStyleHover} />
      </aside>
      <div className="min-w-0 xl:order-1">{sections}</div>
    </div>
  );
};

export default ChatSettings;
