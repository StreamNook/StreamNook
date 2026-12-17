// Invariants for the top-down desktop Settings tree: every Chat section and
// explicit sectionId in SETTINGS_INDEX maps to a known Chat sub-page, legacy
// tabs and CHANGELOG deep links resolve cleanly, breadcrumbs match the grouped
// sidebar, and everyday search queries surface the right rows.

import { describe, expect, it } from 'vitest';
import { SETTINGS_INDEX, findSettingsEntry, searchSettings } from './searchIndex';
import {
  CHAT_SECTION_PAGE,
  COMMAND_PALETTE_ANCHOR_ID,
  SETTINGS_GROUPS,
  SETTINGS_PAGES,
  chatPageId,
  chatSubpageForSection,
  lookupChatSubpage,
  pageMeta,
  resolveSettingsTarget,
  settingsBreadcrumbParts,
  settingsPaletteSubtitle,
  settingsSearchGroup,
} from './settingsTree';
import { sectionIdFromLabel } from './sectionId';
import { t } from '../../i18n';

describe('settingsTree structure and routing', () => {
  it('maps every indexed Chat section and explicit sectionId to a known Chat sub-page', () => {
    const chatEntries = SETTINGS_INDEX.filter((e) => e.tab === 'Chat');
    expect(chatEntries.length).toBeGreaterThan(150);

    const unmappedSections = new Set<string>();
    const mismatchedSectionIds: string[] = [];

    for (const entry of chatEntries) {
      const subpage = lookupChatSubpage(entry.section);
      if (!subpage) {
        unmappedSections.add(entry.section);
        continue;
      }
      if (entry.sectionId) {
        const byId = resolveSettingsTarget('Chat', undefined, entry.sectionId);
        if (byId.page !== chatPageId(subpage)) {
          mismatchedSectionIds.push(`${entry.section} (${entry.sectionId}) -> ${byId.page}, expected ${chatPageId(subpage)}`);
        }
      }
    }

    expect([...unmappedSections]).toEqual([]);
    expect(mismatchedSectionIds).toEqual([]);
  });

  it('has unique page ids across all sidebar groups and valid metadata for each', () => {
    const ids = SETTINGS_PAGES.map((p) => p.id);
    expect(ids.length).toBe(new Set(ids).size);
    expect(SETTINGS_GROUPS.map((g) => g.label)).toEqual(['Watching', 'Chat', 'Creator & Power', 'App & Data']);
    for (const id of ids) {
      expect(pageMeta(id).id).toBe(id);
    }
  });

  it('resolves legacy tabs, merged tabs, and Chat deep links to the right page and anchor', () => {
    expect(resolveSettingsTarget('Chat', 'Chat Events', 'settings-section-chat-events')).toEqual({
      page: 'Chat:Events',
      scrollSectionId: 'settings-section-chat-events',
    });
    expect(resolveSettingsTarget('Chat', undefined, 'reminders')).toEqual({
      page: 'Chat:Input',
      scrollSectionId: 'reminders',
    });
    expect(resolveSettingsTarget('Chat', undefined, 'settings-section-chat-query')).toEqual({
      page: 'Chat:Highlights',
      scrollSectionId: 'settings-section-chat-query',
    });
    expect(resolveSettingsTarget('Chat', 'Event Highlights')).toEqual({
      page: 'Chat:Highlights',
      scrollSectionId: undefined,
    });
    expect(resolveSettingsTarget('Keybindings')).toEqual({
      page: 'Shortcuts',
      scrollSectionId: undefined,
    });
    expect(resolveSettingsTarget('Command Palette')).toEqual({
      page: 'Shortcuts',
      scrollSectionId: COMMAND_PALETTE_ANCHOR_ID,
    });
    expect(resolveSettingsTarget('Command Palette', 'Snippet Manager', 'settings-section-snippets')).toEqual({
      page: 'Shortcuts',
      scrollSectionId: 'settings-section-snippets',
    });
    expect(resolveSettingsTarget('Cache')).toEqual({
      page: 'Storage',
      scrollSectionId: undefined,
    });
    expect(resolveSettingsTarget('Backup')).toEqual({
      page: 'Storage',
      scrollSectionId: sectionIdFromLabel('Settings File'),
    });
    expect(resolveSettingsTarget('Backup', 'Backup & Restore', sectionIdFromLabel('Backup & Restore'))).toEqual({
      page: 'Storage',
      scrollSectionId: 'settings-section-backup-and-restore',
    });
  });

  it('resolves every CHANGELOG Chat row link to its exact sub-page', () => {
    const cases: Array<[string, string]> = [
      ['Hover pause', 'Chat:Input'],
      ['Badge order', 'Chat:Layout'],
      ['Pin mentions', 'Chat:Highlights'],
      ['Redemption style', 'Chat:Events'],
      ['Confetti cleanup', 'Chat:Events'],
      ['Paint /me messages', 'Chat:Layout'],
      ['Vertical screens', 'Chat:Layout'],
    ];
    for (const [row, expectedPage] of cases) {
      const entry = findSettingsEntry(row, 'Chat');
      expect(entry, `missing SETTINGS_INDEX entry for "${row}"`).toBeTruthy();
      expect(resolveSettingsTarget(entry!.tab, entry!.section, entry!.sectionId).page).toBe(expectedPage);
    }
  });

  it('formats tree breadcrumbs for desktop search, scoped MultiChat, and Command Palette', () => {
    expect(
      settingsBreadcrumbParts({ tab: 'Chat', section: 'Chat Events', sectionId: 'settings-section-chat-events' }),
    ).toEqual(['Chat', 'Events & Cards', 'Chat Events']);
    expect(
      settingsBreadcrumbParts(
        { tab: 'Chat', section: 'Chat Events', sectionId: 'settings-section-chat-events' },
        { scoped: true },
      ),
    ).toEqual(['Chat', 'Chat Events']);
    expect(settingsBreadcrumbParts({ tab: 'Command Palette', section: 'Snippet Manager' })).toEqual([
      'Shortcuts',
      'Snippet Manager',
    ]);
    expect(settingsBreadcrumbParts({ tab: 'Backup', section: 'Backup & Restore' })).toEqual([
      'Storage & Backup',
      'Backup & Restore',
    ]);
    expect(settingsPaletteSubtitle(t, 'Chat', 'Chatter Highlights')).toBe('Settings · Chat › Highlights & Filters');
    expect(settingsPaletteSubtitle(t, 'Keybindings', 'Player')).toBe('Settings · Shortcuts');
    expect(settingsPaletteSubtitle(t, 'Backup', 'Backup & Restore')).toBe('Settings · Storage & Backup');
  });

  it('keeps every CHAT_SECTION_PAGE label grounded in SETTINGS_INDEX', () => {
    const indexedChatSections = new Set(SETTINGS_INDEX.filter((e) => e.tab === 'Chat').map((e) => e.section));
    for (const label of Object.keys(CHAT_SECTION_PAGE)) {
      expect(indexedChatSections.has(label), `CHAT_SECTION_PAGE has unknown section "${label}"`).toBe(true);
      expect(chatSubpageForSection(label)).toBe(CHAT_SECTION_PAGE[label]);
    }
  });
});

