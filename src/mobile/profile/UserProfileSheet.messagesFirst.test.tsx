// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let opensMessagesSetting = true;
const updateSettingsMock = vi.fn();

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === 'get_chatter_history') {
      return [{ id: 'm1', content: 'hello from history', at: Date.now() }];
    }
    return null;
  }),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('../../utils/platform', () => ({ IS_MOBILE: true, IS_MAC: false, IS_WINDOWS: false }));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) =>
      selector({
        settings: {
          chat_design: { user_card_opens_messages: opensMessagesSetting },
          user_card: {},
        },
        updateSettings: updateSettingsMock,
      }),
    {
      getState: () => ({
        settings: {
          chat_design: { user_card_opens_messages: opensMessagesSetting },
          user_card: {},
        },
        updateSettings: updateSettingsMock,
      }),
    },
  ),
}));
vi.mock('../ui/MobileSheet', () => ({
  MobileSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}));
vi.mock('../../hooks/useNameColor', () => ({ useNameColorAdjust: () => (c: string) => c }));
vi.mock('../../services/supabaseService', () => ({
  getCosmeticsVersion: () => 0,
  getStreamNookRegistryVersion: () => 0,
  getStreamNookUserNumber: () => null,
  isStreamNookRegistryLoaded: () => true,
  subscribeCosmeticsVersion: () => () => {},
  subscribeStreamNookRegistryVersion: () => () => {},
}));
vi.mock('./ChatterTools', () => ({ ChatterTools: () => <div data-testid="chatter-tools" /> }));
vi.mock('./MemberSections', () => ({ MemberSections: () => null }));
vi.mock('./RelicShowcase', () => ({ RelicShowcase: () => null }));
vi.mock('./ProfileHeroRows', () => ({ ProfileHeroRows: () => null }));
vi.mock('./SheetBackdrop', () => ({
  FrameOverlay: () => null,
  PaintWash: () => null,
  SheetBackdrop: () => null,
}));
vi.mock('../../components/profile/ProfileNameplate', () => ({ ProfileNameplate: () => null }));
vi.mock('../../components/profile/watch/WatchSection', () => ({ WatchSection: () => null }));
vi.mock('../../components/profile/watch/useWatchSection', () => ({ useWatchSection: () => ({ answer: null }) }));
vi.mock('../../utils/lowPower', () => ({ useFlat: () => false, useLowPower: () => false }));

import { UserProfileSheet, type SheetUser } from './UserProfileSheet';

const testUser: SheetUser = {
  userId: 'u-99',
  username: 'chatter99',
  displayName: 'Chatter99',
  color: '#9147ff',
  badges: [],
};

describe('UserProfileSheet Messages first', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    opensMessagesSetting = true;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('opens on Messages when user_card_opens_messages is true and resets pickedTab when reopening the same user', async () => {
    await act(async () => {
      root.render(<UserProfileSheet user={testUser} channelId="c1" channelName="room1" onClose={() => {}} />);
    });

    const radios = () => Array.from(host.querySelectorAll('[role="radio"]')) as HTMLButtonElement[];
    expect(radios().find((b) => b.textContent?.includes('Messages'))?.getAttribute('aria-checked')).toBe('true');
    expect(host.textContent).toContain('Recent messages');
    expect(host.querySelector('[data-testid="chatter-tools"]')).toBeNull();

    const profileBtn = radios().find((b) => b.textContent?.includes('Profile'))!;
    await act(async () => {
      profileBtn.click();
    });
    expect(radios().find((b) => b.textContent?.includes('Profile'))?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('[data-testid="chatter-tools"]')).toBeTruthy();

    await act(async () => {
      root.render(<UserProfileSheet user={null} channelId="c1" channelName="room1" onClose={() => {}} />);
    });
    await act(async () => {
      root.render(<UserProfileSheet user={testUser} channelId="c1" channelName="room1" onClose={() => {}} />);
    });

    expect(radios().find((b) => b.textContent?.includes('Messages'))?.getAttribute('aria-checked')).toBe('true');
    expect(host.textContent).toContain('Recent messages');
  });

  it('opens on Profile when user_card_opens_messages is false and hides segment bar without channelName', async () => {
    opensMessagesSetting = false;
    await act(async () => {
      root.render(<UserProfileSheet user={testUser} channelId="c1" channelName="room1" onClose={() => {}} />);
    });
    const radios = Array.from(host.querySelectorAll('[role="radio"]')) as HTMLButtonElement[];
    expect(radios.find((b) => b.textContent?.includes('Profile'))?.getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('[data-testid="chatter-tools"]')).toBeTruthy();

    opensMessagesSetting = true;
    await act(async () => {
      root.render(<UserProfileSheet user={testUser} channelId="c1" channelName={null} onClose={() => {}} />);
    });
    expect(host.querySelector('[role="radiogroup"]')).toBeNull();
    expect(host.querySelector('[data-testid="chatter-tools"]')).toBeTruthy();
  });

  it('exposes Messages first on mobile in ChatSettings while keeping USER_CARD_ROWS desktop-only and defines dark-ink contrast rules in mobile.css', () => {
    const rootDir = resolve(__dirname, '..', '..', '..');
    const chatSettings = readFileSync(resolve(rootDir, 'src/components/settings/ChatSettings.tsx'), 'utf8');
    const sectionStart = chatSettings.indexOf('id="settings-section-user-cards"');
    expect(sectionStart).toBeGreaterThan(-1);
    const beforeSection = chatSettings.slice(sectionStart - 120, sectionStart);
    expect(beforeSection).toContain("{show('layout') && (");
    expect(beforeSection).not.toContain('!IS_MOBILE');
    const sectionBody = chatSettings.slice(sectionStart, sectionStart + 900);
    expect(sectionBody).toContain('tap someone in chat');
    expect(sectionBody).toContain('{!IS_MOBILE && USER_CARD_ROWS.map(');

    const mobileCss = readFileSync(resolve(rootDir, 'src/mobile/mobile.css'), 'utf8');
    expect(mobileCss).toContain('.sn-dark-ink .sn-segment-track');
    expect(mobileCss).toContain(":root[data-theme-tone='light'] .sn-dark-ink .sn-segment-track .glaze-selected");
  });
});
