import { useEffect, useState, type CSSProperties } from 'react';
import {
  Activity,
  AlarmClockOff,
  Award,
  Bell,
  BookOpen,
  Calendar,
  Clapperboard,
  Clipboard,
  Code,
  Columns2,
  ExternalLink,
  FileCode,
  Film,
  Filter,
  Flame,
  Gamepad2,
  Gift,
  Globe,
  HardDrive,
  Hash,
  Heart,
  HeartOff,
  HelpCircle,
  Home,
  Keyboard,
  Languages,
  Layout,
  Lightbulb,
  Link2,
  List,
  Maximize,
  Maximize2,
  MessageCircle,
  Minimize2,
  MonitorPlay,
  Moon,
  Music,
  Palette,
  Pause,
  PictureInPicture2,
  Pin,
  Play,
  PlayCircle,
  Plug,
  Puzzle,
  RefreshCw,
  RotateCw,
  Scissors,
  Search,
  Settings,
  Share2,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Square,
  Star,
  Terminal,
  Tv,
  User,
  Volume1,
  Volume2,
  VolumeX,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import streamnookLogo from '../../assets/streamnook-logo-128.webp';
import { useProfilePicture } from '../../hooks/useProfilePicture';
import { useAppStore } from '../../stores/AppStore';
import type { ProviderId } from '../../types/providers';
import { getCachedAvatar, resolveAvatar } from '../../utils/avatarCache';
import type {
  PaletteIcon,
  PaletteItem,
  PaletteLucideName,
  PaletteSection,
} from '../../utils/commandPaletteSources';
import { IMG_DECODING } from '../../utils/platform';
import { ProviderMark } from '../ProviderLogo';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { SocialLogo } from '../ui/SocialLogo';
import { socialBrandColor } from '../../utils/socialBrandColor';

const TILE_BEVEL = 'var(--bevel-tile)';
const AVATAR_DEBOUNCE_MS = 200;

function tileTintStyle(tint?: string): CSSProperties | undefined {
  return tint ? ({ '--sn-tile-tint': tint } as CSSProperties) : undefined;
}

const SECTION_TINTS: Partial<Record<PaletteSection, string>> = {
  Settings: 'rgba(165, 170, 170, 0.20)',
  'Quick Actions': 'rgba(150, 165, 180, 0.20)',
  'Jump To': 'rgba(160, 180, 170, 0.20)',
  'Now Playing': 'rgba(150, 165, 180, 0.20)',
  'Current Stream': 'rgba(150, 165, 180, 0.20)',
  Recent: 'rgba(170, 165, 180, 0.20)',
  Share: 'rgba(185, 175, 165, 0.20)',
  Tips: 'rgba(195, 180, 150, 0.18)',
  Snippets: 'rgba(160, 180, 170, 0.20)',
  Categories: 'rgba(170, 165, 185, 0.20)',
  Tags: 'rgba(170, 165, 185, 0.20)',
};

const LUCIDE_ICONS: Record<PaletteLucideName, LucideIcon> = {
  activity: Activity,
  'alarm-clock-off': AlarmClockOff,
  award: Award,
  bell: Bell,
  'book-open': BookOpen,
  calendar: Calendar,
  clapperboard: Clapperboard,
  clipboard: Clipboard,
  code: Code,
  'columns-2': Columns2,
  'external-link': ExternalLink,
  'file-code': FileCode,
  film: Film,
  filter: Filter,
  flame: Flame,
  'gamepad-2': Gamepad2,
  gift: Gift,
  globe: Globe,
  'hard-drive': HardDrive,
  hash: Hash,
  heart: Heart,
  'heart-off': HeartOff,
  'help-circle': HelpCircle,
  home: Home,
  keyboard: Keyboard,
  languages: Languages,
  layout: Layout,
  lightbulb: Lightbulb,
  'link-2': Link2,
  list: List,
  maximize: Maximize,
  'maximize-2': Maximize2,
  'message-circle': MessageCircle,
  'minimize-2': Minimize2,
  'monitor-play': MonitorPlay,
  moon: Moon,
  music: Music,
  palette: Palette,
  pause: Pause,
  'picture-in-picture-2': PictureInPicture2,
  pin: Pin,
  play: Play,
  'play-circle': PlayCircle,
  plug: Plug,
  puzzle: Puzzle,
  'refresh-cw': RefreshCw,
  'rotate-cw': RotateCw,
  scissors: Scissors,
  search: Search,
  settings: Settings,
  'share-2': Share2,
  shield: Shield,
  shuffle: Shuffle,
  'skip-back': SkipBack,
  'skip-forward': SkipForward,
  'sliders-horizontal': SlidersHorizontal,
  smile: Smile,
  sparkles: Sparkles,
  square: Square,
  star: Star,
  terminal: Terminal,
  tv: Tv,
  user: User,
  'volume-1': Volume1,
  'volume-2': Volume2,
  'volume-x': VolumeX,
  workflow: Workflow,
  x: X,
};

function providerTint(provider: ProviderId): string | undefined {
  switch (provider) {
    case 'twitch':
      return 'color-mix(in srgb, #9146FF 16%, transparent)';
    case 'youtube':
      return 'color-mix(in srgb, #FF0033 14%, transparent)';
    case 'tiktok':
      return 'color-mix(in srgb, var(--color-text-primary) 10%, transparent)';
    case 'kick':
      return undefined;
    default:
      return 'color-mix(in srgb, var(--color-text-primary) 10%, transparent)';
  }
}

function PaletteCategoryIcon({
  icon,
}: {
  icon: Extract<PaletteIcon, { kind: 'category' }>;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(icon.boxArtUrl && failedUrl !== icon.boxArtUrl);

  return (
    <div className="relative flex h-9 w-8 shrink-0 items-center justify-center">
      {showImage && icon.boxArtUrl ? (
        <div className="h-[34px] w-[26px] overflow-hidden rounded-[5px] bg-surface ring-1 ring-textPrimary/10">
          <img
            key={icon.boxArtUrl}
            src={icon.boxArtUrl}
            alt=""
            loading="lazy"
            decoding={IMG_DECODING}
            onError={() => setFailedUrl(icon.boxArtUrl ?? null)}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div
          className="sn-palette-tile grid h-[34px] w-[26px] place-items-center rounded-[5px] text-textSecondary"
          style={tileTintStyle(SECTION_TINTS.Categories)}
        >
          <Gamepad2 size={14} strokeWidth={2} aria-hidden />
        </div>
      )}
      {icon.badge === 'drops' && (
        <span
          aria-hidden
          className="absolute -bottom-0.5 -right-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-[#9146FF] text-white ring-1 ring-background"
        >
          <Gift size={9} strokeWidth={2.4} />
        </span>
      )}
    </div>
  );
}

function PalettePersonAvatar({
  icon,
}: {
  icon: Extract<PaletteIcon, { kind: 'person' }>;
}) {
  const sevenTvPic = useProfilePicture(icon.sevenTvId);
  const cached = !icon.avatarUrl && !sevenTvPic && icon.twitchLogin ? getCachedAvatar(icon.twitchLogin) : null;
  const [fetched, setFetched] = useState<{ login: string; url: string | null } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    const login = icon.twitchLogin;
    if (icon.avatarUrl || sevenTvPic || !login || cached) return;
    if (!useAppStore.getState().isAuthenticated) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void resolveAvatar(login).then((url) => {
        if (!cancelled) setFetched({ login, url });
      });
    }, AVATAR_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [icon.avatarUrl, icon.twitchLogin, sevenTvPic, cached]);

  const resolvedUrl =
    icon.avatarUrl ||
    cached ||
    (icon.twitchLogin && fetched?.login === icon.twitchLogin ? fetched.url : null) ||
    undefined;
  const showKey = resolvedUrl ?? (sevenTvPic ? `__7tv__:${icon.sevenTvId ?? ''}` : null);

  if (showKey && failedKey !== showKey) {
    return (
      <SevenTvAvatar
        key={resolvedUrl ?? icon.sevenTvId ?? 'p'}
        cosmeticsId={icon.sevenTvId}
        px={32}
        src={resolvedUrl}
        alt=""
        className="h-8 w-8 shrink-0 rounded-full bg-surface object-cover"
        onError={() => setFailedKey(showKey)}
      />
    );
  }

  return (
    <div
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-textPrimary ring-1 ring-textPrimary/10"
      style={{
        background: `color-mix(in srgb, ${icon.color || 'var(--color-accent)'} 22%, transparent)`,
      }}
    >
      {icon.fallbackInitial}
    </div>
  );
}

