// The "Chat Clients" tab of the Badges overlay: every badge a third-party chat client hands
// its developers and supporters, one framed section per client.
// Data is the Rust gallery (`get_all_third_party_badges`). BetterTTV rides the same command
// but has its own tab, so it is not in the provider list below.

import { useState } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { Medal } from 'phosphor-react';
import { Tooltip } from './ui/Tooltip';
import chatterinoLogo from '../assets/chatterino-logo.svg';
import homiesLogo from '../assets/homies-logo.png';
import moltorinoLogo from '../assets/moltorino-logo.svg';
import limerinoLogo from '../assets/limerino-logo.png';
import jilchatLogo from '../assets/jilchat-logo.png';
import bchatLogo from '../assets/bchat-logo.png';
import ffzLogo from '../assets/ffz-logo.png';
import dankchatLogo from '../assets/dankchat-logo.png';
import chatsenLogo from '../assets/chatsen-logo.png';
import chattyLogo from '../assets/chatty-logo.png';
import badgehqLogo from '../assets/badgehq-logo.png';
import chatleeLogo from '../assets/chatlee-logo.png';
import { Logger } from '../utils/logger';
import { openBadgeSpotlight } from '../stores/badgeSpotlightStore';
import { thirdPartyBadgeRef } from '../utils/badgeSpotlight';
import { useT, t as translate } from '../i18n';

export type ChatClientProvider =
  | 'ffz'
  | 'bttv'
  | 'chatterino'
  | 'homies'
  | 'moltorino'
  | 'limerino'
  | 'jilchat'
  | 'bchat'
  | 'chatsen'
  | 'chatty'
  | 'dankchat'
  | 'badgehq'
  | 'chatlee';

/** One distinct third-party chat-client badge (mirrors Rust ThirdPartyGalleryBadge). */
export interface ChatClientBadge {
  id: string;
  provider: ChatClientProvider;
  title: string;
  image_1x: string;
  image_2x: string;
  image_4x: string;
  user_count: number;
  owned: boolean;
  click_url: string | null;
}

interface ProviderMeta {
  key: Exclude<ChatClientProvider, 'bttv'>;
  label: string;
  /** One line under the name: who gets these and from where. */
  blurb: string;
  homepage: string;
  logo: string;
}

// Display order: the Chatterino family first (the client and its two forks read
// as one group), then the rest by how widely they are seen in chat.
const PROVIDERS: ProviderMeta[] = [
  {
    key: 'chatterino',
    label: 'Chatterino',
    get blurb() { return translate('chat-clients-gallery-blurb-chatterino'); },
    homepage: 'https://chatterino.com/',
    logo: chatterinoLogo,
  },
  {
    key: 'homies',
    label: 'Homies',
    get blurb() { return translate('chat-clients-gallery-blurb-homies'); },
    homepage: 'https://chatterinohomies.com/',
    logo: homiesLogo,
  },
  {
    key: 'moltorino',
    label: 'Moltorino',
    get blurb() { return translate('chat-clients-gallery-blurb-moltorino'); },
    homepage: 'https://moltorino.com/',
    logo: moltorinoLogo,
  },
  {
    key: 'limerino',
    label: 'Limerino',
    get blurb() { return translate('chat-clients-gallery-blurb-limerino'); },
    homepage: 'https://limerino.com/',
    logo: limerinoLogo,
  },
  {
    key: 'jilchat',
    label: 'JilChat',
    get blurb() { return translate('chat-clients-gallery-blurb-jilchat'); },
    homepage: 'https://jil.chat/',
    logo: jilchatLogo,
  },
  {
    key: 'bchat',
    label: 'bChat',
    get blurb() { return translate('chat-clients-gallery-blurb-bchat'); },
    homepage: 'https://bchat.itsbr0dyy.dev/',
    logo: bchatLogo,
  },
  {
    key: 'ffz',
    label: 'FrankerFaceZ',
    get blurb() { return translate('chat-clients-gallery-blurb-ffz'); },
    homepage: 'https://www.frankerfacez.com/badges',
    logo: ffzLogo,
  },
  {
    key: 'dankchat',
    label: 'DankChat',
    get blurb() { return translate('chat-clients-gallery-blurb-dankchat'); },
    homepage: 'https://github.com/flex3r/DankChat',
    logo: dankchatLogo,
  },
  {
    key: 'chatsen',
    label: 'Chatsen',
    get blurb() { return translate('chat-clients-gallery-blurb-chatsen'); },
    homepage: 'https://chatsen.app',
    logo: chatsenLogo,
  },
  {
    key: 'chatty',
    label: 'Chatty',
    get blurb() { return translate('chat-clients-gallery-blurb-chatty'); },
    homepage: 'https://chatty.github.io',
    logo: chattyLogo,
  },
  {
    key: 'badgehq',
    label: 'BadgeHQ',
    get blurb() { return translate('chat-clients-gallery-blurb-badgehq'); },
    homepage: 'https://www.badgehq.xyz',
    logo: badgehqLogo,
  },
  {
    key: 'chatlee',
    label: 'Chatlee',
    get blurb() { return translate('chat-clients-gallery-blurb-chatlee'); },
    homepage: 'https://chatlee.lol',
    logo: chatleeLogo,
  },
];