describe('desktop search discoverability after tree reorg', () => {
  const topTitles = (q: string, n = 5) => searchSettings(q).slice(0, n).map((e) => `${e.section} > ${e.title}`);

  it('groups search hits by tree destination with clean local section breadcrumbs', () => {
    expect(
      settingsSearchGroup({ tab: 'Chat', section: 'Names & Badges', parent: 'Badges' }),
    ).toEqual({
      key: 'Chat:Layout',
      label: 'Chat › Appearance & Layout',
      localCrumbs: ['Names & Badges', 'Badges'],
    });
    expect(
      settingsSearchGroup({ tab: 'Overlay', section: 'Emotes & Badges' }),
    ).toEqual({
      key: 'Stream Overlay',
      label: 'Stream Overlay',
      localCrumbs: ['Emotes & Badges'],
    });
    expect(
      settingsSearchGroup({ tab: 'Backup', section: 'Backup & Restore' }),
    ).toEqual({
      key: 'Storage & Backup',
      label: 'Storage & Backup',
      localCrumbs: ['Backup & Restore'],
    });
  });

  it('finds watch streaks, resubs, badge collapsing, and simplified plain-English queries immediately', () => {
    expect(topTitles('disable watch streak', 3)).toContain('Chat Events > Shown events');
    expect(topTitles('hide resubs', 3)).toContain('Chat Events > Shown events');
    expect(topTitles('stop highlighting subs', 5)).toContain('Chat Events > Event style');
    expect(topTitles('collapse badges', 3)).toContain('Names & Badges > Collapse badges');
    expect(topTitles('fold badges', 3)).toContain('Names & Badges > Collapse badges');
    expect(topTitles('badges before +n', 3)).toContain('Names & Badges > Collapse badges');
    expect(topTitles('third party badges', 5)).toContain('Names & Badges > Add-on badges');
    expect(topTitles('shimmer', 5)).toContain('Chat Events > Arrival effect');
    expect(topTitles('chat history', 5)).toContain('Chat Behavior > Message history');
    expect(topTitles('collapse repeats', 3)).toContain('Repeated Messages > Collapse repeats');
    expect(topTitles('event highlights', 3)).toContain('Chatter Highlights > Chatter Highlights');
    expect(topTitles('clip chat replay', 3)).toContain('Chat Behavior > Clip chat replay');
    expect(topTitles('video codecs', 3)).toContain('Connection & Codecs > Video codecs');
    expect(topTitles('preload emotes', 3)).toContain('Preload Emotes > Preload Emotes');
    expect(topTitles('link previews', 3)).toContain('Links > Link previews');
    expect(topTitles('quick mod', 3)).toContain('Moderation Actions > Quick mod');
    expect(topTitles('turn off animations', 3)).toContain('Animations > Animation level');
    expect(topTitles('autocomplete', 3)).toContain('Autocomplete > Autocomplete');
  });

  it('finds merged Shortcuts and Storage & Backup settings cleanly', () => {
    expect(searchSettings('backup settings').slice(0, 3).some((e) => e.tab === 'Backup')).toBe(true);
    expect(searchSettings('keyboard shortcuts').slice(0, 5).some((e) => e.tab === 'Keybindings' || e.tab === 'Command Palette')).toBe(true);
  });
});
