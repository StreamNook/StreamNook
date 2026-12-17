// Single source of truth for desktop Settings organization: sidebar groups, page metadata, Chat's
// sub-page partition, legacy tab/section resolution, and search / Command Palette breadcrumbs.
// Legacy SettingsTab values stay valid across AppStore, SETTINGS_INDEX, commandPaletteSources and
// streamnook://settings/... links; resolveSettingsTarget maps each onto its desktop page and section.

import {
  Bell,
  Filter,
  HardDrive,
  HelpCircle,
  Keyboard,
  Layout,
  MonitorPlay,
  Palette,
  PlayCircle,
  Plug,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  User,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { SettingsTab } from '../../stores/AppStore';
import type { TranslateFn } from '../../i18n';
import type { SettingsIndexEntry } from './searchIndex';
import { slugifyKey } from './_primitives';
import { sectionIdFromLabel } from './sectionId';

export type SettingsGroupId = 'watching' | 'chat' | 'creator' | 'app';

export type ChatSubpage = 'layout' | 'events' | 'highlights' | 'input';

export type SettingsPageId =
  | 'Profile'
  | 'Player'
  | 'Interface'
  | 'Theme'
  | 'Chat:Layout'
  | 'Chat:Events'
  | 'Chat:Highlights'
  | 'Chat:Input'
  | 'Moderation'
  | 'Overlay'
  | 'Automations'
  | 'Notifications'
  | 'Shortcuts'
  | 'Integrations'
  | 'Storage'
  | 'Support';

export interface SettingsPageMeta {
  id: SettingsPageId;
  group: SettingsGroupId | 'account';
  label: string;
  /** Shown as a quiet parent prefix in the right-pane hero (e.g. "Chat /"). */
  parentLabel?: string;
  icon: LucideIcon;
  tint: string;
  description: string;
  chatPage?: ChatSubpage;
}

export interface SettingsGroupMeta {
  id: SettingsGroupId;
  label: string;
  pages: SettingsPageMeta[];
}

export const COMMAND_PALETTE_ANCHOR_ID = 'settings-section-command-palette';

// Profile sits in the glazed identity pill at the top of the sidebar rather
// than as a regular nav row, sharing the same hero tile recipe.
export const PROFILE_META: SettingsPageMeta = {
  id: 'Profile',
  group: 'account',
  label: 'Profile',
  icon: User,
  tint: 'rgba(140, 195, 205, 0.22)',
  description: 'Account, identity, and 7TV cosmetics',
};

export const SETTINGS_GROUPS: SettingsGroupMeta[] = [
  {
    id: 'watching',
    label: 'Watching',
    pages: [
      {
        id: 'Player',
        group: 'watching',
        label: 'Player',
        icon: PlayCircle,
        tint: 'rgba(120, 155, 200, 0.22)',
        description: 'Streamlink, video player, and auto-switch',
      },
      {
        id: 'Interface',
        group: 'watching',
        label: 'Interface',
        icon: Layout,
        tint: 'rgba(140, 195, 170, 0.22)',
        description: 'Sidebar, animations, window, and performance',
      },
      {
        id: 'Theme',
        group: 'watching',
        label: 'Theme',
        icon: Palette,
        tint: 'rgba(220, 145, 175, 0.20)',
        description: 'Color theme, glassiness, and fonts',
      },
    ],
  },
  {
    id: 'chat',
    label: 'Chat',
    pages: [
      {
        id: 'Chat:Layout',
        group: 'chat',
        label: 'Appearance & Layout',
        parentLabel: 'Chat',
        icon: SlidersHorizontal,
        tint: 'rgba(145, 160, 215, 0.22)',
        description: 'Message layout, names, badges, emotes, and placement',
        chatPage: 'layout',
      },
      {
        id: 'Chat:Events',
        group: 'chat',
        label: 'Events & Cards',
        parentLabel: 'Chat',
        icon: Sparkles,
        tint: 'rgba(165, 150, 218, 0.22)',
        description: 'Subs, watch streaks, raids, polls, hype trains, and drops',
        chatPage: 'events',
      },
      {
        id: 'Chat:Highlights',
        group: 'chat',
        label: 'Highlights & Filters',
        parentLabel: 'Chat',
        icon: Filter,
        tint: 'rgba(135, 175, 215, 0.22)',
        description: 'Mentions, chatter highlights, sounds, bots, and spam',
        chatPage: 'highlights',
      },
      {
        id: 'Chat:Input',
        group: 'chat',
        label: 'Input & Tools',
        parentLabel: 'Chat',
        icon: Terminal,
        tint: 'rgba(145, 180, 205, 0.22)',
        description: 'Composer, autocomplete, behavior, commands, and logs',
        chatPage: 'input',
      },
    ],
  },
  {
    id: 'creator',
    label: 'Creator & Power',
    pages: [
      {
        id: 'Moderation',
        group: 'creator',
        label: 'Moderation',
        icon: Shield,
        tint: 'rgba(210, 140, 140, 0.22)',
        description: 'Mod actions, streamer mode, logs, and mass actions',
      },
      {
        id: 'Overlay',
        group: 'creator',
        label: 'Stream Overlay',
        icon: MonitorPlay,
        tint: 'rgba(130, 185, 210, 0.22)',
        description: 'Design a chat overlay for OBS and StreamElements',
      },
      {
        id: 'Automations',
        group: 'creator',
        label: 'Automations',
        icon: Workflow,
        tint: 'rgba(150, 195, 150, 0.22)',
        description: 'Rules that reply, alert, and moderate for you',
      },
      {
        id: 'Notifications',
        group: 'creator',
        label: 'Notifications',
        icon: Bell,
        tint: 'rgba(220, 180, 120, 0.20)',
        description: 'Toasts, Dynamic Island, sounds, and alerts',
      },
      {
        id: 'Shortcuts',
        group: 'creator',
        label: 'Shortcuts',
        icon: Keyboard,
        tint: 'rgba(190, 160, 205, 0.22)',
        description: 'Keyboard shortcuts, Ctrl+K palette, and snippets',
      },
    ],
  },
  {
    id: 'app',
    label: 'App & Data',
    pages: [
      {
        id: 'Integrations',
        group: 'app',
        label: 'Integrations',
        icon: Plug,
        tint: 'rgba(180, 150, 210, 0.22)',
        description: 'Discord Rich Presence and ad blocking',
      },
      {
        id: 'Storage',
        group: 'app',
        label: 'Storage & Backup',
        icon: HardDrive,
        tint: 'rgba(150, 175, 185, 0.22)',
        description: 'Disk cache, emote prefetch, backups, and settings file',
      },
      {
        id: 'Support',
        group: 'app',
        label: 'Support',
        icon: HelpCircle,
        tint: 'rgba(215, 165, 140, 0.22)',
        description: 'Discord community, diagnostics, and account data',
      },
    ],
  },
];

export const SETTINGS_PAGES: SettingsPageMeta[] = SETTINGS_GROUPS.flatMap((g) => g.pages);

const PAGE_BY_ID = new Map<SettingsPageId, SettingsPageMeta>([
  [PROFILE_META.id, PROFILE_META],
  ...SETTINGS_PAGES.map((p) => [p.id, p] as const),
]);

const CHAT_PAGE_BY_SUBPAGE: Record<ChatSubpage, SettingsPageId> = {
  layout: 'Chat:Layout',
  events: 'Chat:Events',
  highlights: 'Chat:Highlights',
  input: 'Chat:Input',
};

const CHAT_SUBPAGE_LABEL: Record<ChatSubpage, string> = {
  layout: 'Appearance & Layout',
  events: 'Events & Cards',
  highlights: 'Highlights & Filters',
  input: 'Input & Tools',
};

/** Every desktop Chat <SettingsSection label="..."> mapped to its sub-page. */
export const CHAT_SECTION_PAGE: Record<string, ChatSubpage> = {
  'Chat Placement': 'layout',
  'Full Screen Chat': 'layout',
  'Chat Header': 'layout',
  'Docked Chats': 'layout',
  'Message Layout': 'layout',
  'Names & Badges': 'layout',
  Nicknames: 'layout',
  Emotes: 'layout',
  'Emote Effects': 'layout',
  Links: 'layout',
  'User Cards': 'layout',

  'Chat Events': 'events',
  'Polls & Predictions': 'events',
  'Hype Train': 'events',
  Fundraisers: 'events',
  'Pinned Messages': 'events',
  'Channel Points': 'events',
  Drops: 'events',
  'YouTube Chat': 'events',

  'Chat Profiles': 'highlights',
  'Mentions & Replies': 'highlights',
  'Highlight Appearance': 'highlights',
  'Chatter Highlights': 'highlights',
  'Highlight Phrases': 'highlights',
  'Username Highlights': 'highlights',
  'Badge Highlights': 'highlights',
  StreamNook: 'highlights',
  'Custom Sounds': 'highlights',
  'Hidden Messages': 'highlights',
  'Repeated Messages': 'highlights',
  'Filters & Search': 'highlights',

  'Chat Input': 'input',
  Autocomplete: 'input',
  'Image Uploads': 'input',
  'Chat Translation': 'input',
  'Chat Behavior': 'input',
  'Combined Chat': 'input',
  'Custom Commands': 'input',
  Reminders: 'input',
  'Spam & Pyramid': 'input',
  'Chat Logging': 'input',
};

/** Legacy section names kept for older links or external callers. */
const CHAT_SECTION_LEGACY_ALIASES: Record<string, ChatSubpage> = {
  'Event Highlights': 'highlights',
  'Tab Completion': 'input',
};

/** Explicit DOM ids in ChatSettings (plus derived sectionIdFromLabel ids). */
const CHAT_SECTION_ID_PAGE: Record<string, ChatSubpage> = (() => {
  const map: Record<string, ChatSubpage> = {
    reminders: 'input',
    'settings-section-chat-events': 'events',
    'settings-section-youtube-chat': 'events',
    'settings-section-combined-chat': 'input',
    'settings-section-emote-tab-completion': 'input',
    'settings-section-chat-filters': 'highlights',
    'settings-section-repeated-messages': 'highlights',
    'settings-section-chat-query': 'highlights',
    'settings-section-user-cards': 'layout',
    'settings-section-custom-sounds': 'highlights',
    'settings-section-image-uploads': 'input',
    'settings-section-spam-pyramid': 'input',
    'settings-section-event-highlights': 'highlights',
  };
  for (const [label, subpage] of Object.entries(CHAT_SECTION_PAGE)) {
    map[sectionIdFromLabel(label)] = subpage;
  }
  return map;
})();

export function pageMeta(id: SettingsPageId): SettingsPageMeta {
  return PAGE_BY_ID.get(id) ?? SETTINGS_PAGES[0];
}

export function chatSubpageOf(id: SettingsPageId): ChatSubpage | null {
  return PAGE_BY_ID.get(id)?.chatPage ?? null;
}

export function chatPageId(subpage: ChatSubpage): SettingsPageId {
  return CHAT_PAGE_BY_SUBPAGE[subpage];
}

export function lookupChatSubpage(section?: string | null, sectionId?: string | null): ChatSubpage | null {
  if (section) {
    const direct = CHAT_SECTION_PAGE[section] ?? CHAT_SECTION_LEGACY_ALIASES[section];
    if (direct) return direct;
  }
  if (sectionId) {
    const byId = CHAT_SECTION_ID_PAGE[sectionId];
    if (byId) return byId;
  }
  if (section) {
    const byDerived = CHAT_SECTION_ID_PAGE[sectionIdFromLabel(section)];
    if (byDerived) return byDerived;
  }
  return null;
}

export function chatSubpageForSection(section?: string | null, sectionId?: string | null): ChatSubpage {
  return lookupChatSubpage(section, sectionId) ?? 'layout';
}

export interface ResolvedSettingsTarget {
  page: SettingsPageId;
  /** Section DOM id to scroll to once the page mounts, or undefined for top-of-page. */
  scrollSectionId?: string;
}

export function resolveSettingsTarget(
  tab?: SettingsTab | string | null,
  section?: string | null,
  sectionId?: string | null,
): ResolvedSettingsTarget {
  const cleanSectionId = sectionId || undefined;
  switch (tab) {
    case 'Chat':
      return {
        page: chatPageId(chatSubpageForSection(section, cleanSectionId)),
        scrollSectionId: cleanSectionId,
      };
    case 'Keybindings':
      return {
        page: 'Shortcuts',
        scrollSectionId: cleanSectionId,
      };
    case 'Command Palette':
      return {
        page: 'Shortcuts',
        scrollSectionId: cleanSectionId ?? COMMAND_PALETTE_ANCHOR_ID,
      };
    case 'Cache':
      return {
        page: 'Storage',
        scrollSectionId: cleanSectionId,
      };
    case 'Backup':
      return {
        page: 'Storage',
        scrollSectionId: cleanSectionId ?? sectionIdFromLabel('Settings File'),
      };
    case 'Profile':
    case 'Player':
    case 'Interface':
    case 'Theme':
    case 'Moderation':
    case 'Overlay':
    case 'Automations':
    case 'Notifications':
    case 'Integrations':
    case 'Support':
      return {
        page: tab,
        scrollSectionId: cleanSectionId,
      };
    default:
      return {
        page: 'Player',
        scrollSectionId: cleanSectionId,
      };
  }
}

function displayTopTab(tab: string): string {
  switch (tab) {
    case 'Overlay':
      return 'Stream Overlay';
    case 'Keybindings':
    case 'Command Palette':
      return 'Shortcuts';
    case 'Cache':
    case 'Backup':
      return 'Storage & Backup';
    default:
      return tab;
  }
}

/** Breadcrumb trail shown above each result in SettingsSearchResults. */
export function settingsBreadcrumbParts(
  entry: Pick<SettingsIndexEntry, 'tab' | 'section' | 'parent' | 'sectionId'>,
  opts?: { scoped?: boolean },
): string[] {
  if (opts?.scoped) {
    return [entry.tab, entry.section, ...(entry.parent ? [entry.parent] : [])];
  }
  if (entry.tab === 'Chat') {
    const sub = CHAT_SUBPAGE_LABEL[chatSubpageForSection(entry.section, entry.sectionId)];
    return ['Chat', sub, entry.section, ...(entry.parent ? [entry.parent] : [])];
  }
  return [displayTopTab(entry.tab), entry.section, ...(entry.parent ? [entry.parent] : [])];
}

export interface SettingsSearchGroupInfo {
  /** Stable key matching the destination desktop page. */
  key: string;
  /** Group heading shown above each result card (e.g. "Chat › Appearance & Layout"). */
  label: string;
  /** Local breadcrumb inside that page (e.g. ["Names & Badges"] or ["Names & Badges", "Badges"]). */
  localCrumbs: string[];
}

/** Group destination + local section trail for full desktop Settings search. */
export function settingsSearchGroup(
  entry: Pick<SettingsIndexEntry, 'tab' | 'section' | 'parent' | 'sectionId'>,
): SettingsSearchGroupInfo {
  const localCrumbs = [entry.section, ...(entry.parent ? [entry.parent] : [])];
  if (entry.tab === 'Chat') {
    const sub = chatSubpageForSection(entry.section, entry.sectionId);
    return {
      key: chatPageId(sub),
      label: `Chat › ${CHAT_SUBPAGE_LABEL[sub]}`,
      localCrumbs,
    };
  }
  const top = displayTopTab(entry.tab);
  return {
    key: top,
    label: top,
    localCrumbs,
  };
}

const CHAT_SUBPAGE_KEY: Record<ChatSubpage, string> = {
  layout: 'settings-page-chat-layout',
  events: 'settings-page-chat-events',
  highlights: 'settings-page-chat-highlights',
  input: 'settings-page-chat-input',
};

function displayTopTabKey(tab: string): string {
  switch (tab) {
    case 'Overlay':
      return 'settings-page-overlay';
    case 'Keybindings':
    case 'Command Palette':
      return 'settings-page-shortcuts';
    case 'Cache':
    case 'Backup':
      return 'settings-page-storage';
    default:
      return `settings-page-${slugifyKey(tab)}`;
  }
}

/** Secondary subtitle shown under Settings entries in the Ctrl+K Command Palette. */
export function settingsPaletteSubtitle(
  t: TranslateFn,
  tab: SettingsTab,
  section?: string,
  sectionId?: string,
): string {
  if (!section && !sectionId) {
    if (tab === 'Keybindings' || tab === 'Command Palette') {
      return t('settings-tree-palette-subtitle-page', { page: t('settings-page-shortcuts') });
    }
    if (tab === 'Cache' || tab === 'Backup') {
      return t('settings-tree-palette-subtitle-page', { page: t('settings-page-storage') });
    }
    return t('common-settings');
  }
  if (tab === 'Chat') {
    const sub = chatSubpageForSection(section, sectionId);
    return t('settings-tree-palette-subtitle-chat', { subpage: t(CHAT_SUBPAGE_KEY[sub]) });
  }
  const top = displayTopTab(tab);
  return t('settings-tree-palette-subtitle-page', { page: t.or(displayTopTabKey(tab), top) });
}