interface ChatClientsGalleryProps {
  badges: ChatClientBadge[];
  /** Live search text from the overlay header; matched against badge titles. */
  query: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

async function openExternal(url: string) {
  try {
    const { open } = await import('@tauri-apps/plugin-shell');
    await open(url);
  } catch (err) {
    Logger.error('Failed to open chat-client site:', err);
  }
}

function ProviderMark({ meta }: { meta: ProviderMeta }) {
  return (
    <div className="glass-tile flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden">
      <img src={meta.logo} alt="" className="h-6 w-6 object-contain" draggable={false} />
    </div>
  );
}

function BadgeTile({ badge }: { badge: ChatClientBadge }) {
  const t = useT();
  const sources = [badge.image_4x, badge.image_2x, badge.image_1x].filter(
    (url, idx, arr): url is string => Boolean(url) && arr.indexOf(url) === idx,
  );
  const [srcIndex, setSrcIndex] = useState(0);
  const currentSrc = sources[srcIndex];
  const holders =
    badge.user_count > 0
      ? t('badge-spotlight-holders', { count: badge.user_count })
      : null;
  return (
    <Tooltip
      content={
        <div className="text-center">
          <div className="font-semibold">{badge.title}{badge.owned ? ` · ${t('chat-clients-gallery-yours')}` : ''}</div>
          {holders && <div className="mt-0.5 text-[11px] text-textSecondary">{holders}</div>}
        </div>
      }
      side="top"
    >
      <button
        type="button"
        aria-label={badge.title}
        // Already inside the Badges overlay, so the card offers no way back here.
        onClick={() => openBadgeSpotlight(thirdPartyBadgeRef(badge), { fromBadges: true })}
        className={`glass-tile relative flex w-full cursor-pointer flex-col items-center gap-2 px-2 py-3 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/70 ${
          badge.owned ? 'ring-1 ring-inset ring-accent/60' : ''
        }`}
      >
        {badge.owned && (
          <div className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent">
            <Check size={10} strokeWidth={3} className="text-background" />
          </div>
        )}
        {currentSrc ? (
          <img
            src={currentSrc}
            alt={badge.title}
            className="h-12 w-12 object-contain"
            loading="lazy"
            draggable={false}
            onError={() => setSrcIndex((i) => i + 1)}
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-lg border border-borderSubtle bg-textPrimary/[0.04] text-textMuted"
          >
            <Medal size={20} weight="duotone" />
          </div>
        )}
        {/* Some titles are one unbreakable word ("maxVerstappenOnHisWay...");
            overflow-wrap lets the clamp actually clamp them. */}
        <span
          className={`line-clamp-2 w-full text-center text-[11px] leading-snug [overflow-wrap:anywhere] ${
            badge.owned ? 'font-medium text-textPrimary' : 'text-textSecondary'
          }`}
        >
          {badge.title}
        </span>
      </button>
    </Tooltip>
  );
}

function ProviderSection({ meta, badges }: { meta: ProviderMeta; badges: ChatClientBadge[] }) {
  const t = useT();
  const owned = badges.filter((b) => b.owned).length;
  return (
    <section className="glass-panel p-4">
      <header className="mb-3 flex items-center gap-3">
        <ProviderMark meta={meta} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold text-textPrimary">{meta.label}</h3>
            <span className="text-[11px] tabular-nums text-textMuted">
              {t('chat-clients-gallery-badge-count', { count: badges.length })}
            </span>
          </div>
          <p className="truncate text-xs text-textSecondary">{meta.blurb}</p>
        </div>
        {owned > 0 && (
          <span className="glass-badge flex flex-shrink-0 items-center gap-1 px-2 py-1 text-[11px] tabular-nums text-accent">
            <Check size={12} />
            {t('chat-clients-gallery-owned-count', { count: owned })}
          </span>
        )}
        <Tooltip content={t('chat-clients-gallery-open', { name: meta.label })} side="top">
          <button
            onClick={() => openExternal(meta.homepage)}
            className="glass-button flex h-8 w-8 flex-shrink-0 items-center justify-center text-textSecondary hover:text-textPrimary"
            aria-label={t('chat-clients-gallery-open', { name: meta.label })}
          >
            <ExternalLink size={14} />
          </button>
        </Tooltip>
      </header>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
        {badges.map((badge) => (
          <BadgeTile key={badge.id} badge={badge} />
        ))}
      </div>
    </section>
  );
}

export function ChatClientsGallery({ badges, query, loading, error, onRetry }: ChatClientsGalleryProps) {
  const t = useT();
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-accent" />
          <p className="text-textSecondary">{t('chat-clients-gallery-loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-red-400">{error}</p>
          <button onClick={onRetry} className="glass-button px-4 py-2 text-accent">
            {t('common-retry')}
          </button>
        </div>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const sections = PROVIDERS.map((meta) => {
    const all = badges.filter((b) => b.provider === meta.key);
    const shown = q ? all.filter((b) => b.title.toLowerCase().includes(q)) : all;
    return { meta, badges: shown };
  }).filter((s) => s.badges.length > 0);

  if (sections.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-textSecondary">
          {q ? t('chat-clients-gallery-no-match', { query: query.trim() }) : t('chat-clients-gallery-none')}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <p className="px-1 text-xs text-textMuted">
        {t('chat-clients-gallery-intro')}
      </p>
      {sections.map(({ meta, badges: shown }) => (
        <ProviderSection key={meta.key} meta={meta} badges={shown} />
      ))}
    </div>
  );
}
