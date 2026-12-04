// Source pins for the Recap story's wiring outside its own folder: the App
// mount reads Home's own visibility expression and the changelog flag (S2-M4,
// S3-m3), the Following card sits above the state switch (S2-m5), About closes
// the story (D21), and the markers the whitelist and focus rules read exist
// (X4-m1, X4-m5).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(__dirname, p), 'utf8').replace(/\r\n/g, '\n');

describe('Recap wiring', () => {
  it("App mounts the story host with Home's own visibility expression and the changelog flag", () => {
    const app = read('../../App.tsx');
    const homeAt = app.indexOf('<Home />');
    expect(homeAt).toBeGreaterThan(-1);
    const condStart = app.lastIndexOf('{(', homeAt);
    const condEnd = app.indexOf(') && (', condStart);
    const expr = app.slice(condStart + 2, condEnd);
    expect(expr).toContain('isHomeActive');
    expect(app).toContain(`homeVisible={${expr}}`);
    expect(app).toContain('changelogOpen={showChangelog}');
    expect(app.indexOf('<RecapStoryHost')).toBeLessThan(app.indexOf('<ClipModal />'));
  });
  // Catches: today App mounts no story.

  it('the Following card sits in its own row above the state switch, on Twitch or All', () => {
    const home = read('../Home.tsx');
    expect(home).toContain("import RecapFollowingCard from './recap/RecapFollowingCard';");
    const mount = "{activeTab === 'following' && !isProviderView && <RecapFollowingCard />}";
    const at = home.indexOf(mount);
    expect(at).toBeGreaterThan(-1);
    const grid = home.lastIndexOf('<div className="grid min-h-full grid-rows-[auto_1fr]">', at);
    expect(grid).toBeGreaterThan(-1);
    const switchAt = home.indexOf('{isSearching || isLoadingProvider ? (', at);
    expect(switchAt).toBeGreaterThan(at);
    expect(home.slice(at, switchAt)).toContain('<div className="row-start-2 min-w-0">');
    expect(home).toMatch(/ref=\{scrollContainerRef\}\n\s*data-home-scroll=""/);
  });
  // Catches: today Home has no card and no `data-home-scroll`.

  it("the title bar's About closes the story", () => {
    const bar = read('../TitleBar.tsx');
    expect(bar).toContain(
      'if (showAbout && useAppStore.getState().recapStory !== null) useAppStore.getState().closeRecapStory();',
    );
    expect(bar).toContain('}, [showAbout]);');
  });
  // Catches: today About opens under nothing and the story would stay drawn over it.

  it('both ClipModal roots, the Linux resize edges and the story root carry their markers', () => {
    const clip = read('../ClipModal.tsx');
    expect(clip.match(/createPortal\(\n\s*<motion\.div\n\s*data-clip-modal=""/g)).toHaveLength(2);
    expect(read('../LinuxResizeEdges.tsx')).toContain('data-window-edge=""');
    const story = read('./RecapStory.tsx');
    expect(story).toContain('data-sn-owns-keys=""');
    expect(story).toContain('useOutsidePress(true, [rootRef, storyChromeInside], close)');
  });
  // Catches: today ClipModal and the edges are unmarked, so a press on them would close the story.

  it('the keybinding dispatcher stands down for the story', () => {
    expect(read('../../keybindings/useKeybindings.ts')).toContain('!!state.recapStory ||');
  });
  // Catches: today the stand-down list does not name the story.
});
