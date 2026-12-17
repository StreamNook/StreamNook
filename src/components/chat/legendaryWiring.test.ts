import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', '..', p), 'utf8').replace(/\r\n/g, '\n');

describe('Legendary Emotes wiring (source pins: these hosts need a full app to mount)', () => {
  it("the popout palette's Escape leaves a press the collection took", () => {
    expect(src('src/components/chat/EmotePaletteWindow.tsx')).toContain(
      "if (e.key !== 'Escape' || e.defaultPrevented) return;",
    );
  });

  it('the phone strip sits after the streak strips and hides while folded, restricted or sharing', () => {
    const text = src('src/mobile/chat/MobileChatInput.tsx');
    const strip = text.indexOf(
      '{!folded && !restriction && !shareArmed && isTwitch && !!channel && (\n        <LegendaryStrip onOpen={showCollectionHere} />\n      )}',
    );
    expect(strip).toBeGreaterThan(-1);
    expect(strip).toBeGreaterThan(text.indexOf('<StreakBanners'));
    expect(text).toContain('collectionRequest={collectionAsk}');
    expect(text).toContain(
      'useLegendaryCollectionAsk(\n    isTwitch && channel && !restriction ? { channelId: channelId ?? null, login: channel } : null,\n    showCollectionHere,\n  );',
    );
  });

  it('the Island takes the chest notice in the main window only, window-scoped, and leaves the system notice to Rust', () => {
    const text = src('src/components/DynamicIsland.tsx');
    const start = text.indexOf('    useLegendaryChestsWaiting(!IS_MOBILE, (notice) => {');
    expect(start).toBeGreaterThan(-1);
    const body = text.slice(start, text.indexOf('\n    });', start));
    expect(body).toContain('addNotification(legendaryIslandEntry(notice, Date.now()))');
    expect(body).not.toContain('mirrorNotification');
    expect(text).not.toContain('legendary-chests-waiting');
    expect(text).not.toContain('LEGENDARY_CHESTS_WAITING_EVENT');
    const hook = src('src/hooks/useLegendaryChestsWaiting.ts');
    expect(hook).toContain('getCurrentWebviewWindow().listen<unknown>(LEGENDARY_CHESTS_WAITING_EVENT,');
    expect(hook).not.toContain("from '@tauri-apps/api/event'");
    expect(src('src/utils/targetedEvents.test.ts')).toContain("  'legendary-chests-waiting',");
  });

  it('a notice click opens the collection in the chat on screen, MultiNook included', () => {
    expect(src('src/components/DynamicIsland.tsx')).toContain(
      'currentTwitchChatLogin: () => watchedTwitchLogin() ?? undefined,',
    );
  });

  it('every window with a Twitch composer loads the status at boot', () => {
    const text = src('src/main.tsx');
    expect(text).toContain('if (!isProfileCard && !isChatOverlay && !isPluginWindow && !isNookPopout) {');
    expect(text).toContain("void import('./stores/legendaryStore').then((m) => m.startLegendaryStatus());");
  });

  it('the mod room offers no Open or Share, and the main chat takes the one way in', () => {
    expect(src('src/components/modroom/ModRoomPane.tsx')).toContain('chestActions={false}');
    const chat = src('src/components/ChatWidget.tsx');
    expect(chat).toContain('useLegendaryCollectionAsk(');
    expect(chat).toContain('const legendaryLogin = isTwitch && isMainSurface ?');
    expect(chat).toContain('collectionRequest={collectionAsk}');
    expect(src('src/components/DynamicIsland.tsx')).toContain(
      'requestLegendary: (channel) => openLegendaryCollection(channel ? { login: channel } : {}),',
    );
  });

  it('there is one way into the collection from outside the menu', () => {
    const offenders = ['src/components/ChatWidget.tsx', 'src/mobile/chat/MobileChatInput.tsx', 'src/components/DynamicIsland.tsx']
      .filter((p) => /legendaryRequest|takeLegendaryRequest|requestLegendaryCollection/.test(src(p)));
    expect(offenders).toEqual([]);
  });

  it('the Island skips held-results notices while the reveal is already on screen', () => {
    const text = src('src/components/DynamicIsland.tsx');
    const start = text.indexOf('    useLegendaryChestsWaiting(!IS_MOBILE, (notice) => {');
    const body = text.slice(start, text.indexOf('\n    });', start));
    expect(body).toContain("useLegendaryStore.getState().revealShown > 0 && notice.line === say('legendary-entry-results')");
  });
});