export function PaletteRowIcon({ item }: { item: PaletteItem }) {
  const icon = item.icon;

  if (!icon) {
    const tint = SECTION_TINTS[item.section] ?? 'rgba(151, 177, 185, 0.18)';
    return (
      <div
        className="sn-palette-tile grid h-8 w-8 shrink-0 place-items-center rounded-md text-textPrimary"
        style={tileTintStyle(tint)}
      >
        <Puzzle size={15} strokeWidth={2} aria-hidden />
      </div>
    );
  }

  switch (icon.kind) {
    case 'social': {
      if (icon.platform === 'kick') {
        return (
          <div
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#53FC18]/[0.14] text-textPrimary [html[data-theme-tone=light]_&]:bg-textPrimary/[0.10]"
            style={{ boxShadow: TILE_BEVEL, border: '1px solid transparent' }}
          >
            <ProviderMark provider="kick" size={16} />
          </div>
        );
      }
      const brandColor = socialBrandColor(icon.platform);
      const background =
        brandColor === 'var(--color-text-primary)'
          ? 'color-mix(in srgb, var(--color-text-primary) 10%, transparent)'
          : `color-mix(in srgb, ${brandColor} 14%, transparent)`;
      return (
        <div
          className="sn-palette-tile grid h-8 w-8 shrink-0 place-items-center rounded-md text-textPrimary"
          style={tileTintStyle(background)}
        >
          <SocialLogo platform={icon.platform} size={16} />
        </div>
      );
    }

    case 'provider': {
      const tint = providerTint(icon.provider);
      if (icon.provider === 'kick') {
        return (
          <div
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#53FC18]/[0.14] text-textPrimary [html[data-theme-tone=light]_&]:bg-textPrimary/[0.10]"
            style={{ boxShadow: TILE_BEVEL, border: '1px solid transparent' }}
          >
            <ProviderMark provider={icon.provider} size={16} />
          </div>
        );
      }
      return (
        <div
          className="sn-palette-tile grid h-8 w-8 shrink-0 place-items-center rounded-md text-textPrimary"
          style={tileTintStyle(tint)}
        >
          <ProviderMark provider={icon.provider} size={16} />
        </div>
      );
    }

    case 'streamnook':
      return (
        <div
          className="sn-palette-tile grid h-8 w-8 shrink-0 place-items-center rounded-md text-textPrimary"
          style={tileTintStyle('color-mix(in srgb, var(--color-accent) 16%, transparent)')}
        >
          <img src={streamnookLogo} alt="" className="h-[18px] w-[18px] rounded-[3px] object-contain" />
        </div>
      );

    case 'category':
      return <PaletteCategoryIcon icon={icon} />;

    case 'person':
      return <PalettePersonAvatar icon={icon} />;

    case 'lucide': {
      const IconComponent = LUCIDE_ICONS[icon.name] ?? Puzzle;
      const tint = icon.tint ?? SECTION_TINTS[item.section] ?? 'rgba(151, 177, 185, 0.18)';
      return (
        <div
          className="sn-palette-tile grid h-8 w-8 shrink-0 place-items-center rounded-md text-textPrimary"
          style={tileTintStyle(tint)}
        >
          <IconComponent size={15} strokeWidth={2} aria-hidden />
        </div>
      );
    }
  }
}
