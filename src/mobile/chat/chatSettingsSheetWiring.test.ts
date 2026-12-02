// The suite has no DOM, so the Chat settings entry is pinned in the sources: one
// row in the chat menu, opening the shared Chat settings page (never a copy) in
// the phones' own sheet, with Landscape Chat leading that page.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');

describe('chat settings from the watch screen', () => {
  it('the chat menu has a Chat settings row that puts the menu away and opens the sheet', () => {
    const menu = read('ComposerMenuSheet.tsx');
    const rowAt = menu.indexOf('Chat settings\n');
    expect(rowAt).toBeGreaterThan(0);
    // The row sits with the chat rows: after Chat commands, before Moderation.
    expect(rowAt).toBeGreaterThan(menu.indexOf('Chat commands\n'));
    expect(rowAt).toBeLessThan(menu.indexOf('            Moderation\n'));
    const rowBody = menu.slice(menu.lastIndexOf('<GroupRow', rowAt), rowAt);
    expect(rowBody).toContain('onClose();');
    expect(rowBody).toContain('setSettingsOpen(true);');
    expect(menu).toContain('<ChatSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />');
  });

  it('the sheet hosts the one Chat settings page in a MobileSheet', () => {
    const sheet = read('ChatSettingsSheet.tsx');
    expect(sheet).toContain("import('../../components/settings/ChatSettings')");
    expect(sheet).toContain('<MobileSheet open={open} onClose={onClose} title="Chat settings"');
    expect(sheet).toContain('<ChatSettings />');
    // The settings screen loads the same page, so the two cannot drift.
    expect(read('../screens/SettingsScreen.tsx')).toContain("import('../../components/settings/ChatSettings')");
  });

  it('on the phone the page opens with Landscape Chat; Chat Placement stays desktop-only', () => {
    const page = read('../../components/settings/ChatSettings.tsx');
    const placement = page.indexOf('{!hidePlacement && !IS_MOBILE && (');
    const landscape = page.indexOf('label="Landscape Chat"');
    expect(placement).toBeGreaterThan(0);
    expect(landscape).toBeGreaterThan(placement);
    // Nothing between the desktop block's end and Landscape Chat draws on a phone.
    const between = page.slice(page.indexOf('</>\n      )}', placement), page.lastIndexOf('<SettingsSection', landscape));
    expect(between).not.toContain('<SettingsSection');
  });
});
